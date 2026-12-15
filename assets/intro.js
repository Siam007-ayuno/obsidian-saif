/* Page-open intro v3 — cinematic "code becomes design".
   The hero builds like a website being made, in one short beat:
   (1) a gold hairline draws across above the headline (see the
       .intro-on .hero h1::before rule, inline in index.html),
   (2) the kicker types itself as one line of code, with a blinking
       block caret, then resolves back to the studio label,
   (3) headline words rise and resolve from mono gold "code" into
       sharp serif, blur-to-sharp, staggered,
   (4) lede, CTA buttons and proof items rise in a staggered wave,
   (5) the PawStay browser-frame visual rises and settles LAST, with
       one soft gold glow pulse, then the rotator controls fade in.
   Total ~1.4s. The intro plays on EVERY page load (no
   returning-visitor skip), so it is always visible when opened.
   Safety rules, in order:
   1. Nothing is hidden in CSS. The intro only exists when this script
      adds .intro-on — if JS fails, the page is fully visible, instantly.
   2. prefers-reduced-motion gets no animation at all (intro-done straight away).
   3. Any click/keypress during the intro skips it instantly (and
      restores the kicker text), and a 1500ms timer guarantees the
      final state even if an animation stalls.
   4. Only opacity + transform (+ one small box-shadow pulse on the
      frame, disabled on phones) are animated — no layout shift. */
(function () {
  var doc = document.documentElement;
  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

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
  }
  if (reduced) { done(); return; }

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

  // Stagger the hero's pieces in one wave: kicker first, then the
  // headline words, lede, CTA buttons, proof items, the visual last,
  // and the rotator controls to close. Delays are only applied
  // together with .intro-on, so nothing is ever stuck hidden.
  var delays = { lede: 420, cta: 540, ctaStep: 70, proof: 600, proofStep: 55, shot: 720, controls: 850 };
  document.querySelectorAll('.hero .hero-slide').forEach(function (slide) {
    var kicker = slide.querySelector('.kicker');
    if (kicker) { kicker.setAttribute('data-intro', ''); kicker.style.setProperty('--d', '0ms'); }
    var lede = slide.querySelector('.hero-lede');
    if (lede) { lede.setAttribute('data-intro', ''); lede.style.setProperty('--d', delays.lede + 'ms'); }
    // CTA buttons rise one by one instead of as a single block.
    Array.prototype.slice.call(slide.querySelectorAll('.hero-ctas a')).forEach(function (btn, i) {
      btn.setAttribute('data-intro', '');
      btn.style.setProperty('--d', (delays.cta + i * delays.ctaStep) + 'ms');
    });
    // Proof items rise one by one instead of as a single block.
    Array.prototype.slice.call(slide.querySelectorAll('.hero-proof .proof-item')).forEach(function (item, i) {
      item.setAttribute('data-intro', '');
      item.style.setProperty('--d', (delays.proof + i * delays.proofStep) + 'ms');
    });
    // The visual rises and settles LAST. Slides whose visual is a
    // browser frame get the rise + one gold glow pulse; the rank-panel
    // slide keeps a plain fade.
    var shot = slide.querySelector('.hero-shot, .hero-panel, .hero-panel-wrap');
    if (shot) {
      var frame = shot.querySelector ? shot.querySelector('.browser-frame') : null;
      if (frame) {
        shot.setAttribute('data-intro-shot', '');
        shot.style.setProperty('--d', delays.shot + 'ms');
        frame.classList.add('intro-glow');
      } else {
        shot.setAttribute('data-intro-fade', '');
        shot.style.setProperty('--d', delays.shot + 'ms');
      }
    }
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
  setTimeout(done, 1400);
  // Hard safety: the final state is guaranteed even if an animation stalls.
  setTimeout(done, 1500);
  window.addEventListener('pointerdown', done, { once: true });
  window.addEventListener('keydown', done, { once: true });
})();
