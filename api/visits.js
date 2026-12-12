// ObsidianHQ visit tracking — POST /api/visits (public, no auth).
// Stores one row per page view: path, referrer host, device class, ip_hash.
// No cookies, no fingerprint, no raw IP, no query strings, no personal data.
// Rate-limited per ip_hash (120/hour) + 60s dedupe per ip_hash+path so a
// reload/double-fire does not inflate counts. GET is not allowed.
const { sql, ensureSchema, hashIp, clientIp, rateLimit, send, err } = require('./_lib');

module.exports = async (req, res) => {
  try {
    if (req.method !== 'POST') return err(res, 405, 'method', 'Method not allowed');
    if ((req.headers['content-type'] || '').split(';')[0] !== 'application/json') return err(res, 415, 'content_type', 'JSON only');
    let b = req.body;
    if (typeof b === 'string') { if (Buffer.byteLength(b) > 4096) return err(res, 413, 'too_large', 'Too large'); try { b = JSON.parse(b); } catch { return err(res, 400, 'bad_json', 'Bad JSON'); } }
    if (!b || typeof b !== 'object' || Array.isArray(b)) return err(res, 400, 'bad_json', 'Bad JSON');
    const path = typeof b.path === 'string' ? b.path.slice(0, 200) : '';
    if (!/^\/[A-Za-z0-9\-_\/\.]*$/.test(path) || path.includes('..')) return err(res, 422, 'validation', 'invalid path');
    const referrer = typeof b.referrer === 'string' ? b.referrer.slice(0, 120) : 'direct';
    if (!/^[A-Za-z0-9.\-:]*$/.test(referrer)) return err(res, 422, 'validation', 'invalid referrer');
    const device = ['mobile', 'tablet', 'desktop'].includes(b.device) ? b.device : 'desktop';
    await ensureSchema();
    const ipHash = hashIp(clientIp(req));
    if (await rateLimit('visits:' + ipHash, 120)) return err(res, 429, 'rate_limit', 'Too many requests');
    // Dedupe: same visitor + same page within 60s counts once.
    const { rows } = await sql(
      `INSERT INTO visits (path, referrer, device, ip_hash)
       SELECT $1, $2, $3, $4 WHERE NOT EXISTS (
         SELECT 1 FROM visits WHERE ip_hash = $4 AND path = $1 AND created_at > now() - interval '60 seconds')
       RETURNING id`,
      [path, referrer, device, ipHash]);
    return send(res, 201, { ok: true, counted: rows.length === 1 });
  } catch (e) {
    if (e.code === 'no_db') return err(res, 503, 'not_configured', 'Backend not configured yet');
    console.error('visits', e.code || e.message);
    return err(res, 500, 'internal', 'Something went wrong');
  }
};
