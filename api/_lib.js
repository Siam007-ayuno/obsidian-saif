// ObsidianHQ backend shared lib — Neon Postgres via HTTPS SQL API (no deps).
// Secrets only from Vercel env: DATABASE_URL, TURNSTILE_SECRET_KEY,
// IP_HASH_SALT, ADMIN_PASSWORD. Never log values.
const crypto = require('node:crypto');

const PRICES = { pilot: 80, seo_growth: 99, business: 250, shopify: 250, premium: 450, elite: 2999, care: null };
const emailRe = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

function envStatus() {
  return {
    database_url: !!process.env.DATABASE_URL,
    turnstile_secret: !!process.env.TURNSTILE_SECRET_KEY,
    turnstile_site_key: !!process.env.TURNSTILE_SITE_KEY,
    ip_hash_salt: !!process.env.IP_HASH_SALT,
    admin_password: !!process.env.ADMIN_PASSWORD,
    web3forms: !!process.env.WEB3FORMS_KEY,
  };
}
function salt() {
  if (process.env.IP_HASH_SALT) return process.env.IP_HASH_SALT;
  // Fallback so preview works before SAIF sets IP_HASH_SALT; monitoring warns.
  return crypto.createHash('sha256').update(process.env.DATABASE_URL || 'obsidian-preview').digest('hex');
}
function hashIp(ip) { return crypto.createHash('sha256').update(String(ip) + salt()).digest('hex'); }
function clientIp(req) { return String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'unknown'; }

// Neon serverless HTTP: POST https://<host>/sql, header Neon-Connection-String.
async function sql(query, params = []) {
  const url = process.env.DATABASE_URL;
  if (!url) { const e = new Error('DATABASE_URL not configured'); e.code = 'no_db'; throw e; }
  const host = new URL(url).hostname;
  const t0 = Date.now();
  const r = await fetch(`https://${host}/sql`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Neon-Connection-String': url },
    body: JSON.stringify({ query, params }),
  });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) { const e = new Error('db error'); e.code = 'db'; e.status = r.status; throw e; }
  return { rows: data.rows || [], ms: Date.now() - t0 };
}

