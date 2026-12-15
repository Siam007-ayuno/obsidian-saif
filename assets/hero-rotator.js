/* Obsidian homepage hero rotator — 5 banners, auto-swap with dots/arrows.
   First banner is visible in the HTML itself, so the hero never loads blank
   (also works with JS disabled — only banner 1 shows). Auto-rotation stops
   on hover/focus, when the tab is hidden, when the user pauses it, and
   never auto-advances for prefers-reduced-motion. */
(function () {
  var rotator = document.getElementById('heroRotator');
  if (!rotator) return;
  var slides = Array.prototype.slice.call(rotator.querySelectorAll('.hero-slide'));
  var dots = Array.prototype.slice.call(document.querySelectorAll('.hero-dot'));
  var prev = document.querySelector('[data-rotator-prev]');
  var next = document.querySelector('[data-rotator-next]');
  var pauseBtn = document.querySelector('[data-rotator-pause]');
  if (slides.length < 2) return;

  var current = 0;
  var timer = null;
  var paused = false;
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var DELAY = 6500;

  function fitHeight() {
    // Stacked slides make the rotator as tall as the TALLEST slide;
    // pin it to the active slide instead, so shorter banners leave no
    // dead black space. Hidden slides still have layout (visibility),
    // so offsetHeight works even before they fade in.
    rotator.style.height = slides[current].offsetHeight + 'px';
  }
  function show(i) {
    current = (i + slides.length) % slides.length;
    slides.forEach(function (s, j) {
      var active = j === current;
      s.classList.toggle('is-active', active);
      if (active) { s.removeAttribute('aria-hidden'); }
      else { s.setAttribute('aria-hidden', 'true'); }
    });
    dots.forEach(function (d, j) {
      var active = j === current;
      d.classList.toggle('is-active', active);
      if (active) { d.setAttribute('aria-current', 'true'); }
      else { d.removeAttribute('aria-current'); }
    });
    fitHeight();
  }

  function stop() { if (timer) { clearInterval(timer); timer = null; } }
  function start() {
    stop();
    if (reduceMotion || paused || document.hidden) return;
    timer = setInterval(function () { show(current + 1); }, DELAY);
  }
  function go(i) { show(i); start(); }

  dots.forEach(function (d, j) { d.addEventListener('click', function () { go(j); }); });
  if (prev) prev.addEventListener('click', function () { go(current - 1); });
  if (next) next.addEventListener('click', function () { go(current + 1); });
  if (pauseBtn) {
    pauseBtn.addEventListener('click', function () {
      paused = !paused;
      pauseBtn.setAttribute('aria-pressed', String(paused));
      pauseBtn.setAttribute('aria-label', paused ? 'Resume banner rotation' : 'Pause banner rotation');
      pauseBtn.textContent = paused ? 'Play' : 'Pause';
      if (paused) { stop(); } else { start(); }
    });
  }
  rotator.addEventListener('mouseenter', stop);
  rotator.addEventListener('mouseleave', start);
  rotator.addEventListener('focusin', stop);
  rotator.addEventListener('focusout', start);
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) { stop(); } else { start(); }
  });
  window.addEventListener('resize', fitHeight);
  window.addEventListener('load', fitHeight);
  if (document.fonts && document.fonts.ready) { document.fonts.ready.then(fitHeight); }
  show(0);
  start();
})();
