// Route tests: the real Express app (app.js) over HTTP, backed by PGlite with the real Supabase
// scripts, through a stand-in for the supabase-js client (fakeSupabase.js). They cover who may call
// what (sign-in, roles, counter isolation) and the money flows end to end.
const test = require('node:test');
const assert = require('node:assert/strict');
const { createDb } = require('../db/harness');
const { createFakeSupabase } = require('./fakeSupabase');
const { createApp } = require('../../app');

let db;
let server;
let base;
let seq = 0;

const config = {
    JWT_SECRET: 'x'.repeat(48), JWT_ISSUER: 'naav-bins', SCAN_AUDIENCE: 'naav-bins-scan', QR_SECRET: null,
    SCAN_SESSION_TTL: '5m', REWARD_COOLDOWN_MS: 20000, DAILY_ITEM_LIMIT: 30,
    GEOFENCE_ENABLED: true, GEOFENCE_RADIUS_M: 50, GEOFENCE_MAX_ACCURACY_M: 100,
    PHASH_THRESHOLD: 6, DUPLICATE_USER_WINDOW_MS: 30 * 864e5, DUPLICATE_BIN_WINDOW_MS: 864e5,
    DYNAMIC_QR_PERIOD_S: 30, DEPOT: null,
};

test.before(async () => {
    db = await createDb();
    const app = createApp({ supabase: createFakeSupabase(db), config });
    await new Promise((resolve) => { server = app.listen(0, '127.0.0.1', resolve); });
    base = `http://127.0.0.1:${server.address().port}`;
});
test.after(async () => {
    if (server) await new Promise(resolve => server.close(resolve));
    if (db) await db.close();
});

const one = async (sql, params) => (await db.query(sql, params)).rows[0];

// A signed-up account (auth.users insert -> profile trigger), with a role and balances.
async function account({ role = 'user', vendorId = null, points = 0, inr = 0 } = {}) {
    seq += 1;
    const { id } = await one(`insert into auth.users (email) values ($1) returning id`, [`r${seq}@campus.test`]);
    await db.query(
        `update public.user_profiles set role = $2, vendor_id = $3, "ecoPoints" = $4, "walletBalance" = $5 where id = $1`,
        [id, role, vendorId, points, inr]);
    return { id, token: `test:${id}` };
}

async function call(method, path, { as, body } = {}) {
    const res = await fetch(base + path, {
        method,
        headers: { 'Content-Type': 'application/json', ...(as ? { Authorization: `Bearer ${as.token}` } : {}) },
        body: body === undefined ? undefined : JSON.stringify(body),
    });
    return { status: res.status, body: await res.json() };
}
const get = (path, opts) => call('GET', path, opts);
const post = (path, body, opts = {}) => call('POST', path, { ...opts, body });
const wallet = async id => one(`select "ecoPoints" as points, "walletBalance" as inr from public.user_profiles where id = $1`, [id]);

async function openPayment(student, amountInr, vendorId = 'utsav-cafe') {
    const r = await post('/api/pay/create', { vendorId, amountInr }, { as: student });
    assert.equal(r.status, 200, JSON.stringify(r.body));
    return r.body.payment.code;
}

// ---------------- sign-in and roles ----------------

test('no token: 401 with a translatable message', async () => {
    const r = await get('/api/me');
    assert.equal(r.status, 401);
    assert.equal(r.body.i18n.key, 'Please sign in.');
});

test('a forged token is refused', async () => {
    const r = await get('/api/me', { as: { token: 'test:00000000-0000-0000-0000-000000000000' } });
    assert.equal(r.status, 401);
});

test('/api/me returns the profile with its role, nothing more', async () => {
    const s = await account();
    const r = await get('/api/me', { as: s });
    assert.equal(r.status, 200);
    assert.equal(r.body.profile.id, s.id);
    assert.equal(r.body.profile.role, 'user');
    assert.equal(r.body.profile.walletBalance, undefined);
});

test('students and counter staff cannot use the admin API', async () => {
    const s = await account();
    const v = await account({ role: 'vendor', vendorId: 'utsav-cafe' });
    for (const who of [s, v]) {
        for (const path of ['/api/admin/overview', '/api/admin/users', '/api/admin/payments', '/api/admin/deleted-accounts']) {
            assert.equal((await get(path, { as: who })).status, 403, path);
        }
    }
});