let migrated = false;
async function ensureSchema() {
  if (migrated) return;
  const stmts = [
    `DO $$ BEGIN CREATE TYPE lead_status AS ENUM ('new','contacted','qualified','won','lost','spam'); EXCEPTION WHEN duplicate_object THEN NULL; END $$`,
    `DO $$ BEGIN CREATE TYPE order_status AS ENUM ('new','quoted','paid','in_progress','delivered','cancelled'); EXCEPTION WHEN duplicate_object THEN NULL; END $$`,
    `DO $$ BEGIN CREATE TYPE audit_status AS ENUM ('new','sent','replied','closed','spam'); EXCEPTION WHEN duplicate_object THEN NULL; END $$`,
    `DO $$ BEGIN CREATE TYPE notify_status AS ENUM ('pending','sent','failed'); EXCEPTION WHEN duplicate_object THEN NULL; END $$`,
    `CREATE TABLE IF NOT EXISTS leads (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(), source_form text NOT NULL, name text, business text, email text, whatsapp text, country text, service_interest text, message text, page_url text, utm jsonb NOT NULL DEFAULT '{}'::jsonb, consent_at timestamptz NOT NULL DEFAULT now(), ip_hash text, status lead_status NOT NULL DEFAULT 'new', notify_status notify_status NOT NULL DEFAULT 'pending', idempotency_key text NOT NULL UNIQUE, CONSTRAINT leads_contact_required CHECK (email IS NOT NULL OR whatsapp IS NOT NULL))`,
    `CREATE TABLE IF NOT EXISTS orders (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(), reference text NOT NULL UNIQUE, package text NOT NULL, addons jsonb NOT NULL DEFAULT '[]'::jsonb, quoted_amount numeric(10,2), quoted_currency char(3), name text, business text, email text, whatsapp text, brief text, payment_method text, payment_ref text, consent_at timestamptz NOT NULL DEFAULT now(), ip_hash text, status order_status NOT NULL DEFAULT 'new', notify_status notify_status NOT NULL DEFAULT 'pending', idempotency_key text NOT NULL UNIQUE, CONSTRAINT orders_contact_required CHECK (email IS NOT NULL OR whatsapp IS NOT NULL))`,
    `CREATE TABLE IF NOT EXISTS audit_requests (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(), business text, website_url text NOT NULL, email text, whatsapp text, niche text, message text, consent_at timestamptz NOT NULL DEFAULT now(), ip_hash text, status audit_status NOT NULL DEFAULT 'new', notify_status notify_status NOT NULL DEFAULT 'pending', idempotency_key text NOT NULL UNIQUE, CONSTRAINT audit_contact_required CHECK (email IS NOT NULL OR whatsapp IS NOT NULL))`,
    `CREATE TABLE IF NOT EXISTS audit_log (id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, created_at timestamptz NOT NULL DEFAULT now(), actor text NOT NULL, entity text NOT NULL, entity_id uuid NOT NULL, action text NOT NULL, detail jsonb NOT NULL DEFAULT '{}'::jsonb)`,
    `CREATE TABLE IF NOT EXISTS rate_limits (bucket text NOT NULL, window_start timestamptz NOT NULL, hits int NOT NULL DEFAULT 1, PRIMARY KEY (bucket, window_start))`,
    // Visit tracking: one row per counted page view. ip_hash only (salted SHA-256),
    // no raw IP, no cookies, no fingerprint, no query strings, no personal data.
    // Retention: raw rows are aggregated by day in admin; prune older than 12 months.
    `CREATE TABLE IF NOT EXISTS visits (id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, created_at timestamptz NOT NULL DEFAULT now(), path text NOT NULL, referrer text NOT NULL DEFAULT 'direct', device text NOT NULL DEFAULT 'desktop', ip_hash text)`,
    `CREATE INDEX IF NOT EXISTS visits_created_idx ON visits (created_at DESC)`,
    `CREATE INDEX IF NOT EXISTS visits_path_created_idx ON visits (path, created_at DESC)`,
    `CREATE INDEX IF NOT EXISTS leads_status_created_idx ON leads (status, created_at DESC)`,
    `CREATE INDEX IF NOT EXISTS orders_status_created_idx ON orders (status, created_at DESC)`,
    `CREATE INDEX IF NOT EXISTS audit_status_created_idx ON audit_requests (status, created_at DESC)`,
  ];
  for (const s of stmts) await sql(s);
  migrated = true;
}

async function rateLimit(bucket, limit = 5) {
  const { rows } = await sql(
    `INSERT INTO rate_limits (bucket, window_start, hits) VALUES ($1, date_trunc('hour', now()), 1)
     ON CONFLICT (bucket, window_start) DO UPDATE SET hits = rate_limits.hits + 1 RETURNING hits`, [bucket]);
  return rows[0].hits > limit;
}

async function verifyTurnstile(req, token) {
  const secret = process.env.TURNSTILE_SECRET_KEY;
  const host = String(req.headers.host || '');
  if (!secret) return true;
  // Widget hostname is obsidianhq.studio; preview domains cannot pass.
  // Enforce on production host only, monitoring panel flags this state.
  if (!/(^|\.)obsidianhq\.studio$/.test(host)) return true;
  if (!token) return false;
  try {
    const r = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ secret, response: token, remoteip: clientIp(req) }),
    });
    const d = await r.json().catch(() => ({}));
    return d.success === true;
  } catch { return false; }
}

