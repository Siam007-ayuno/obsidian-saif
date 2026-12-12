// ObsidianHQ admin API — password session, monitoring, status updates.
// All data endpoints require valid session cookie. No public read ever.
const { sql, ensureSchema, envStatus, validSession, makeSession, passwordOk, send, err } = require('./_lib');

const TABLES = {
  leads: { table: 'leads', entity: 'lead', statuses: ['new', 'contacted', 'qualified', 'won', 'lost', 'spam'] },
  orders: { table: 'orders', entity: 'order', statuses: ['new', 'quoted', 'paid', 'in_progress', 'delivered', 'cancelled'] },
  audit: { table: 'audit_requests', entity: 'audit_request', statuses: ['new', 'sent', 'replied', 'closed', 'spam'] },
};
const loginHits = new Map();
function loginLimited(ip) {
  const now = Date.now(); const a = (loginHits.get(ip) || []).filter(t => now - t < 900000);
  a.push(now); loginHits.set(ip, a); return a.length > 10;
}

async function overview() {
  const t0 = Date.now();
  await ensureSchema();
  const ping = await sql('SELECT 1 AS ok');
  const counts = {};
  for (const [k, t] of Object.entries(TABLES)) {
    const total = await sql(`SELECT count(*)::int AS n, count(*) FILTER (WHERE created_at > now()-interval '24 hours')::int AS last24, count(*) FILTER (WHERE created_at > now()-interval '7 days')::int AS last7, count(*) FILTER (WHERE status='new')::int AS new_count, count(*) FILTER (WHERE notify_status='failed')::int AS notify_failed FROM ${t.table}`);
    const byStatus = await sql(`SELECT status, count(*)::int AS n FROM ${t.table} GROUP BY status ORDER BY n DESC`);
    counts[k] = { ...total.rows[0], by_status: byStatus.rows };
  }
  const daily = await sql(`
    SELECT d::date AS day,
      (SELECT count(*)::int FROM leads WHERE created_at::date=d::date) AS leads,
      (SELECT count(*)::int FROM orders WHERE created_at::date=d::date) AS orders,
      (SELECT count(*)::int FROM audit_requests WHERE created_at::date=d::date) AS audit
    FROM generate_series(now()-interval '13 days', now(), interval '1 day') d ORDER BY day`);
  const recentLog = await sql(`SELECT created_at, actor, entity, action, detail FROM audit_log ORDER BY id DESC LIMIT 20`);
  const rate = await sql(`SELECT coalesce(sum(hits),0)::int AS hits_24h, count(*)::int AS buckets FROM rate_limits WHERE window_start > now()-interval '24 hours'`);
  const dbSize = await sql(`SELECT pg_size_pretty(pg_database_size(current_database())) AS size`).catch(() => ({ rows: [{ size: null }] }));
  // ---- Traffic (visits): counts, uniques (ip_hash per day), top pages/referrers, device split ----
  const traffic = await sql(`SELECT
      count(*) FILTER (WHERE created_at > now()-interval '24 hours')::int AS visits_24h,
      count(DISTINCT ip_hash) FILTER (WHERE created_at > now()-interval '24 hours')::int AS uniques_24h,
      count(*) FILTER (WHERE created_at > now()-interval '7 days')::int AS visits_7d,
      count(DISTINCT ip_hash) FILTER (WHERE created_at > now()-interval '7 days')::int AS uniques_7d,
      count(*) FILTER (WHERE created_at > now()-interval '30 days')::int AS visits_30d,
      count(DISTINCT ip_hash) FILTER (WHERE created_at > now()-interval '30 days')::int AS uniques_30d,
      count(*)::int AS visits_total FROM visits`).catch(() => ({ rows: [null] }));
  const trafficDaily = await sql(`
    SELECT d::date AS day,
      (SELECT count(*)::int FROM visits WHERE created_at::date=d::date) AS visits,
      (SELECT count(DISTINCT ip_hash)::int FROM visits WHERE created_at::date=d::date) AS uniques
    FROM generate_series(now()-interval '13 days', now(), interval '1 day') d ORDER BY day`).catch(() => ({ rows: [] }));
  const topPages = await sql(`SELECT path, count(*)::int AS n FROM visits WHERE created_at > now()-interval '7 days' GROUP BY path ORDER BY n DESC LIMIT 10`).catch(() => ({ rows: [] }));
  const topRefs = await sql(`SELECT referrer, count(*)::int AS n FROM visits WHERE created_at > now()-interval '7 days' GROUP BY referrer ORDER BY n DESC LIMIT 10`).catch(() => ({ rows: [] }));
  const devices = await sql(`SELECT device, count(*)::int AS n FROM visits WHERE created_at > now()-interval '7 days' GROUP BY device ORDER BY n DESC`).catch(() => ({ rows: [] }));
  return {
    counts, daily: daily.rows, recent_log: recentLog.rows,
    traffic: {
      ...(traffic.rows[0] || { visits_24h: 0, uniques_24h: 0, visits_7d: 0, uniques_7d: 0, visits_30d: 0, uniques_30d: 0, visits_total: 0 }),
      daily: trafficDaily.rows, top_pages: topPages.rows, top_referrers: topRefs.rows, devices: devices.rows,
    },
    monitoring: {
      db: 'ok', db_ms: ping.ms, db_size: dbSize.rows[0].size,
      env: envStatus(), rate_limit_24h: rate.rows[0],
      overview_ms: Date.now() - t0, server_time: new Date().toISOString(),
      warnings: [
        ...(!process.env.IP_HASH_SALT ? ['IP_HASH_SALT not set — using derived fallback. Set it in Vercel env.'] : []),
        ...(!process.env.TURNSTILE_SECRET_KEY ? ['Turnstile secret not set on this environment.'] : []),
      ],
    },
  };
}

