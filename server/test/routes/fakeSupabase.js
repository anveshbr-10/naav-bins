// A stand-in for the supabase-js client that runs the API's queries as SQL on PGlite (with the real
// Supabase scripts loaded), so route tests exercise the real tables, constraints, triggers and
// money-moving functions. It supports only what the API uses: from(table) with select (including
// many-to-one embeds such as `vendors(name)` or `user_profiles!fk_name(name)`), insert, update,
// eq/neq/is/not/gt/gte/lt/lte/like/in filters, order, limit, maybeSingle/single; rpc(); and
// auth.getClaims / auth.admin.deleteUser with test tokens of the form "test:<user id>".

const quote = (id) => `"${String(id).replace(/"/g, '""')}"`;

function toParam(v) {
    if (v !== null && typeof v === 'object' && !(v instanceof Date)) return JSON.stringify(v);
    return v;
}

function fromDb(row) {
    const out = {};
    for (const [k, v] of Object.entries(row)) out[k] = v instanceof Date ? v.toISOString() : v;
    return out;
}

// "a, b, rel(x, y), alias:rel!fk(z)" -> { columns: ['a', 'b'], embeds: [{ key, table, fk, columns }] }
function parseSelect(spec) {
    const columns = [];
    const embeds = [];
    let depth = 0;
    let cur = '';
    const parts = [];
    for (const ch of String(spec || '*')) {
        if (ch === '(') depth += 1;
        if (ch === ')') depth -= 1;
        if (ch === ',' && depth === 0) { parts.push(cur.trim()); cur = ''; } else cur += ch;
    }
    if (cur.trim()) parts.push(cur.trim());
    for (const p of parts) {
        const m = p.match(/^(?:(\w+):)?(\w+)(?:!(\w+))?\((.*)\)$/s);
        if (m) {
            embeds.push({ key: m[1] || m[2], table: m[2], fk: m[3] || null, columns: parseSelect(m[4]).columns });
        } else {
            columns.push(p);
        }
    }
    return { columns, embeds };
}

