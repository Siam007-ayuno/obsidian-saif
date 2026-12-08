// Obsidian Studio form relay: saves brief / booking / enquiry submissions
// to the studio inbox (hello@obsidianhq.studio) via FormSubmit.
// No secrets in code. Guards: same-origin, allowlisted form kinds,
// length caps, honeypot, link-spam heuristic, best-effort rate limit.
const KINDS = new Set(['brief','bookingForm','enquiryForm','feedbackForm','callbackForm']);
const hits = new Map(); // ip -> [timestamps] (best effort, per instance)

function rateLimited(ip) {
  const now = Date.now();
  const arr = (hits.get(ip) || []).filter(t => now - t < 3600000);
  arr.push(now);
  hits.set(ip, arr);
  return arr.length > 6; // max 6 submissions/hour/IP
}

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ ok: false });
  const origin = req.headers.origin || req.headers.referer || '';
  let host = '';
  try { host = new URL(origin).hostname; } catch (e) {}
  if (host !== 'obsidianhq.studio' && host !== 'www.obsidianhq.studio') {
    return res.status(403).json({ ok: false });
  }
  let body = req.body;
  if (typeof body === 'string') { try { body = JSON.parse(body); } catch (e) { body = null; } }
  if (!body || typeof body !== 'object') return res.status(400).json({ ok: false });
  const kind = String(body.kind || '');
  const subject = String(body.subject || '').slice(0, 140).replace(/[\r\n]+/g, ' ');
  const text = String(body.text || '').slice(0, 6000);
  if (!KINDS.has(kind) || text.trim().length < 10) return res.status(400).json({ ok: false });
  if (body.honey) return res.status(200).json({ ok: true }); // honeypot: silently drop bots
  if ((text.match(/https?:\/\//gi) || []).length > 5) return res.status(400).json({ ok: false });
  const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'unknown';
  if (rateLimited(ip)) return res.status(429).json({ ok: false });

  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 12000);
    const r = await fetch('https://formsubmit.co/ajax/hello@obsidianhq.studio', {
      signal: ctrl.signal,
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
        'Referer': 'https://obsidianhq.studio/'
      },
      body: JSON.stringify({
        _subject: subject || 'Website submission — Obsidian Studio',
        _template: 'table',
        _captcha: 'false',
        form: kind,
        message: text
      })
    });
    clearTimeout(timer);
    const data = await r.json().catch(() => ({}));
    const ok = data && (data.success === true || data.success === 'true');
    const activation = !ok && /activation/i.test(String(data && data.message || ''));
    return res.status(ok ? 200 : 202).json({ ok: !!ok, activation: !!activation, upstream: String(data && data.message || '').slice(0, 200) });
  } catch (e) {
    return res.status(502).json({ ok: false });
  }
};