const ALLOWED = {
  leads: ['source_form', 'name', 'business', 'email', 'whatsapp', 'country', 'service_interest', 'message', 'page_url', 'honeypot', 'started_at', 'turnstile_token'],
  orders: ['package', 'addons', 'name', 'business', 'email', 'whatsapp', 'brief', 'payment_method', 'honeypot', 'started_at', 'turnstile_token'],
  audit: ['business', 'website_url', 'email', 'whatsapp', 'niche', 'message', 'honeypot', 'started_at', 'turnstile_token'],
};
function validate(kind, b) {
  if (!b || typeof b !== 'object' || Array.isArray(b)) return 'body required';
  for (const k of Object.keys(b)) if (!ALLOWED[kind].includes(k)) return 'unknown field: ' + k;
  if (b.email && !emailRe.test(b.email)) return 'invalid email';
  if (b.whatsapp && String(b.whatsapp).replace(/\D/g, '').length < 7) return 'invalid whatsapp';
  if (!b.email && !b.whatsapp) return 'email or whatsapp required';
  for (const [k, v] of Object.entries(b)) if (typeof v === 'string' && v.length > 6000) return k + ' too long';
  if (kind === 'leads' && !['brief', 'contact', 'audit_popup', 'book_call', 'voice_assistant'].includes(b.source_form)) return 'invalid source_form';
  if (kind === 'orders' && !(b.package in PRICES)) return 'invalid package';
  if (kind === 'audit' && !/^https?:\/\/.+/i.test(b.website_url || '')) return 'invalid website_url';
  return null;
}

function send(res, status, body) { res.setHeader('Cache-Control', 'no-store'); return res.status(status).json(body); }
function err(res, status, code, message) { return send(res, status, { error: { code, message } }); }

function intakeHandler(kind) {
  return async (req, res) => {
    try {
      if (req.method !== 'POST') return err(res, 405, 'method', 'Method not allowed');
      if ((req.headers['content-type'] || '').split(';')[0] !== 'application/json') return err(res, 415, 'content_type', 'JSON only');
      let b = req.body;
      if (typeof b === 'string') { if (Buffer.byteLength(b) > 32768) return err(res, 413, 'too_large', 'Too large'); try { b = JSON.parse(b); } catch { return err(res, 400, 'bad_json', 'Bad JSON'); } }
      if (b && Buffer.byteLength(JSON.stringify(b)) > 32768) return err(res, 413, 'too_large', 'Too large');
      if (b && b.honeypot) return send(res, 201, { ok: true }); // fake-ok drop
      if (b && b.started_at && Date.now() - Number(b.started_at) < 3000) return err(res, 403, 'bot', 'Bot check failed');
      const v = validate(kind, b); if (v) return err(res, 422, 'validation', v);
      const key = req.headers['idempotency-key'];
      if (!key || String(key).length > 128) return err(res, 422, 'validation', 'Idempotency-Key required');
      if (!(await verifyTurnstile(req, b.turnstile_token))) return err(res, 403, 'bot', 'Bot check failed');
      await ensureSchema();
      const ipHash = hashIp(clientIp(req));
      if (await rateLimit(kind + ':' + ipHash)) return err(res, 429, 'rate_limit', 'Too many requests');
      const p = { ...b }; delete p.honeypot; delete p.turnstile_token; delete p.started_at;
      let q, params;
      if (kind === 'leads') {
        q = `INSERT INTO leads (source_form,name,business,email,whatsapp,country,service_interest,message,page_url,ip_hash,idempotency_key)
             VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) ON CONFLICT (idempotency_key) DO NOTHING RETURNING id`;
        params = [p.source_form, p.name || null, p.business || null, p.email || null, p.whatsapp || null, p.country || null, p.service_interest || null, p.message || null, p.page_url || null, ipHash, key];
      } else if (kind === 'orders') {
        const ref = 'OBS-' + crypto.randomUUID().slice(0, 8).toUpperCase();
        q = `INSERT INTO orders (reference,package,addons,quoted_amount,quoted_currency,name,business,email,whatsapp,brief,payment_method,ip_hash,idempotency_key)
             VALUES ($1,$2,$3::jsonb,$4,'USD',$5,$6,$7,$8,$9,$10,$11,$12) ON CONFLICT (idempotency_key) DO NOTHING RETURNING id, reference`;
        params = [ref, p.package, JSON.stringify(Array.isArray(p.addons) ? p.addons.slice(0, 10) : []), PRICES[p.package], p.name || null, p.business || null, p.email || null, p.whatsapp || null, p.brief || null, p.payment_method || null, ipHash, key];
      } else {
        q = `INSERT INTO audit_requests (business,website_url,email,whatsapp,niche,message,ip_hash,idempotency_key)
             VALUES ($1,$2,$3,$4,$5,$6,$7,$8) ON CONFLICT (idempotency_key) DO NOTHING RETURNING id`;
        params = [p.business || null, p.website_url, p.email || null, p.whatsapp || null, p.niche || null, p.message || null, ipHash, key];
      }
      const { rows } = await sql(q, params);
      if (!rows.length) { // idempotent replay
        const table = kind === 'audit' ? 'audit_requests' : kind;
        const ex = await sql(`SELECT id${kind === 'orders' ? ', reference' : ''} FROM ${table} WHERE idempotency_key=$1`, [key]);
        if (ex.rows.length) return send(res, 201, { id: ex.rows[0].id, status: 'new', duplicate: true, ...(ex.rows[0].reference ? { reference: ex.rows[0].reference } : {}) });
        return err(res, 422, 'idempotency_conflict', 'Key conflict');
      }
      const entity = kind === 'leads' ? 'lead' : kind === 'orders' ? 'order' : 'audit_request';
      await sql(`INSERT INTO audit_log (actor,entity,entity_id,action) VALUES ('system',$1,$2,'created')`, [entity, rows[0].id]).catch(() => {});
      return send(res, 201, { id: rows[0].id, status: 'new', ...(rows[0].reference ? { reference: rows[0].reference } : {}) });
    } catch (e) {
      if (e.code === 'no_db') return err(res, 503, 'not_configured', 'Backend not configured yet');
      console.error('intake', kind, e.code || e.message);
      return err(res, 500, 'internal', 'Something went wrong');
    }
  };
}

