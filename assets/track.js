// ObsidianHQ visit tracker — privacy-respecting page-view beacon.
// Sends ONLY: page path, referrer host (or "direct"), device size class.
// No cookies, no fingerprint, no personal data, no raw IP stored server-side
// (server stores a salted hash only). Skips admin pages and Do-Not-Track.
(function () {
  try {
    if (navigator.doNotTrack === '1') return;
    var p = location.pathname;
    if (p.indexOf('/admin') === 0) return;
    var w = window.innerWidth || 0;
    var device = w < 640 ? 'mobile' : (w < 1024 ? 'tablet' : 'desktop');
    var ref = '';
    try {
      if (document.referrer) {
        var u = new URL(document.referrer);
        ref = (u.hostname === location.hostname) ? 'internal' : u.hostname;
      }
    } catch (e) { ref = ''; }
    var body = JSON.stringify({ path: p, referrer: ref || 'direct', device: device });
    if (navigator.sendBeacon) {
      navigator.sendBeacon('/api/visits', new Blob([body], { type: 'application/json' }));
    } else {
      fetch('/api/visits', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: body, keepalive: true }).catch(function () {});
    }
  } catch (e) { /* tracker must never break the page */ }
})();
