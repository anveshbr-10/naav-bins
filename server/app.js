// Builds the Express app from its dependencies, without opening a port, so tests can drive the
// real routes against a test database. index.js supplies the Supabase client and configuration.
const express = require('express');
const cors = require('cors');

const { createStore } = require('./lib/store');
const { render } = require('./lib/rewards');

function createApp({ supabase, config, corsOrigins = [], store = createStore(supabase) }) {
    const CORS_ORIGINS = corsOrigins;

    // ==========================================
    // 2. APP + MIDDLEWARE
    // ==========================================

    const app = express();
    app.disable('x-powered-by');
    app.set('trust proxy', 1); // Render sits behind one proxy; needed for correct client IPs

    app.use((req, res, next) => {
        res.set({
            'X-Content-Type-Options': 'nosniff',
            'X-Frame-Options': 'DENY',
            'Referrer-Policy': 'no-referrer',
            'Cache-Control': 'no-store',
        });
        next();
    });

    app.use(cors({
        origin(origin, callback) {
            // Requests without an Origin header (curl, bin devices) carry no browser credentials.
            if (!origin || !CORS_ORIGINS.length || CORS_ORIGINS.includes(origin)) return callback(null, true);
            return callback(null, false);
        },
        methods: ['GET', 'POST'],
        allowedHeaders: ['Content-Type', 'Authorization', 'X-Bin-Id', 'X-Device-Key'],
        maxAge: 600,
    }));

    app.use(express.json({ limit: '16kb' }));

    // Errors carry the English template and its parameters, so the web app can translate them.
    function fail(res, code, template, params) {
        const message = render(template, params);
        return res.status(code).json({ status: 'error', error: message, message, i18n: { key: template, params: params || null } });
    }

    function rateLimit({ windowMs, max, keyFn }) {
        const hits = new Map();
        setInterval(() => {
            const now = Date.now();
            for (const [key, entry] of hits) if (entry.reset <= now) hits.delete(key);
        }, windowMs).unref();

        return (req, res, next) => {
            const key = keyFn(req);
            const now = Date.now();
            let entry = hits.get(key);
            if (!entry || entry.reset <= now) {
                entry = { count: 0, reset: now + windowMs };
                hits.set(key, entry);
            }
            entry.count += 1;
            if (entry.count > max) {
                res.set('Retry-After', String(Math.ceil((entry.reset - now) / 1000)));
                return fail(res, 429, 'Too many requests. Please try again later.');
            }
            next();
        };
    }

    // --- Authentication (Supabase Auth) ---
    // Sign-up, login, social login, email verification and password reset happen between the browser
    // and Supabase Auth. The API verifies the Supabase access token on each request.
    const str = v => (typeof v === 'string' ? v.trim() : '');

    async function verifyToken(req, res, next) {
        const header = req.headers.authorization || '';
        const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
        if (!token) return fail(res, 401, 'Please sign in.');
        try {
            const { data, error } = await supabase.auth.getClaims(token);
            const claims = data && data.claims;
            if (error || !claims || claims.role !== 'authenticated' || typeof claims.sub !== 'string') {
                return fail(res, 401, 'Your session has expired. Please sign in again.');
            }
            const meta = claims.user_metadata || {};
            req.user = {
                id: claims.sub,
                email: typeof claims.email === 'string' ? claims.email : '',
                name: str(meta.name) || str(meta.full_name),
            };
            next();
        } catch {
            return fail(res, 401, 'Your session has expired. Please sign in again.');
        }
    }

    // Loads the caller's profile (creating it if the sign-up trigger has not).
    async function loadProfile(req, res, next) {
        const profile = await store.ensureProfile(req.user);
        if (!profile) return fail(res, 401, 'This account no longer exists. Please sign in again.');
        req.profile = profile;
        next();
    }

    // Roles live only in user_profiles.role and are read fresh on every request.
    function requireRole(...roles) {
        return (req, res, next) => {
            if (!req.profile || !roles.includes(req.profile.role)) return fail(res, 403, 'Admin access required');
            next();
        };
    }

    const MIN = 60 * 1000;
    const ctx = {
        app, supabase, store, config, fail, str,
        verifyToken, loadProfile, requireAdmin: requireRole('admin'), requireCounter: requireRole('admin', 'vendor'),
        limiters: {
            scan: rateLimit({ windowMs: MIN, max: 20, keyFn: req => `scan:${req.user.id}` }),
            write: rateLimit({ windowMs: MIN, max: 30, keyFn: req => `write:${req.user.id}` }),
            device: rateLimit({ windowMs: MIN, max: 120, keyFn: req => `device:${req.get('x-bin-id') || req.ip}` }),
            emailCheck: rateLimit({ windowMs: MIN, max: 20, keyFn: req => `email:${req.ip}` }),
        },
        // Short-lived caches that writes can clear.
        caches: { stats: null, leagues: new Map() },
    };

    // ==========================================
    // 3. ROUTES
    // ==========================================

    require('./routes/public')(ctx);
    require('./routes/user')(ctx);
    require('./routes/admin')(ctx);
    require('./routes/device')(ctx);

    // ==========================================
    // 4. FALLBACKS
    // ==========================================

    app.use('/api', (req, res) => fail(res, 404, 'Not found'));

    // eslint-disable-next-line no-unused-vars
    app.use((err, req, res, next) => {
        if (err && err.type === 'entity.too.large') return fail(res, 413, 'Request too large');
        if (err && err.type === 'entity.parse.failed') return fail(res, 400, 'Invalid JSON body');
        console.error('Unhandled error:', err);
        return fail(res, 500, 'Server Error');
    });

    return app;
}

module.exports = { createApp };