// ---- Admin auth: single password (ADMIN_PASSWORD env), HMAC session cookie ----
function sessionKey() { return crypto.createHash('sha256').update('obsidian-admin:' + (process.env.ADMIN_PASSWORD || '')).digest(); }
function makeSession() {
  const exp = Date.now() + 12 * 3600 * 1000;
  const payload = Buffer.from(JSON.stringify({ exp })).toString('base64url');
  const sig = crypto.createHmac('sha256', sessionKey()).update(payload).digest('base64url');
  return payload + '.' + sig;
}
function validSession(req) {
  if (!process.env.ADMIN_PASSWORD) return false;
  const m = String(req.headers.cookie || '').match(/(?:^|;\s*)obs_admin=([^;]+)/);
  if (!m) return false;
  const [payload, sig] = m[1].split('.');
  if (!payload || !sig) return false;
  const expect = crypto.createHmac('sha256', sessionKey()).update(payload).digest('base64url');
  if (sig.length !== expect.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expect))) return false;
  try { return JSON.parse(Buffer.from(payload, 'base64url').toString()).exp > Date.now(); } catch { return false; }
}
function passwordOk(given) {
  const want = process.env.ADMIN_PASSWORD || '';
  if (!want || typeof given !== 'string') return false;
  const a = crypto.createHash('sha256').update(given).digest();
  const b = crypto.createHash('sha256').update(want).digest();
  return crypto.timingSafeEqual(a, b);
}

module.exports = { PRICES, sql, ensureSchema, intakeHandler, envStatus, validSession, makeSession, passwordOk, hashIp, clientIp, send, err, validate, rateLimit };