test('a student cannot make themselves counter staff', async () => {
    const s = await account();
    const r = await post(`/api/admin/users/${s.id}/role`, { role: 'vendor', vendorId: 'utsav-cafe' }, { as: s });
    assert.equal(r.status, 403);
    assert.equal((await one('select role from public.user_profiles where id = $1', [s.id])).role, 'user');
});

test('students cannot open the counter page', async () => {
    const s = await account();
    assert.equal((await get('/api/counter/me', { as: s })).status, 403);
});

test('admin: gives counter access to one active counter, never to an admin', async () => {
    const a = await account({ role: 'admin' });
    const s = await account();
    const other = await account({ role: 'admin' });
    const ok = await post(`/api/admin/users/${s.id}/role`, { role: 'vendor', vendorId: 'mtr-stall' }, { as: a });
    assert.equal(ok.status, 200);
    assert.deepEqual([ok.body.user.role, ok.body.user.vendor_id], ['vendor', 'mtr-stall']);
    assert.equal((await post(`/api/admin/users/${s.id}/role`, { role: 'vendor', vendorId: 'no-such' }, { as: a })).status, 404);
    assert.equal((await post(`/api/admin/users/${other.id}/role`, { role: 'user' }, { as: a })).status, 404);
    assert.equal((await post(`/api/admin/users/${a.id}/role`, { role: 'user' }, { as: a })).status, 400);
});

// ---------------- profile ----------------

test('profile: name is required and only listed campus groups can be joined', async () => {
    const s = await account();
    assert.equal((await post('/api/me/profile', { name: '   ' }, { as: s })).status, 400);
    assert.equal((await post('/api/me/profile', { department: 'not-a-department' }, { as: s })).status, 400);
    assert.equal((await post('/api/me/profile', {}, { as: s })).status, 400);
    const r = await post('/api/me/profile', { name: 'Asha' }, { as: s });
    assert.equal(r.status, 200);
    assert.equal(r.body.profile.name, 'Asha');
});

// ---------------- wallet and payments ----------------

test('convert: points become ₹, and asking for more than you have is refused', async () => {
    const s = await account({ points: 100 });
    const r = await post('/api/wallet/convert', { amountInr: 10 }, { as: s });
    assert.equal(r.status, 200, JSON.stringify(r.body));
    assert.deepEqual(await wallet(s.id), { points: 0, inr: 10 });
    assert.equal((await post('/api/wallet/convert', { amountInr: 10 }, { as: s })).status, 400);
});

test('pay: amount must be covered by the wallet and within the counter limit', async () => {
    const s = await account({ inr: 20 });
    assert.equal((await post('/api/pay/create', { vendorId: 'utsav-cafe', amountInr: 50 }, { as: s })).status, 400);
    assert.equal((await post('/api/pay/create', { vendorId: 'utsav-cafe', amountInr: 0 }, { as: s })).status, 400);
    assert.equal((await post('/api/pay/create', { vendorId: 'no-such', amountInr: 5 }, { as: s })).status, 404);
    await openPayment(s, 5);
    assert.equal((await wallet(s.id)).inr, 20, 'nothing moves until the counter confirms');
});

test('counter: staff confirm their own counter once; the student is charged exactly once', async () => {
    const s = await account({ inr: 30 });
    const staff = await account({ role: 'vendor', vendorId: 'utsav-cafe' });
    const code = await openPayment(s, 12);
    const seen = await get(`/api/counter/payment/${code}`, { as: staff });
    assert.equal(seen.status, 200);
    assert.equal(seen.body.payment.amount_inr, 12);
    const first = await post(`/api/counter/payment/${code}/confirm`, {}, { as: staff });
    assert.equal(first.status, 200);
    assert.equal(first.body.payment.status, 'Completed');
    assert.equal((await post(`/api/counter/payment/${code}/confirm`, {}, { as: staff })).status, 409);
    assert.equal((await wallet(s.id)).inr, 18);
});

test('counter: staff of another counter can neither see nor confirm the payment', async () => {
    const s = await account({ inr: 30 });
    const printStaff = await account({ role: 'vendor', vendorId: 'college-xerox' });
    const code = await openPayment(s, 10, 'utsav-cafe');
    assert.equal((await get(`/api/counter/payment/${code}`, { as: printStaff })).status, 403);
    assert.equal((await post(`/api/counter/payment/${code}/confirm`, {}, { as: printStaff })).status, 403);
    assert.equal((await wallet(s.id)).inr, 30);
});