function createFakeSupabase(db, { onDeleteUser } = {}) {
    const fkCache = new Map();

    // Column on `base` that references `target` (by constraint name when given).
    async function fkColumn(base, target, name) {
        const key = `${base}|${target}|${name || ''}`;
        if (!fkCache.has(key)) {
            const { rows } = await db.query(
                `select a.attname as col
                   from pg_constraint c
                   join pg_attribute a on a.attrelid = c.conrelid and a.attnum = c.conkey[1]
                  where c.contype = 'f'
                    and c.conrelid = ('public.' || $1)::regclass
                    and c.confrelid = ('public.' || $2)::regclass
                    and ($3::text is null or c.conname = $3)`,
                [base, target, name]);
            if (rows.length !== 1) throw new Error(`fakeSupabase: no single foreign key ${base} -> ${target} ${name || ''}`);
            fkCache.set(key, rows[0].col);
        }
        return fkCache.get(key);
    }

    function project(row, columns) {
        if (columns.includes('*')) return { ...row };
        const out = {};
        for (const c of columns) out[c] = row[c] === undefined ? null : row[c];
        return out;
    }

    async function shape(table, rows, spec) {
        const { columns, embeds } = parseSelect(spec);
        const out = rows.map(r => project(r, columns.length ? columns : ['*']));
        for (const e of embeds) {
            const col = await fkColumn(table, e.table, e.fk);
            for (let i = 0; i < rows.length; i += 1) {
                const ref = rows[i][col];
                if (ref === null || ref === undefined) { out[i][e.key] = null; continue; }
                const { rows: found } = await db.query(`select * from public.${quote(e.table)} where id = $1`, [ref]);
                out[i][e.key] = found[0] ? project(fromDb(found[0]), e.columns) : null;
            }
        }
        return out;
    }

    class Query {
        constructor(table) {
            this.table = table;
            this.op = 'select';
            this.spec = '*';
            this.returning = false;
            this.filters = [];
            this.params = [];
            this.orders = [];
            this.max = null;
            this.mode = 'many';
        }

        select(spec = '*') {
            if (this.op === 'select') this.spec = spec;
            else { this.returning = true; this.spec = spec; }
            return this;
        }
        insert(rows) { this.op = 'insert'; this.rows = Array.isArray(rows) ? rows : [rows]; return this; }
        update(values) { this.op = 'update'; this.values = values; return this; }

        where(sql, ...values) {
            const marks = values.map((v) => { this.params.push(toParam(v)); return `$${this.params.length}`; });
            this.filters.push(sql.replace(/\?/g, () => marks.shift()));
            return this;
        }
        eq(c, v) { return this.where(`${quote(c)} = ?`, v); }
        neq(c, v) { return this.where(`${quote(c)} <> ?`, v); }
        gt(c, v) { return this.where(`${quote(c)} > ?`, v); }
        gte(c, v) { return this.where(`${quote(c)} >= ?`, v); }
        lt(c, v) { return this.where(`${quote(c)} < ?`, v); }
        lte(c, v) { return this.where(`${quote(c)} <= ?`, v); }
        like(c, v) { return this.where(`${quote(c)} like ?`, v); }
        in(c, list) {
            if (!list.length) return this.where('false');
            return this.where(`${quote(c)} in (${list.map(() => '?').join(', ')})`, ...list);
        }
        is(c, v) { return this.where(`${quote(c)} is ${v === null ? 'null' : v ? 'true' : 'false'}`); }
        not(c, op, v) {
            if (op === 'is') return this.where(`${quote(c)} is not ${v === null ? 'null' : v ? 'true' : 'false'}`);
            throw new Error(`fakeSupabase: not(${op}) is not supported`);
        }
        order(c, { ascending = true } = {}) { this.orders.push(`${quote(c)} ${ascending ? 'asc' : 'desc'} nulls last`); return this; }
        limit(n) { this.max = n; return this; }
        maybeSingle() { this.mode = 'maybe'; return this; }
        single() { this.mode = 'single'; return this; }

        async run() {
            const t = `public.${quote(this.table)}`;
            const where = this.filters.length ? ` where ${this.filters.join(' and ')}` : '';
            let sql;
            let params = this.params;
            if (this.op === 'select') {
                sql = `select * from ${t}${where}`
                    + (this.orders.length ? ` order by ${this.orders.join(', ')}` : '')
                    + (this.max !== null ? ` limit ${Number(this.max)}` : '');
            } else if (this.op === 'update') {
                const keys = Object.keys(this.values);
                const sets = keys.map((k, i) => `${quote(k)} = $${this.params.length + i + 1}`);
                params = [...this.params, ...keys.map(k => toParam(this.values[k]))];
                sql = `update ${t} set ${sets.join(', ')}${where} returning *`;
            } else {
                const keys = [...new Set(this.rows.flatMap(r => Object.keys(r)))];
                params = [];
                const tuples = this.rows.map(r => `(${keys.map((k) => { params.push(toParam(r[k] === undefined ? null : r[k])); return `$${params.length}`; }).join(', ')})`);
                sql = `insert into ${t} (${keys.map(quote).join(', ')}) values ${tuples.join(', ')} returning *`;
            }
            let rows;
            try {
                rows = (await db.query(sql, params)).rows.map(fromDb);
            } catch (err) {
                return { data: null, error: { code: err.code, message: err.message } };
            }
            if (this.op !== 'select' && !this.returning) return { data: null, error: null };
            const data = await shape(this.table, rows, this.spec);
            if (this.mode === 'many') return { data, error: null };
            if (data.length > 1) return { data: null, error: { code: 'PGRST116', message: 'more than one row' } };
            if (!data.length && this.mode === 'single') return { data: null, error: { code: 'PGRST116', message: 'no rows' } };
            return { data: data[0] || null, error: null };
        }

        then(resolve, reject) { return this.run().then(resolve, reject); }
    }

    return {
        from: table => new Query(table),
        async rpc(fn, args = {}) {
            const keys = Object.keys(args);
            const named = keys.map((k, i) => `${k} => $${i + 1}`).join(', ');
            try {
                const { rows } = await db.query(`select public.${quote(fn)}(${named}) as r`, keys.map(k => toParam(args[k])));
                return { data: rows[0].r, error: null };
            } catch (err) {
                return { data: null, error: { code: err.code, message: err.message } };
            }
        },
        auth: {
            async getClaims(token) {
                const m = /^test:([0-9a-f-]{36})$/.exec(token);
                if (!m) return { data: null, error: { message: 'invalid token' } };
                const { rows } = await db.query('select id, email from auth.users where id = $1', [m[1]]);
                if (!rows[0]) return { data: null, error: { message: 'user not found' } };
                return { data: { claims: { sub: rows[0].id, email: rows[0].email, role: 'authenticated', user_metadata: {} } }, error: null };
            },
            admin: {
                async deleteUser(id) {
                    await db.query('delete from auth.users where id = $1', [id]);
                    if (onDeleteUser) onDeleteUser(id);
                    return { data: {}, error: null };
                },
            },
        },
    };
}

module.exports = { createFakeSupabase, parseSelect };