module.exports = async (req, res) => {
  try {
    const action = String((req.query && req.query.action) || '');
    let body = req.body;
    if (typeof body === 'string') { try { body = JSON.parse(body); } catch { body = {}; } }
    body = body || {};

    if (action === 'login') {
      if (req.method !== 'POST') return err(res, 405, 'method', 'Method not allowed');
      if (!process.env.ADMIN_PASSWORD) return err(res, 503, 'not_configured', 'ADMIN_PASSWORD not set in Vercel env yet');
      const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'unknown';
      if (loginLimited(ip)) return err(res, 429, 'rate_limit', 'Too many login attempts, wait 15 minutes');
      if (!passwordOk(body.password)) return err(res, 401, 'auth', 'Wrong password');
      res.setHeader('Set-Cookie', `obs_admin=${makeSession()}; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=43200`);
      return send(res, 200, { ok: true });
    }
    if (action === 'logout') {
      res.setHeader('Set-Cookie', 'obs_admin=; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=0');
      return send(res, 200, { ok: true });
    }
    if (action === 'me') return send(res, 200, { authed: validSession(req), admin_configured: !!process.env.ADMIN_PASSWORD, env: envStatus() });

    if (!validSession(req)) return err(res, 401, 'auth', 'Login required');

    if (action === 'overview') {
      if (!process.env.DATABASE_URL) return send(res, 200, { counts: null, daily: [], recent_log: [], monitoring: { db: 'not_configured', env: envStatus(), warnings: ['DATABASE_URL not set on this environment (Preview needs its own env entry).'] } });
      return send(res, 200, await overview());
    }
    if (action === 'list') {
      const t = TABLES[String(req.query.kind || '')];
      if (!t) return err(res, 422, 'validation', 'invalid kind');
      await ensureSchema();
      const status = String(req.query.status || '');
      const q = String(req.query.q || '').slice(0, 80);
      const params = []; const where = [];
      if (status && t.statuses.includes(status)) { params.push(status); where.push(`status=$${params.length}`); }
      if (q) { params.push('%' + q + '%'); where.push(`(coalesce(name,'')||coalesce(business,'')||coalesce(email,'')||coalesce(whatsapp,'')) ILIKE $${params.length}`); }
      const { rows } = await sql(`SELECT * FROM ${t.table} ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY created_at DESC LIMIT 200`, params);
      for (const r of rows) delete r.ip_hash;
      return send(res, 200, { rows });
    }
    if (action === 'status') {
      if (req.method !== 'POST') return err(res, 405, 'method', 'Method not allowed');
      const t = TABLES[String(body.kind || '')];
      if (!t || !t.statuses.includes(body.status) || !/^[0-9a-f-]{36}$/i.test(body.id || '')) return err(res, 422, 'validation', 'invalid kind/status/id');
      await ensureSchema();
      const before = await sql(`SELECT status FROM ${t.table} WHERE id=$1`, [body.id]);
      if (!before.rows.length) return err(res, 404, 'not_found', 'Not found');
      await sql(`UPDATE ${t.table} SET status=$1, updated_at=now() WHERE id=$2`, [body.status, body.id]);
      await sql(`INSERT INTO audit_log (actor,entity,entity_id,action,detail) VALUES ('saif',$1,$2,'status_changed',$3::jsonb)`,
        [t.entity, body.id, JSON.stringify({ from: before.rows[0].status, to: body.status })]);
      return send(res, 200, { ok: true });
    }
    return err(res, 404, 'not_found', 'Unknown action');
  } catch (e) {
    console.error('admin', e.code || e.message);
    return err(res, 500, 'internal', 'Something went wrong');
  }
};
