/* Page-open intro — themed on web development: the hero headline builds
   like code being written. The kicker types itself as a line of code,
   the headline words resolve from mono gold "code" into sharp serif
   type, a caret blinks at the end of the line, and the gold monogram
   settles in. Under ~1s total.
   Safety rules, in order:
   1. Nothing is hidden in CSS. The intro only exists when this script
      adds .intro-on — if JS fails, the page is fully visible, instantly.
   2. prefers-reduced-motion, or a returning visitor in this session,
      gets no animation at all (intro-done straight away).
   3. Any click/keypress during the intro skips it instantly (and
      restores the kicker text), and a 1200ms timer guarantees the
      final state even if an animation stalls.
   4. Only opacity + transform are animated — no layout shift. */
(function () {
  var doc = document.documentElement;
  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var seen = false;
  try { seen = !!sessionStorage.getItem('obs-intro'); } catch (e) {}

  var kicker1 = null;
  var kickerOrig = '';
  var kickerTimers = [];
  function restoreKicker() {
    kickerTimers.forEach(function (t) { clearTimeout(t); clearInterval(t); });
    kickerTimers = [];
    if (kicker1) {
      kicker1.textContent = kickerOrig;
      kicker1.classList.remove('code-kicker');
    }
  }

  function done() {
    restoreKicker();
    doc.classList.add('intro-done');
    doc.classList.remove('intro-on');
    try { sessionStorage.setItem('obs-intro', '1'); } catch (e) {}
  }
  if (reduced || seen) { done(); return; }

  function splitWords(el) {
    var nodes = Array.prototype.slice.call(el.childNodes);
    nodes.forEach(function (node) {
      if (node.nodeType === 3) {
        var frag = document.createDocumentFragment();
        node.textContent.split(/(\s+)/).forEach(function (part) {
          if (!part) return;
          if (/^\s+$/.test(part)) {
            frag.appendChild(document.createTextNode(part));
          } else {
            var s = document.createElement('span');
            s.className = 'w';
            s.textContent = part;
            frag.appendChild(s);
          }
        });
        el.replaceChild(frag, node);
      } else if (node.nodeType === 1) {
        splitWords(node);
      }
    });
    Array.prototype.slice.call(el.querySelectorAll('.w')).forEach(function (s, i) {
      s.style.setProperty('--i', i);
    });
  }

  // Stagger the hero's pieces: kicker first, then headline words, then
  // lede / CTAs / proof / visual / controls. Delays are only applied
  // together with .intro-on, so nothing is ever stuck hidden.
  var delays = { kicker: 0, lede: 250, ctas: 400, proof: 550, shot: 350, controls: 650 };
  document.querySelectorAll('.hero .hero-slide').forEach(function (slide) {
    var kicker = slide.querySelector('.kicker');
    if (kicker) { kicker.setAttribute('data-intro', ''); kicker.style.setProperty('--d', delays.kicker + 'ms'); }
    var lede = slide.querySelector('.hero-lede');
    if (lede) { lede.setAttribute('data-intro', ''); lede.style.setProperty('--d', delays.lede + 'ms'); }
    var ctas = slide.querySelector('.hero-ctas');
    if (ctas) { ctas.setAttribute('data-intro', ''); ctas.style.setProperty('--d', delays.ctas + 'ms'); }
    var proof = slide.querySelector('.hero-proof');
    if (proof) { proof.setAttribute('data-intro', ''); proof.style.setProperty('--d', delays.proof + 'ms'); }
    var shot = slide.querySelector('.hero-shot, .hero-panel, .hero-panel-wrap');
    // Fade only, no translate: .hero-shot already carries a 30px editorial
    // offset in the base CSS, and a translate animation would fight it.
    if (shot) { shot.setAttribute('data-intro-fade', ''); shot.style.setProperty('--d', delays.shot + 'ms'); }
  });
  var controls = document.querySelector('.hero-controls');
  if (controls) { controls.setAttribute('data-intro', ''); controls.style.setProperty('--d', delays.controls + 'ms'); }

  document.querySelectorAll('.hero h1, .hero .hero-title').forEach(splitWords);

  // (1) The kicker types itself as one line of code, then resolves back
  // to the studio label — the headline builds like code being written.
  kicker1 = document.querySelector('.hero .hero-slide .kicker');
  if (kicker1) {
    kickerOrig = kicker1.textContent;
    var code = '<h1> websites.that.convert() </h1>';
    kicker1.textContent = '';
    kicker1.classList.add('code-kicker');
    var ci = 0;
    kickerTimers.push(setInterval(function () {
      ci++;
      kicker1.textContent = code.slice(0, ci);
      if (ci >= code.length) { restoreKicker(); }
    }, 14));
    kickerTimers.push(setTimeout(restoreKicker, 700));
  }

  // (2) A blinking caret at the end of the headline while it resolves.
  var h1 = document.querySelector('.hero h1');
  if (h1) {
    var words = h1.querySelectorAll('.w');
    if (words.length) {
      var caret = document.createElement('span');
      caret.className = 'intro-caret';
      caret.setAttribute('aria-hidden', 'true');
      words[words.length - 1].appendChild(caret);
    }
  }

  doc.classList.add('intro-on');
  setTimeout(done, 1200);
  window.addEventListener('pointerdown', done, { once: true });
  window.addEventListener('keydown', done, { once: true });
})();
