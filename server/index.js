require('dotenv').config({ quiet: true });

const crypto = require('crypto');
const { createClient } = require('@supabase/supabase-js');

const { createApp } = require('./app');

// Supabase verifies login tokens with WebCrypto; make sure it is available on every Node version.
if (!globalThis.crypto) globalThis.crypto = crypto.webcrypto;

// ==========================================
// 0. CONFIGURATION (all secrets come from the environment)
// ==========================================

function intFromEnv(name, fallback) {
    const n = parseInt(process.env[name], 10);
    return Number.isFinite(n) && n >= 0 ? n : fallback;
}
function numFromEnv(name, fallback) {
    const n = parseFloat(process.env[name]);
    return Number.isFinite(n) ? n : fallback;
}
function boolFromEnv(name, fallback) {
    const v = String(process.env[name] || '').trim().toLowerCase();
    if (['1', 'true', 'yes', 'on'].includes(v)) return true;
    if (['0', 'false', 'no', 'off'].includes(v)) return false;
    return fallback;
}

// Scan-session signing secret (bin scans only; user logins are handled by Supabase Auth).
let JWT_SECRET = process.env.JWT_SECRET;
if (!JWT_SECRET || JWT_SECRET.length < 32) {
    if (JWT_SECRET) console.warn('⚠️  JWT_SECRET is shorter than 32 characters — ignoring it.');
    JWT_SECRET = crypto.randomBytes(48).toString('hex');
    console.warn('⚠️  JWT_SECRET not set: using a random per-process secret. In-progress bin scans are lost on restart.');
}

const QR_SECRET = process.env.QR_SECRET && process.env.QR_SECRET.length >= 32 ? process.env.QR_SECRET : null;
if (!QR_SECRET) console.warn('⚠️  QR_SECRET not set (min 32 chars): bin QR verification and bin devices are disabled.');

const config = {
    JWT_SECRET,
    JWT_ISSUER: 'naav-bins',
    SCAN_AUDIENCE: 'naav-bins-scan',
    QR_SECRET,
    SCAN_SESSION_TTL: process.env.SCAN_SESSION_TTL || '5m',
    // Rate limits: cooldown per user per bin, and a daily cap per user.
    REWARD_COOLDOWN_MS: intFromEnv('REWARD_COOLDOWN_SECONDS', 20) * 1000,
    DAILY_ITEM_LIMIT: intFromEnv('DAILY_ITEM_LIMIT', 30),
    // Geofence: the user's phone must be within ~GEOFENCE_RADIUS_M of the bin.
    GEOFENCE_ENABLED: boolFromEnv('GEOFENCE_ENABLED', true),
    GEOFENCE_RADIUS_M: intFromEnv('GEOFENCE_RADIUS_M', 50),
    GEOFENCE_MAX_ACCURACY_M: intFromEnv('GEOFENCE_MAX_ACCURACY_M', 100),
    // Duplicate-photo check (perceptual hash, Hamming distance out of 64 bits).
    PHASH_THRESHOLD: intFromEnv('PHASH_THRESHOLD', 6),
    DUPLICATE_USER_WINDOW_MS: intFromEnv('DUPLICATE_WINDOW_DAYS', 30) * 24 * 60 * 60 * 1000,
    DUPLICATE_BIN_WINDOW_MS: intFromEnv('DUPLICATE_BIN_WINDOW_HOURS', 24) * 60 * 60 * 1000,
    // Rotating QR codes on bin screens.
    DYNAMIC_QR_PERIOD_S: Math.max(10, intFromEnv('DYNAMIC_QR_PERIOD_SECONDS', 30)),
    // Start point of the collection route (e.g. the waste yard). Defaults to the first bin due.
    DEPOT: Number.isFinite(numFromEnv('DEPOT_LAT', NaN)) && Number.isFinite(numFromEnv('DEPOT_LNG', NaN))
        ? { lat: numFromEnv('DEPOT_LAT', 0), lng: numFromEnv('DEPOT_LNG', 0) } : null,
};
if (!config.GEOFENCE_ENABLED) console.warn('⚠️  GEOFENCE_ENABLED=false: users can scan bins from anywhere.');

const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_SECRET_KEY = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!SUPABASE_URL || !SUPABASE_SECRET_KEY) {
    console.error('❌ SUPABASE_URL and SUPABASE_SECRET_KEY must be set. See server/.env.example');
    process.exit(1);
}

const CORS_ORIGINS = (process.env.CORS_ORIGINS || '')
    .split(',')
    .map(s => s.trim().replace(/\/+$/, ''))
    .filter(Boolean);
if (!CORS_ORIGINS.length) console.warn('⚠️  CORS_ORIGINS not set: API accepts requests from any website origin.');

// ==========================================
// 1. CONNECTIONS
// ==========================================

const supabase = createClient(SUPABASE_URL, SUPABASE_SECRET_KEY, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
});
console.log('⚡ Supabase connected (database + authentication)');

// Read-only check that supabase/002_operations.sql has been applied; without it most endpoints fail.
Promise.all([
    supabase.from('waste_logs').select('id').limit(1),
    supabase.from('reward_rules').select('waste_type').limit(1),
    supabase.from('bins').select('qr_mode').limit(1),
]).then((results) => {
    const failed = results.find(r => r.error);
    if (failed) {
        console.error(`❌ Database schema is out of date (${failed.error.message}).\n   Run server/supabase/002_operations.sql in the Supabase SQL Editor, then restart the API.`);
    }
}).catch(() => { /* network issue: requests will report it */ });

// ==========================================
// 2. APP (middleware, routes and fallbacks live in app.js)
// ==========================================

const app = createApp({ supabase, config, corsOrigins: CORS_ORIGINS });

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`✅ Naav Bins API running on port ${PORT}`));