test('counter: staff of a switched-off counter are locked out', async () => {
    await db.query(`insert into public.vendors (id, name, category, location, active) values ('closed-test', 'Closed', 'canteen', 'x', false)`);
    const staff = await account({ role: 'vendor', vendorId: 'closed-test' });
    assert.equal((await get('/api/counter/me', { as: staff })).status, 403);
});

test("payments: a student can only see and cancel their own code", async () => {
    const s = await account({ inr: 30 });
    const other = await account();
    const code = await openPayment(s, 10);
    assert.equal((await get(`/api/pay/${code}`, { as: other })).status, 404);
    assert.equal((await post(`/api/pay/${code}/cancel`, {}, { as: other })).status, 409);
    assert.equal((await post(`/api/pay/${code}/cancel`, {}, { as: s })).status, 200);
});

test('refund: admin returns the money once, with a reason', async () => {
    const a = await account({ role: 'admin' });
    const s = await account({ inr: 30 });
    const code = await openPayment(s, 10);
    assert.equal((await post(`/api/counter/payment/${code}/confirm`, {}, { as: a })).status, 200, 'admins can act at any counter');
    assert.equal((await post(`/api/admin/payments/${code}/refund`, { reason: '' }, { as: a })).status, 400);
    assert.equal((await post(`/api/admin/payments/${code}/refund`, { reason: 'wrong item' }, { as: a })).status, 200);
    assert.equal((await post(`/api/admin/payments/${code}/refund`, { reason: 'wrong item' }, { as: a })).status, 409);
    assert.equal((await wallet(s.id)).inr, 30);
});

// ---------------- account deletion ----------------

test('delete account: needs the typed confirmation, and staff/admin accounts cannot self-delete', async () => {
    const s = await account();
    const staff = await account({ role: 'vendor', vendorId: 'utsav-cafe' });
    const a = await account({ role: 'admin' });
    assert.equal((await post('/api/me/delete', { confirm: 'delete' }, { as: s })).status, 400);
    assert.equal((await post('/api/me/delete', { confirm: 'DELETE' }, { as: staff })).status, 403);
    assert.equal((await post('/api/me/delete', { confirm: 'DELETE' }, { as: a })).status, 403);
    assert.ok(await one('select id from public.user_profiles where id = $1', [s.id]));
});

test('delete account: open code cancelled, paid ones kept, security record visible to admins', async () => {
    const a = await account({ role: 'admin' });
    const s = await account({ inr: 50, points: 7 });
    const paid = await openPayment(s, 10);
    assert.equal((await post(`/api/counter/payment/${paid}/confirm`, {}, { as: a })).status, 200);
    const open = await openPayment(s, 5);

    const r = await post('/api/me/delete', { confirm: 'DELETE' }, { as: s });
    assert.equal(r.status, 200);
    assert.equal((await get('/api/me', { as: s })).status, 401, 'the old login no longer works');

    const rows = (await db.query('select code, status, user_id from public.vendor_payments where code in ($1, $2) order by status', [paid, open])).rows;
    assert.deepEqual(rows.map(p => [p.code, p.status, p.user_id]), [[open, 'Cancelled', null], [paid, 'Completed', null]]);

    const list = await get('/api/admin/deleted-accounts', { as: a });
    assert.equal(list.status, 200);
    const rec = list.body.accounts.find(x => x.id === s.id);
    assert.ok(rec, 'security record listed');
    assert.equal(rec.wallet_inr, 40);
    assert.equal(rec.eco_points, 7);

    const refund = await post(`/api/admin/payments/${paid}/refund`, { reason: 'wrong item' }, { as: a });
    assert.equal(refund.status, 409);
    assert.equal(refund.body.i18n.key, 'This student has deleted their account, so the money cannot be returned to a wallet.');
});

test('delete account: admin payment list still loads with the student gone', async () => {
    const a = await account({ role: 'admin' });
    const r = await get('/api/admin/payments', { as: a });
    assert.equal(r.status, 200);
    assert.ok(Array.isArray(r.body.payments));
});

// ---------------- fallbacks ----------------

test('unknown API path: 404 JSON; bad JSON body: 400', async () => {
    assert.equal((await get('/api/nope')).status, 404);
    const s = await account();
    const res = await fetch(`${base}/api/me/profile`, {
        method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${s.token}` }, body: '{bad',
    });
    assert.equal(res.status, 400);
});
