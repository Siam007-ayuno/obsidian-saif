/* Multi-page router — one file, five pages: Home / Services / Work / About / Contact */
  (function () {
    var TITLES = {
      home: 'ObsidianHQ — A website that turns visitors into customers',
      services: 'Services & Packages — ObsidianHQ',
      work: 'Selected Work — ObsidianHQ',
      about: 'About — ObsidianHQ',
      contact: 'Contact & Free Audit — ObsidianHQ'
    };
    var LEGACY = {
      '#work': 'work', '#proof': 'work',
      '#services': 'services', '#packages': 'services',
      '#process': 'about',
      '#faq': 'contact', '#audit': 'contact', '#contact': 'contact',
      '#top': 'home', '#': 'home', '': 'home'
    };
    var current = null;
    function pageFromHash() {
      var h = window.location.hash || '';
      if (h.indexOf('#/') === 0) {
        var name = h.slice(2).split('/')[0];
        return TITLES[name] ? name : 'home';
      }
      return LEGACY[h] || 'home';
    }
    function route(forced) {
      var name = forced || pageFromHash();
      if (!document.getElementById('page-' + name)) {
        var only = document.querySelector('.page');
        if (only) name = only.id.replace('page-', '');
      }
      if (name === current) { window.scrollTo(0, 0); return; }
      current = name;
      document.querySelectorAll('.page').forEach(function (el) {
        el.classList.toggle('active', el.id === 'page-' + name);
      });
      document.querySelectorAll('[data-page]').forEach(function (a) {
        var on = a.getAttribute('data-page') === name;
        a.classList.toggle('active', on);
        if (on) a.setAttribute('aria-current', 'page');
        else a.removeAttribute('aria-current');
      });
      /* SEO title lives in <head>; do not overwrite it. */
      var menu = document.getElementById('mobileMenu');
      var btn = document.getElementById('menuBtn');
      if (menu) menu.classList.remove('open');
      if (btn) {
        btn.setAttribute('aria-expanded', 'false');
        btn.setAttribute('aria-label', 'Open menu');
      }
      var de = document.documentElement;
      var prevBehavior = de.style.scrollBehavior;
      de.style.scrollBehavior = 'auto';
      window.scrollTo(0, 0);
      de.style.scrollBehavior = prevBehavior;
    }
    document.addEventListener('click', function (e) {
      var a = e.target.closest ? e.target.closest('a[href^="#/"]') : null;
      if (!a) return;
      var href = a.getAttribute('href');
      var name = href.slice(2).split('/')[0] || 'home';
      if (!TITLES[name]) name = 'home';
      e.preventDefault();
      if (window.location.hash !== href) {
        try { history.pushState(null, '', href); }
        catch (err) { window.location.hash = href; }
      }
      route(name);
    });
    window.addEventListener('hashchange', function () { route(); });
    window.addEventListener('popstate', function () { route(); });
    route();
  })();

(function () {
    var btn = document.getElementById('menuBtn');
    var menu = document.getElementById('mobileMenu');
    if (btn && menu) {
      btn.addEventListener('click', function () {
        var open = menu.classList.toggle('open');
        btn.setAttribute('aria-expanded', open ? 'true' : 'false');
        btn.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
      });
      menu.addEventListener('click', function (e) {
        if (e.target.closest('a')) {
          menu.classList.remove('open');
          btn.setAttribute('aria-expanded', 'false');
          btn.setAttribute('aria-label', 'Open menu');
        }
      });
    }

    var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var nav = document.querySelector('.nav');

    /* Nav shadow once the page moves (instant under reduced motion) */
    function navState() {
      if (nav) nav.classList.toggle('scrolled', window.scrollY > 12);
    }
    navState();

    if (reduced) return; /* counters stay at their final values, nothing hides */
    document.documentElement.classList.add('motion');

    /* ---- Animated proof counters ---- */
    function runCount(el, duration) {
      var target = parseInt(el.getAttribute('data-count'), 10);
      if (!target) return;
      var start = null;
      function frame(now) {
        if (!start) start = now;
        var t = Math.min((now - start) / duration, 1);
        var eased = 1 - Math.pow(1 - t, 4);
        el.textContent = Math.round(target * eased).toLocaleString('en-GB');
        if (t < 1) requestAnimationFrame(frame);
      }
      requestAnimationFrame(frame);
    }
    var chipCounts = document.querySelectorAll('.proof-chip .count');
    chipCounts.forEach(function (el) { el.textContent = '0'; });
    setTimeout(function () {
      chipCounts.forEach(function (el) { runCount(el, 1600); });
    }, 750);
    var statCounts = document.querySelectorAll('.stat .count, .scale-num .count');
    statCounts.forEach(function (el) { el.textContent = '0'; });

    var hasIO = 'IntersectionObserver' in window;
    if (hasIO) {
      var statIO = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            entry.target.querySelectorAll('.count').forEach(function (el) { runCount(el, 1700); });
            statIO.unobserve(entry.target);
          }
        });
      }, { threshold: 0.3 });
      document.querySelectorAll('.stat-grid, .scale-grid').forEach(function (el) { statIO.observe(el); });
    } else {
      statCounts.forEach(function (el) { runCount(el, 1700); });
    }

    /* ---- Gentle scroll reveal, staggered within each arriving group ---- */
    if (hasIO) {
      var targets = document.querySelectorAll(
        '.sec-head,.gate-row,.service,.rank-row,.proof-note,.scale,.case,.pack,.terms,.scale-strip,.trustbar-head,' +
        '.step,.faq-side,details,.contact .sec-tag,.contact h2,.contact-sub,' +
        '.offer,.contact-actions,.contact-note,.foot-grid,.foot-note,.cta-band-in'
      );
      targets.forEach(function (el) {
        el.classList.add('reveal');
        if (el.matches('.case,.pack,.offer')) el.classList.add('reveal-card');
        if (el.matches('.service,.rank-row')) el.classList.add('reveal-x');
      });
      var revealIO = new IntersectionObserver(function (entries) {
        var arriving = entries.filter(function (e) { return e.isIntersecting; });
        arriving.forEach(function (entry, i) {
          var el = entry.target;
          var delay = Math.min(i, 5) * 80;
          el.style.setProperty('--d', delay + 'ms');
          el.classList.add('in');
          revealIO.unobserve(el);
          /* Hand transform/transition back to the card hover rules */
          setTimeout(function () {
            el.classList.remove('reveal', 'reveal-x', 'reveal-card', 'in');
            el.classList.add('shown');
            el.style.removeProperty('--d');
          }, 950 + delay);
        });
      }, { threshold: 0.12, rootMargin: '0px 0px -8% 0px' });
      targets.forEach(function (el) { revealIO.observe(el); });
    }

    /* ---- Subtle parallax: mockup lags, proof chip floats a touch more ---- */
    var hero = document.querySelector('.hero');
    var browser = document.querySelector('.motion-stage');
    var chip = document.querySelector('.proof-chip');
    var ticking = false;
    function parallax() {
      ticking = false;
      navState();
      if (!hero || !browser) return;
      var y = window.scrollY;
      if (y > hero.offsetHeight + 240) return;
      var small = window.innerWidth < 760;
      var b = Math.min(y * (small ? 0.02 : 0.03), small ? 10 : 16);
      var c = Math.min(y * (small ? 0.025 : 0.04), small ? 12 : 20);
      browser.style.transform = 'translate3d(0,' + b.toFixed(1) + 'px,0)';
      if (chip) chip.style.transform = 'translate3d(0,' + c.toFixed(1) + 'px,0)';
    }
    function onScroll() {
      if (!ticking) { ticking = true; requestAnimationFrame(parallax); }
    }
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    parallax();
  })();

/* Hero 3D motion scene — the tools assemble ObsidianHQ.
     Code editor typing, terminal running, browser + phone frames building,
     tool chips orbiting, then the wordmark lands. Gentle 14s loop. */
  (function () {
    var stage = document.getElementById('motionStage');
    if (!stage || typeof THREE === 'undefined') return;
    var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var progressBar = document.getElementById('stageProgress');
    var replayBtn = document.getElementById('stageReplay');

    var renderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    } catch (e) { return; }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    renderer.setClearColor(0x000000, 0);
    if ('outputColorSpace' in renderer && THREE.SRGBColorSpace) renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.06;
    renderer.domElement.setAttribute('aria-hidden', 'true');
    stage.appendChild(renderer.domElement);

    var scene = new THREE.Scene();
    var camera = new THREE.PerspectiveCamera(40, 1.3, 0.1, 60);
    camera.position.set(0, 0.25, 10);
    camera.lookAt(0, 0, 0);

    scene.add(new THREE.AmbientLight(0xfff0d8, 0.85));
    var key = new THREE.DirectionalLight(0xffe9c4, 1.6);
    key.position.set(4, 6, 7);
    scene.add(key);
    var rim = new THREE.PointLight(0xc49a45, 18, 30);
    rim.position.set(-5, 2.5, 4);
    scene.add(rim);
    var fill = new THREE.PointLight(0xf7f2e9, 7, 26);
    fill.position.set(5, -3, 5);
    scene.add(fill);

    var world = new THREE.Group();
    scene.add(world);

    /* ---------- canvas-texture helpers ---------- */
    function rr(ctx, x, y, w, h, r) {
      ctx.beginPath();
      ctx.moveTo(x + r, y);
      ctx.arcTo(x + w, y, x + w, y + h, r);
      ctx.arcTo(x + w, y + h, x, y + h, r);
      ctx.arcTo(x, y + h, x, y, r);
      ctx.arcTo(x, y, x + w, y, r);
      ctx.closePath();
    }
    function makeTex(w, h) {
      var canvas = document.createElement('canvas');
      canvas.width = w; canvas.height = h;
      var tex = new THREE.CanvasTexture(canvas);
      if (THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 4;
      return { canvas: canvas, ctx: canvas.getContext('2d'), tex: tex };
    }
    function dots(ctx, x, y) {
      var cols = ['#c49a45', '#6f6450', '#4a3f2a'];
      for (var i = 0; i < 3; i++) {
        ctx.fillStyle = cols[i];
        ctx.beginPath(); ctx.arc(x + i * 26, y, 7, 0, Math.PI * 2); ctx.fill();
      }
    }
    var MONO = '"IBM Plex Mono",ui-monospace,monospace';
    var SERIF = '"Newsreader",Georgia,serif';

    /* ---------- code editor ---------- */
    var editor = makeTex(680, 454);
    var CODE = [
      [['const ', '#c49a45'], ['studio', '#efe7d3'], [' = ', '#978a72'], ['"ObsidianHQ"', '#e8d9ae'], [';', '#978a72']],
      [['function ', '#c49a45'], ['build', '#d9b96a'], ['(idea) {', '#efe7d3']],
      [['  design', '#d9b96a'], ['(idea);', '#efe7d3']],
      [['  develop', '#d9b96a'], ['();', '#efe7d3']],
      [['  launch', '#d9b96a'], ['();', '#efe7d3']],
      [['}', '#efe7d3']],
      [['build', '#d9b96a'], ['(', '#efe7d3'], ['"your website"', '#e8d9ae'], [');', '#efe7d3']],
      [['// visitors become customers', '#978a72']]
    ];
    var CODE_TOTAL = CODE.reduce(function (n, line) {
      return n + line.reduce(function (m, tok) { return m + tok[0].length; }, 0) + 1;
    }, 0);
    function drawEditor(chars, caretOn) {
      var ctx = editor.ctx, W = 680, H = 454;
      ctx.clearRect(0, 0, W, H);
      ctx.fillStyle = '#211a12'; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#221b12'; ctx.fillRect(0, 0, W, 46);
      dots(ctx, 26, 23);
      ctx.fillStyle = '#2c2417'; rr(ctx, 112, 9, 132, 30, 7); ctx.fill();
      ctx.fillStyle = '#e8d9ae'; ctx.font = '500 17px ' + MONO;
      ctx.fillText('index.html', 128, 30);
      ctx.fillStyle = '#c49a45'; ctx.fillRect(112, 37, 132, 2);
      ctx.fillStyle = '#1f190f'; ctx.fillRect(0, 46, 88, H - 46);
      var side = [52, 38, 60, 44, 56, 34, 48];
      for (var s = 0; s < side.length; s++) {
        ctx.fillStyle = s === 1 ? 'rgba(196,154,69,.75)' : 'rgba(201,189,161,.28)';
        rr(ctx, 16, 76 + s * 34, side[s], 9, 4); ctx.fill();
      }
      ctx.font = '20px ' + MONO;
      var left = chars, caretX = 118, caretY = 92;
      for (var i = 0; i < CODE.length; i++) {
        var y = 96 + i * 42;
        ctx.fillStyle = 'rgba(151,138,114,.55)';
        ctx.fillText(String(i + 1), 100, y);
        var x = 132;
        for (var j = 0; j < CODE[i].length && left > 0; j++) {
          var text = CODE[i][j][0];
          var show = text.slice(0, left);
          ctx.fillStyle = CODE[i][j][1];
          ctx.fillText(show, x, y);
          x += ctx.measureText(show).width;
          left -= show.length;
          caretX = x; caretY = y;
        }
        if (left > 0) left -= 1;
        if (left <= 0 && chars < CODE_TOTAL) break;
        caretX = x; caretY = y;
      }
      if (caretOn) {
        ctx.fillStyle = '#c49a45';
        ctx.fillRect(caretX + 4, caretY - 19, 10, 24);
      }
      ctx.fillStyle = 'rgba(196,154,69,.16)'; ctx.fillRect(0, H - 30, W, 30);
      ctx.fillStyle = '#c9bda1'; ctx.font = '500 14px ' + MONO;
      ctx.fillText('ObsidianHQ — build', 16, H - 10);
      ctx.fillStyle = '#c49a45';
      ctx.fillText(chars >= CODE_TOTAL ? 'saved' : 'typing…', W - 92, H - 10);
      editor.tex.needsUpdate = true;
    }

    /* ---------- terminal ---------- */
    var terminal = makeTex(640, 372);
    var TERM = [
      ['$ ', '#c49a45', 'npm run build', '#f2ead9'],
      ['  ✓ ', '#c49a45', 'compiled — no errors', '#c9bda1'],
      ['$ ', '#c49a45', 'npm run deploy', '#f2ead9'],
      ['  ✓ ', '#c49a45', 'live at obsidianhq.studio', '#c9bda1']
    ];
    function drawTerminal(lines, caretOn) {
      var ctx = terminal.ctx, W = 640, H = 372;
      ctx.clearRect(0, 0, W, H);
      ctx.fillStyle = '#100d08'; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#1c1710'; ctx.fillRect(0, 0, W, 44);
      dots(ctx, 26, 22);
      ctx.fillStyle = '#978a72'; ctx.font = '500 16px ' + MONO;
      ctx.fillText('terminal — zsh', 112, 28);
      ctx.font = '21px ' + MONO;
      for (var i = 0; i < Math.min(lines, TERM.length); i++) {
        var y = 102 + i * 52;
        ctx.fillStyle = TERM[i][1]; ctx.fillText(TERM[i][0], 30, y);
        var w = ctx.measureText(TERM[i][0]).width;
        ctx.fillStyle = TERM[i][3]; ctx.fillText(TERM[i][2], 30 + w, y);
      }
      if (caretOn && lines >= TERM.length) {
        ctx.fillStyle = '#c49a45'; ctx.fillText('$', 30, 102 + TERM.length * 52);
        ctx.fillRect(58, 102 + TERM.length * 52 - 19, 11, 24);
      }
      terminal.tex.needsUpdate = true;
    }

    /* ---------- browser frame ---------- */
    var browserTex = makeTex(700, 484);
    function seg(p, a, b) { return Math.max(0, Math.min(1, (p - a) / (b - a))); }
    function drawBrowser(p) {
      var ctx = browserTex.ctx, W = 700, H = 484;
      ctx.clearRect(0, 0, W, H);
      ctx.fillStyle = '#fbf8f1'; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#efe6d2'; ctx.fillRect(0, 0, W, 48);
      dots(ctx, 26, 24);
      ctx.fillStyle = '#fffdf8'; rr(ctx, 118, 11, 300, 27, 13); ctx.fill();
      ctx.strokeStyle = '#e8dfcc'; ctx.stroke();
      ctx.fillStyle = '#1faa55'; ctx.beginPath(); ctx.arc(140, 24, 5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#6f6450'; ctx.font = '500 16px ' + MONO;
      ctx.fillText('obsidianhq.studio', 156, 30);
      ctx.globalAlpha = 0.16; ctx.fillStyle = '#978a72';
      rr(ctx, 36, 142, 330, 30, 8); ctx.fill();
      rr(ctx, 36, 198, 270, 30, 8); ctx.fill();
      rr(ctx, 36, 262, 330, 11, 5); ctx.fill();
      rr(ctx, 36, 286, 282, 11, 5); ctx.fill();
      ctx.strokeStyle = '#978a72'; ctx.lineWidth = 2;
      rr(ctx, 452, 140, 212, 258, 16); ctx.stroke();
      rr(ctx, 36, 348, 196, 50, 25); ctx.stroke();
      var a;
      a = seg(p, 0.02, 0.2); ctx.globalAlpha = a;
      ctx.fillStyle = '#17130c'; ctx.font = '600 27px ' + SERIF;
      ctx.fillText('Obsidian', 36, 98);
      var ow = ctx.measureText('Obsidian').width;
      ctx.fillStyle = '#a87c2a'; ctx.font = 'italic 600 27px ' + SERIF;
      ctx.fillText('HQ', 36 + ow, 98);
      ctx.fillStyle = 'rgba(111,100,80,.5)';
      [452, 522, 592].forEach(function (x) { rr(ctx, x, 84, 52, 10, 5); ctx.fill(); });
      ctx.fillStyle = '#17130c'; rr(ctx, 604, 72, 62, 30, 15); ctx.fill();
      a = seg(p, 0.18, 0.42); ctx.globalAlpha = a;
      ctx.fillStyle = '#17130c'; ctx.font = '500 47px ' + SERIF;
      ctx.fillText('Websites that turn', 36, 178);
      ctx.fillText('visitors into ', 36, 232);
      var vw = ctx.measureText('visitors into ').width;
      ctx.fillStyle = '#a87c2a'; ctx.font = 'italic 500 47px ' + SERIF;
      ctx.fillText('customers.', 36 + vw, 232);
      a = seg(p, 0.4, 0.58); ctx.globalAlpha = a * 0.55;
      ctx.fillStyle = '#6f6450';
      rr(ctx, 36, 262, 330, 11, 5); ctx.fill();
      rr(ctx, 36, 286, 282, 11, 5); ctx.fill();
      rr(ctx, 36, 310, 306, 11, 5); ctx.fill();
      a = seg(p, 0.55, 0.72); ctx.globalAlpha = a;
      ctx.save();
      ctx.translate(36, 348); ctx.scale(0.7 + 0.3 * a, 0.7 + 0.3 * a);
      ctx.fillStyle = '#a87c2a'; rr(ctx, 0, 0, 196, 50, 25); ctx.fill();
      ctx.fillStyle = '#fffdf8'; ctx.font = '600 19px Archivo,sans-serif';
      ctx.fillText('Free audit', 46, 32);
      ctx.restore();
      ctx.strokeStyle = '#ddd2bc'; ctx.lineWidth = 2;
      rr(ctx, 250, 348, 150, 50, 25); ctx.stroke();
      a = seg(p, 0.68, 0.9); ctx.globalAlpha = a;
      var grad = ctx.createLinearGradient(452, 140, 664, 398);
      grad.addColorStop(0, '#2a2419'); grad.addColorStop(0.6, '#4a3a1c'); grad.addColorStop(1, '#c49a45');
      ctx.fillStyle = grad; rr(ctx, 452, 140, 212, 258, 16); ctx.fill();
      ctx.fillStyle = 'rgba(247,242,233,.92)'; ctx.font = 'italic 600 64px ' + SERIF;
      ctx.fillText('HQ', 512, 288);
      ctx.fillStyle = 'rgba(247,242,233,.55)';
      rr(ctx, 486, 316, 144, 9, 4); ctx.fill();
      rr(ctx, 506, 338, 104, 9, 4); ctx.fill();
      a = seg(p, 0.86, 1); ctx.globalAlpha = a * 0.5;
      ctx.fillStyle = '#978a72';
      rr(ctx, 36, 438, 628, 8, 4); ctx.fill();
      ctx.globalAlpha = 1;
      browserTex.tex.needsUpdate = true;
    }

    /* ---------- phone frame ---------- */
    var phoneTex = makeTex(320, 580);
    function drawPhone(p) {
      var ctx = phoneTex.ctx, W = 320, H = 580;
      ctx.clearRect(0, 0, W, H);
      ctx.fillStyle = '#fbf8f1'; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#17130c'; rr(ctx, 118, 14, 84, 22, 11); ctx.fill();
      ctx.globalAlpha = 0.16; ctx.fillStyle = '#978a72';
      rr(ctx, 28, 132, 210, 26, 7); ctx.fill();
      rr(ctx, 28, 178, 170, 26, 7); ctx.fill();
      rr(ctx, 28, 242, 240, 10, 5); ctx.fill();
      rr(ctx, 28, 264, 196, 10, 5); ctx.fill();
      ctx.strokeStyle = '#978a72'; ctx.lineWidth = 2;
      rr(ctx, 28, 300, 264, 54, 27); ctx.stroke();
      var a = seg(p, 0.05, 0.25); ctx.globalAlpha = a;
      ctx.fillStyle = '#17130c'; ctx.font = '600 30px ' + SERIF;
      ctx.fillText('Obsidian', 28, 92);
      var ow = ctx.measureText('Obsidian').width;
      ctx.fillStyle = '#a87c2a'; ctx.font = 'italic 600 30px ' + SERIF;
      ctx.fillText('HQ', 28 + ow, 92);
      a = seg(p, 0.25, 0.48); ctx.globalAlpha = a;
      ctx.fillStyle = '#17130c'; ctx.font = '500 40px ' + SERIF;
      ctx.fillText('Built for', 28, 168);
      ctx.fillText('your ', 28, 214);
      var bw = ctx.measureText('your ').width;
      ctx.fillStyle = '#a87c2a'; ctx.font = 'italic 500 40px ' + SERIF;
      ctx.fillText('phone.', 28 + bw, 214);
      a = seg(p, 0.45, 0.62); ctx.globalAlpha = a * 0.55;
      ctx.fillStyle = '#6f6450';
      rr(ctx, 28, 242, 240, 10, 5); ctx.fill();
      rr(ctx, 28, 264, 196, 10, 5); ctx.fill();
      a = seg(p, 0.6, 0.78); ctx.globalAlpha = a;
      ctx.fillStyle = '#a87c2a'; rr(ctx, 28, 300, 264, 54, 27); ctx.fill();
      ctx.fillStyle = '#fffdf8'; ctx.font = '600 20px Archivo,sans-serif';
      ctx.fillText('Get a free audit', 66, 334);
      for (var i = 0; i < 2; i++) {
        a = seg(p, 0.74 + i * 0.1, 0.9 + i * 0.08); ctx.globalAlpha = a;
        var y = 386 + i * 84;
        ctx.fillStyle = '#fffdf8'; rr(ctx, 28, y, 264, 68, 14); ctx.fill();
        ctx.strokeStyle = '#e8dfcc'; ctx.lineWidth = 2; ctx.stroke();
        ctx.fillStyle = i ? '#2a2419' : '#c49a45'; rr(ctx, 44, y + 16, 52, 36, 8); ctx.fill();
        ctx.fillStyle = 'rgba(111,100,80,.55)';
        rr(ctx, 112, y + 20, 130, 9, 4); ctx.fill();
        rr(ctx, 112, y + 38, 96, 9, 4); ctx.fill();
      }
      ctx.globalAlpha = 1;
      phoneTex.tex.needsUpdate = true;
    }

    /* ---------- tool chips ---------- */
    function chipTex(label, gold) {
      var t = makeTex(280, 124), ctx = t.ctx;
      ctx.clearRect(0, 0, 280, 124);
      ctx.fillStyle = 'rgba(34,27,18,.96)'; rr(ctx, 4, 4, 272, 116, 58); ctx.fill();
      ctx.strokeStyle = 'rgba(196,154,69,.65)'; ctx.lineWidth = 3; ctx.stroke();
      ctx.fillStyle = gold ? '#c49a45' : '#f2ead9';
      ctx.font = '600 52px ' + MONO;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(label, 140, 66);
      t.tex.needsUpdate = true;
      return t.tex;
    }

    /* ---------- wordmark + glow ---------- */
    var mark = makeTex(1280, 340);
    function drawMark() {
      var ctx = mark.ctx;
      ctx.clearRect(0, 0, 1280, 340);
      ctx.textBaseline = 'alphabetic';
      ctx.font = '600 168px ' + SERIF;
      var w1 = ctx.measureText('Obsidian').width;
      ctx.font = 'italic 600 168px ' + SERIF;
      var w2 = ctx.measureText('HQ').width;
      var x = (1280 - w1 - w2) / 2;
      ctx.font = '600 168px ' + SERIF;
      ctx.fillStyle = '#f7f1e2'; ctx.fillText('Obsidian', x, 186);
      ctx.font = 'italic 600 168px ' + SERIF;
      ctx.fillStyle = '#c49a45'; ctx.fillText('HQ', x + w1, 186);
      var grad = ctx.createLinearGradient(x, 0, x + w1 + w2, 0);
      grad.addColorStop(0, 'rgba(196,154,69,0)');
      grad.addColorStop(0.5, 'rgba(196,154,69,.95)');
      grad.addColorStop(1, 'rgba(196,154,69,0)');
      ctx.fillStyle = grad;
      ctx.fillRect(x + 8, 222, w1 + w2 - 16, 3);
      ctx.fillStyle = '#c9bda1'; ctx.font = '500 27px ' + MONO;
      ctx.textAlign = 'center';
      ctx.fillText('W E B   D E S I G N   &   S O F T W A R E', 640, 286);
      ctx.textAlign = 'left';
      mark.tex.needsUpdate = true;
    }
    drawMark();

    var glow = makeTex(512, 256);
    (function () {
      var ctx = glow.ctx;
      var g = ctx.createRadialGradient(256, 128, 8, 256, 128, 250);
      g.addColorStop(0, 'rgba(196,154,69,.5)');
      g.addColorStop(0.55, 'rgba(168,124,42,.18)');
      g.addColorStop(1, 'rgba(168,124,42,0)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, 512, 256);
      glow.tex.needsUpdate = true;
    })();

    /* ---------- scene objects ---------- */
    var movers = [];
    function panel(w, h, tex, bodyColor, pos, rot, delay, phase) {
      var group = new THREE.Group();
      var bodyMat = new THREE.MeshStandardMaterial({
        color: bodyColor, roughness: 0.5, metalness: 0.22, transparent: true
      });
      var body = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.14), bodyMat);
      group.add(body);
      var faceMat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, toneMapped: false });
      var face = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.05, h - 0.05), faceMat);
      face.position.z = 0.076;
      group.add(face);
      var edgeMat = new THREE.LineBasicMaterial({ color: 0xc49a45, transparent: true, opacity: 0.4 });
      var edges = new THREE.LineSegments(
        new THREE.EdgesGeometry(new THREE.BoxGeometry(w, h, 0.14)), edgeMat);
      group.add(edges);
      world.add(group);
      var m = {
        obj: group, mats: [bodyMat, faceMat, edgeMat], edgeMat: edgeMat,
        home: new THREE.Vector3(pos[0], pos[1], pos[2]),
        away: new THREE.Vector3(pos[0] * 1.45, pos[1] * 1.5 + (pos[1] > 0 ? 0.8 : -0.8), pos[2] - 3.6),
        rot: rot, delay: delay, phase: phase, spin: (pos[0] < 0 ? 1 : -1)
      };
      movers.push(m);
      return m;
    }
    function chip(label, gold, w, pos, delay, phase) {
      var mat = new THREE.MeshBasicMaterial({
        map: chipTex(label, gold), transparent: true, toneMapped: false, side: THREE.DoubleSide
      });
      var mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, w * 124 / 280), mat);
      world.add(mesh);
      var m = {
        obj: mesh, mats: [mat], edgeMat: null,
        home: new THREE.Vector3(pos[0], pos[1], pos[2]),
        away: new THREE.Vector3(pos[0] * 1.6, pos[1] * 1.55 + (pos[1] > 0 ? 1 : -1), pos[2] - 3),
        rot: [0, pos[0] < 0 ? 0.22 : -0.22, 0], delay: delay, phase: phase,
        spin: (pos[0] < 0 ? 1 : -1)
      };
      movers.push(m);
      return m;
    }

    var editorM = panel(3.15, 2.1, editor.tex, 0x241c11, [-3.0, 1.62, -0.55], [-0.04, 0.3, 0.02], 0, 0);
    var browserM = panel(3.25, 2.25, browserTex.tex, 0x2a2419, [3.0, 1.55, -0.55], [-0.03, -0.3, -0.02], 0.18, 1.7);
    var terminalM = panel(2.85, 1.66, terminal.tex, 0x1c1710, [-2.95, -1.78, 0.1], [0.05, 0.26, -0.015], 0.38, 3.1);
    var phoneM = panel(1.12, 2.03, phoneTex.tex, 0x2a2419, [3.35, -1.62, 0.25], [0.04, -0.24, 0.03], 0.56, 4.4);
    chip('HTML', false, 1.12, [-1.18, 2.9, 0.45], 0.78, 0.6);
    chip('CSS', true, 1.0, [1.3, 2.9, 0.45], 0.9, 2.2);
    chip('</>', true, 0.92, [-3.82, -0.18, 0.55], 1.02, 3.8);
    chip('SEO', false, 1.0, [3.8, -0.28, 0.55], 1.14, 5.1);
    chip('JS', true, 0.88, [-1.6, -2.9, 0.45], 1.26, 1.2);
    chip('{ }', false, 0.92, [1.7, -2.9, 0.45], 1.38, 4.7);

    /* gold threads from the four frames to the centre */
    var threads = [editorM, browserM, terminalM, phoneM].map(function (m) {
      var geo = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(), new THREE.Vector3(0, 0.05, 0.35)
      ]);
      var mat = new THREE.LineBasicMaterial({ color: 0xc49a45, transparent: true, opacity: 0 });
      var line = new THREE.Line(geo, mat);
      world.add(line);
      return { line: line, mat: mat, from: m };
    });

    /* wordmark, glow, obsidian shard + orbit ring */
    var glowMat = new THREE.MeshBasicMaterial({
      map: glow.tex, transparent: true, opacity: 0, depthWrite: false, toneMapped: false
    });
    var glowMesh = new THREE.Mesh(new THREE.PlaneGeometry(7.6, 3.8), glowMat);
    glowMesh.position.set(0, -0.1, 0.35);
    world.add(glowMesh);

    var markMat = new THREE.MeshBasicMaterial({
      map: mark.tex, transparent: true, opacity: 0, depthWrite: false, toneMapped: false
    });
    var markMesh = new THREE.Mesh(new THREE.PlaneGeometry(5.3, 5.3 * 340 / 1280), markMat);
    markMesh.position.set(0, -0.28, 0.95);
    world.add(markMesh);

    var shardMat = new THREE.MeshStandardMaterial({
      color: 0x17130c, roughness: 0.28, metalness: 0.55, transparent: true, opacity: 0,
      flatShading: true
    });
    var shard = new THREE.Mesh(new THREE.OctahedronGeometry(0.4, 0), shardMat);
    shard.scale.set(0.78, 1.55, 0.78);
    shard.position.set(0, 1.42, 0.8);
    world.add(shard);
    var shardEdgeMat = new THREE.LineBasicMaterial({ color: 0xc49a45, transparent: true, opacity: 0 });
    var shardEdges = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.OctahedronGeometry(0.405, 0)), shardEdgeMat);
    shardEdges.scale.copy(shard.scale);
    shardEdges.position.copy(shard.position);
    world.add(shardEdges);

    var ringMat = new THREE.MeshBasicMaterial({ color: 0xc49a45, transparent: true, opacity: 0 });
    var ring = new THREE.Mesh(new THREE.TorusGeometry(0.72, 0.014, 10, 72), ringMat);
    ring.position.copy(shard.position);
    ring.rotation.x = 1.18;
    world.add(ring);

    /* gold dust */
    var dustGeo = new THREE.BufferGeometry();
    var dustCount = 150, dustPos = new Float32Array(dustCount * 3);
    for (var d = 0; d < dustCount; d++) {
      dustPos[d * 3] = (Math.random() - 0.5) * 10.4;
      dustPos[d * 3 + 1] = (Math.random() - 0.5) * 6.8;
      dustPos[d * 3 + 2] = -2.2 + Math.random() * 3;
    }
    dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
    var sprite = makeTex(64, 64);
    (function () {
      var ctx = sprite.ctx;
      var g = ctx.createRadialGradient(32, 32, 1, 32, 32, 30);
      g.addColorStop(0, 'rgba(232,217,174,1)');
      g.addColorStop(0.4, 'rgba(196,154,69,.55)');
      g.addColorStop(1, 'rgba(196,154,69,0)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, 64, 64);
      sprite.tex.needsUpdate = true;
    })();
    var dustMat = new THREE.PointsMaterial({
      size: 0.075, map: sprite.tex, transparent: true, opacity: 0.55,
      depthWrite: false, color: 0xe8d9ae
    });
    var dust = new THREE.Points(dustGeo, dustMat);
    world.add(dust);

    /* ---------- timeline ---------- */
    var CYCLE = 14;
    function clamp01(v) { return Math.max(0, Math.min(1, v)); }
    function smooth(v) { v = clamp01(v); return v * v * (3 - 2 * v); }
    function easeOut(v) { v = clamp01(v); return 1 - Math.pow(1 - v, 3); }

    var lastChars = -1, lastCaret = null, lastTerm = -1, lastTermCaret = null;
    var lastBrowserStep = -1, lastPhoneStep = -1;

    function renderAt(t, wall) {
      var exit = smooth((t - 12.15) / 1.55);
      var keep = 1 - exit;

      movers.forEach(function (m) {
        var p = easeOut((t - m.delay) / 2.1) * keep;
        var bob = Math.sin(wall * 0.85 + m.phase) * 0.075 * p;
        m.obj.position.lerpVectors(m.away, m.home, p);
        m.obj.position.y += bob;
        var sway = Math.sin(wall * 0.5 + m.phase) * 0.035 * p;
        m.obj.rotation.set(
          m.rot[0] + (1 - p) * 0.55 + sway * 0.5,
          m.rot[1] + (1 - p) * 1.05 * m.spin + sway,
          m.rot[2] + (1 - p) * 0.3 * m.spin
        );
        var s = 0.62 + 0.38 * p;
        m.obj.scale.set(s, s, s);
        m.mats.forEach(function (mat) {
          mat.opacity = (mat === m.edgeMat) ? 0.4 * p : p;
        });
        m.obj.visible = p > 0.004;
      });

      /* typing + terminal + frames assembling */
      var typeP = clamp01((t - 0.8) / 4.4);
      var chars = Math.floor(CODE_TOTAL * typeP);
      var caret = (Math.floor(wall * 1.9) % 2) === 0;
      if (chars !== lastChars || caret !== lastCaret) {
        drawEditor(chars, caret);
        lastChars = chars; lastCaret = caret;
      }
      var termLines = t < 1.7 ? 0 : t < 2.7 ? 1 : t < 3.7 ? 2 : t < 4.7 ? 3 : 4;
      if (termLines !== lastTerm || caret !== lastTermCaret) {
        drawTerminal(termLines, caret);
        lastTerm = termLines; lastTermCaret = caret;
      }
      var bStep = Math.floor(clamp01((t - 0.95) / 3.4) * 48);
      if (bStep !== lastBrowserStep) { drawBrowser(bStep / 48); lastBrowserStep = bStep; }
      var pStep = Math.floor(clamp01((t - 1.55) / 3.3) * 48);
      if (pStep !== lastPhoneStep) { drawPhone(pStep / 48); lastPhoneStep = pStep; }

      /* the wordmark lands */
      var wp = smooth((t - 5.0) / 1.5) * keep;
      var settle = 0.8 + 0.2 * easeOut((t - 5.0) / 1.5);
      markMat.opacity = wp;
      markMesh.scale.set(settle, settle, 1);
      markMesh.position.y = -0.28 + Math.sin(wall * 0.7) * 0.035 * wp;
      markMesh.visible = wp > 0.004;
      glowMat.opacity = wp * (0.75 + Math.sin(wall * 1.1) * 0.12);
      glowMesh.visible = wp > 0.004;

      shardMat.opacity = wp;
      shardEdgeMat.opacity = wp * 0.9;
      ringMat.opacity = wp * 0.75;
      var shardY = 1.42 + Math.sin(wall * 0.9 + 1) * 0.07 * wp;
      shard.position.y = shardY;
      shardEdges.position.y = shardY;
      ring.position.y = shardY;
      shard.rotation.y = wall * 0.45;
      shardEdges.rotation.y = wall * 0.45;
      ring.rotation.z = wall * 0.3;
      var shardS = 0.6 + 0.4 * wp;
      shard.scale.set(0.78 * shardS, 1.55 * shardS, 0.78 * shardS);
      shardEdges.scale.copy(shard.scale);
      shard.visible = shardEdges.visible = ring.visible = wp > 0.004;

      threads.forEach(function (th) {
        var pos = th.line.geometry.attributes.position;
        pos.setXYZ(0, th.from.obj.position.x * 0.82, th.from.obj.position.y * 0.82, th.from.obj.position.z + 0.15);
        pos.needsUpdate = true;
        th.mat.opacity = wp * 0.34;
        th.line.visible = wp > 0.01;
      });

      dust.rotation.y = wall * 0.016;
      dust.position.y = Math.sin(wall * 0.24) * 0.12;
      dustMat.opacity = 0.3 + 0.3 * keep;

      if (progressBar) progressBar.style.transform = 'scaleX(' + (t / CYCLE).toFixed(4) + ')';
      renderer.render(scene, camera);
    }

    /* ---------- sizing ---------- */
    function resize() {
      var w = stage.clientWidth, h = stage.clientHeight;
      if (!w || !h) return;
      renderer.setSize(w, h);
      var aspect = w / h;
      camera.aspect = aspect;
      var halfW = 4.58;
      var dist = (halfW / aspect) / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
      camera.position.z = Math.max(8.6, Math.min(13.6, dist));
      camera.updateProjectionMatrix();
      if (reduced) renderAt(10.9, 3.2);
    }
    if ('ResizeObserver' in window) new ResizeObserver(resize).observe(stage);
    window.addEventListener('resize', resize);

    /* redraw text textures once the real fonts arrive */
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(function () {
        drawMark();
        lastChars = -1; lastTerm = -1; lastBrowserStep = -1; lastPhoneStep = -1;
        if (reduced) renderAt(10.9, 3.2);
      });
    }

    drawEditor(0, true); drawTerminal(0, true); drawBrowser(0); drawPhone(0);
    resize();
    renderAt(reduced ? 10.9 : 0, 0);
    stage.classList.add('live');

    if (reduced) return;

    /* ---------- loop: pauses off-screen, pointer parallax ---------- */
    var elapsed = 0, lastNow = null, running = false, rafId = null;
    var pointerX = 0, pointerY = 0, tiltX = 0, tiltY = 0;
    stage.addEventListener('pointermove', function (e) {
      var r = stage.getBoundingClientRect();
      pointerX = ((e.clientX - r.left) / r.width - 0.5) * 2;
      pointerY = ((e.clientY - r.top) / r.height - 0.5) * 2;
    });
    stage.addEventListener('pointerleave', function () { pointerX = 0; pointerY = 0; });
    if (replayBtn) replayBtn.addEventListener('click', function () {
      elapsed = 0; lastChars = -1; lastTerm = -1; lastBrowserStep = -1; lastPhoneStep = -1;
    });

    function frame(now) {
      if (!running) return;
      rafId = requestAnimationFrame(frame);
      if (lastNow === null) lastNow = now;
      var dt = Math.min((now - lastNow) / 1000, 0.25);
      lastNow = now;
      elapsed += dt;
      var t = elapsed % CYCLE;
      if (t < dt) { lastChars = -1; lastTerm = -1; lastBrowserStep = -1; lastPhoneStep = -1; }
      tiltX += (pointerX - tiltX) * 0.045;
      tiltY += (pointerY - tiltY) * 0.045;
      world.rotation.y = Math.sin(elapsed * 0.22) * 0.045 + tiltX * 0.11;
      world.rotation.x = -tiltY * 0.06;
      renderAt(t, elapsed);
    }
    function start() {
      if (running) return;
      running = true; lastNow = null;
      rafId = requestAnimationFrame(frame);
    }
    function stop() {
      running = false;
      if (rafId) cancelAnimationFrame(rafId);
      rafId = null;
    }
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting && !document.hidden) start(); else stop();
        });
      }, { threshold: 0.04 }).observe(stage);
    } else {
      start();
    }
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) stop(); else start();
    });
  })();

/* Footer 3D motion type — extruded letters that assemble on scroll,
     tilt with the mouse (gentle idle sway on touch), gold light sweep in CSS.
     Depth is real layered geometry: stacked letter copies stepped back in Z,
     so tilting shows true parallax through the extrusion. */
  (function () {
    var giant = document.getElementById('footGiant');
    if (!giant) return;
    var word = giant.querySelector('.fg-word');
    var letters = Array.prototype.slice.call(giant.querySelectorAll('.fg-letter'));
    var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var small = window.matchMedia('(max-width: 760px)').matches;
    var depth = small ? 6 : 10;

    function lerpColor(a, b, t) {
      return 'rgb(' +
        Math.round(a[0] + (b[0] - a[0]) * t) + ',' +
        Math.round(a[1] + (b[1] - a[1]) * t) + ',' +
        Math.round(a[2] + (b[2] - a[2]) * t) + ')';
    }
    var ivoryNear = [203, 178, 126], ivoryFar = [46, 35, 18];
    var goldNear = [150, 112, 44], goldFar = [42, 29, 10];

    letters.forEach(function (letter, idx) {
      var face = letter.querySelector('.fg-face');
      var ch = face.textContent;
      var gold = letter.classList.contains('fg-gold');
      for (var d = depth; d >= 1; d--) {
        var layer = document.createElement('span');
        layer.className = 'fg-layer';
        layer.textContent = ch;
        layer.style.setProperty('--d', d);
        layer.style.color = lerpColor(
          gold ? goldNear : ivoryNear,
          gold ? goldFar : ivoryFar,
          depth === 1 ? 0 : (d - 1) / (depth - 1)
        );
        letter.insertBefore(layer, face);
      }
      /* Scatter pose each letter assembles from */
      var dir = idx % 2 ? 1 : -1;
      letter.style.setProperty('--fx', ((idx - 4.5) * 0.14).toFixed(2) + 'em');
      letter.style.setProperty('--fy', (dir * 0.34).toFixed(2) + 'em');
      letter.style.setProperty('--fr', (dir * 58) + 'deg');
    });

    if (reduced) return; /* static extruded wordmark, no motion */
    giant.classList.add('fg-armed');

    /* ---------- tilt: mouse parallax, scroll lean, idle sway ---------- */
    var visible = false, rafId = null;
    var mouseX = 0, mouseY = 0, hasMouse = false;
    var rx = 0, ry = 0, start = performance.now();

    function frame(now) {
      if (!visible) { rafId = null; return; }
      rafId = requestAnimationFrame(frame);
      var t = (now - start) / 1000;
      var rect = giant.getBoundingClientRect();
      var vh = window.innerHeight || 1;
      var prog = Math.max(-1, Math.min(1, ((rect.top + rect.height / 2) - vh / 2) / (vh / 2)));
      var targetRy, targetRx;
      if (hasMouse) {
        targetRy = mouseX * 7;
        targetRx = -mouseY * 4.5 - prog * 2.5;
      } else {
        targetRy = Math.sin(t * 0.45) * 2.4;
        targetRx = Math.cos(t * 0.38) * 1.3 - prog * 3;
      }
      ry += (targetRy - ry) * 0.055;
      rx += (targetRx - rx) * 0.055;
      word.style.setProperty('--ry', ry.toFixed(3) + 'deg');
      word.style.setProperty('--rx', rx.toFixed(3) + 'deg');
    }
    function kick() {
      if (visible && !rafId) rafId = requestAnimationFrame(frame);
    }

    var footer = giant.closest ? giant.closest('footer') : null;
    if (footer) {
      footer.addEventListener('pointermove', function (e) {
        if (e.pointerType !== 'mouse') return;
        var r = giant.getBoundingClientRect();
        mouseX = Math.max(-1, Math.min(1, ((e.clientX - r.left) / r.width - 0.5) * 2));
        mouseY = Math.max(-1, Math.min(1, ((e.clientY - r.top) / r.height - 0.5) * 2));
        hasMouse = true;
        kick();
      });
      footer.addEventListener('pointerleave', function () { hasMouse = false; });
    }

    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          visible = entry.isIntersecting;
          if (entry.intersectionRatio >= 0.3) giant.classList.add('in');
          else if (entry.intersectionRatio === 0) giant.classList.remove('in');
          kick();
        });
      }, { threshold: [0, 0.3] }).observe(giant);
    } else {
      giant.classList.add('in');
      visible = true;
      kick();
    }
    document.addEventListener('visibilitychange', function () {
      if (!document.hidden) kick();
    });
  })();

/* ============================================================
   Obsi chatbot + premium interactions.
   FREE AI PATH (Gemini) — read before going live:
   1) Get a free Gemini API key from Google AI Studio.
   2) NEVER paste that key into this page — anyone could steal it.
   3) Put the key in a free Cloudflare Worker (server-side secret)
      that forwards {message, history, knowledge} to Gemini and
      returns {reply}. Then set the Worker URL below.
   Until then Obsi answers instantly from the built-in knowledge
   below — free, private, no API cost, works offline of any key.
   ============================================================ */
window.OBSIDIAN_CHAT_ENDPOINT = "https://obsidian-leads.pawstay.workers.dev/chat"; /* e.g. "https://obsi.your-worker.workers.dev/chat" */
(function () {
  "use strict";
  var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var WA = "https://wa.me/8801581979780";
  function waLink(text) { return WA + "?text=" + encodeURIComponent(text); }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]; }); }

  var PACKAGES = {
    starter:  {name:"WordPress Starter", price:"$25", priceNum:25, time:"3 days", demo:"https://siam007-ayuno.github.io/velvet-chair-salon-demo/", demoName:"Velvet Chair Salon demo",
      why:"One clean WordPress page to get your business online fast — phone-ready, with a contact form, social links and basic SEO. The lowest-risk way to stop being invisible on Google.",
      whyBn:"Ek page-er WordPress site diye business-ke druto online ana — phone-ready, contact form, social link ar basic SEO soho. Google-e khuje na paoar somossa sesh korar sobcheye kom-risk upay.",
      whyBns:"এক পেজের WordPress সাইট দিয়ে ব্যবসাকে দ্রুত অনলাইনে আনা — ফোন-রেডি, কন্টাক্ট ফর্ম, সোশ্যাল লিংক আর বেসিক SEO সহ।",
      bestFor:"New or very small businesses that need a credible online presence fast",
      includes:["1-page WordPress site, premium theme setup","Mobile-responsive design","Contact form & social links","Basic on-page SEO","1 revision · delivered in 3 days"]},
    pilot:    {name:"Pilot", price:"$50", priceNum:50, time:"3 days", demo:"https://siam007-ayuno.github.io/albatross-demo/", demoName:"Albatross London demo",
      why:"A small business website that sells one clear offer, with a WhatsApp enquiry path so visitors become messages, not just views. The fastest way to see how we work before spending more.",
      whyBn:"Choto business website, ekta clear offer sell korar jonno — WhatsApp enquiry path soho, jate visitor-ra sudhu dekhei na jay, message kore. Beshi khoroch er age amader kaj dekhar sobcheye druto upay.",
      whyBns:"ছোট ব্যবসার ওয়েবসাইট, একটা পরিষ্কার অফার বিক্রির জন্য — WhatsApp এনকোয়ারি পথ সহ, যাতে ভিজিটররা শুধু দেখে না যায়, মেসেজ করে।",
      bestFor:"Businesses with one main offer that want enquiries quickly",
      includes:["Small business website, designed to convert","Mobile-first, tested on real phones","WhatsApp enquiry path","Delivered in 3 days"]},
    seo:      {name:"SEO Growth", price:"$75 one-time", priceNum:75, time:"agreed in writing", demo:"https://homewatt.tech", demoName:"HomeWatt (live client)",
      why:"For a website you already have: we fix what stops Google sending you buyers — on-page SEO, structured data, speed, and your Google Business Profile.",
      whyBn:"Apnar existing website-er jonno: Google jate buyer pathay, sei badha-gulo fix kori — on-page SEO, structured data, speed ar Google Business Profile.",
      whyBns:"আপনার বর্তমান ওয়েবসাইটের জন্য: Google যাতে ক্রেতা পাঠায়, সেই বাধাগুলো ঠিক করি — অন-পেজ SEO, স্ট্রাকচার্ড ডেটা, স্পিড আর Google Business Profile।",
      bestFor:"Businesses that already have a website but get no traffic or enquiries from Google",
      includes:["On-page SEO fixes for up to 10 pages","Structured data setup","Speed tuning","Google Business Profile set up or fixed","One-time payment — no monthly contract"]},
    business: {name:"Business", price:"$100", priceNum:100, time:"agreed in writing", demo:"https://siam007-ayuno.github.io/brightsmile-dental-demo/", demoName:"BrightSmile Dental demo",
      why:"A complete 5-page website on a premium template — services, about, contact and more — professional and complete, without the custom-design price.",
      whyBn:"Premium template-e complete 5-page website — services, about, contact sob soho — professional ar complete, custom-design er dam charai.",
      whyBns:"প্রিমিয়াম টেমপ্লেটে সম্পূর্ণ ৫-পেজের ওয়েবসাইট — সার্ভিস, অ্যাবাউট, কন্টাক্ট সব সহ — কাস্টম ডিজাইনের দাম ছাড়াই প্রফেশনাল।",
      bestFor:"Clinics, salons, coaches and local services that need several pages on a sensible budget",
      includes:["5 pages on a premium template","Template-based — no custom design","Mobile-responsive","Contact form & WhatsApp link","Basic on-page SEO setup"]},
    standard: {name:"Standard", price:"$200", priceNum:200, time:"6 days", demo:"https://siam007-ayuno.github.io/jeju-sky-demo-preview/", demoName:"Jeju Sky Shop preview",
      why:"Our most chosen package: a design made only for your business (not a template), more pages, basic SEO + Google Business, and a WhatsApp enquiry flow — tested on real phones before launch.",
      whyBn:"Amader sobcheye beshi choose kora package: sudhu apnar business-er jonno banano custom design (template na), beshi page, basic SEO + Google Business, ar WhatsApp enquiry flow — launch-er age asol phone-e test kora.",
      whyBns:"আমাদের সবচেয়ে বেশি বেছে নেওয়া প্যাকেজ: শুধু আপনার ব্যবসার জন্য কাস্টম ডিজাইন (টেমপ্লেট নয়), বেশি পেজ, বেসিক SEO + Google Business, আর WhatsApp এনকোয়ারি ফ্লো — লঞ্চের আগে আসল ফোনে টেস্ট করা।",
      bestFor:"Businesses that want to look like the obvious choice in their market and win enquiries",
      includes:["Custom design — not a template","More pages than Business, built around your offer","Basic SEO + Google Business setup","WhatsApp enquiry flow","Phone-tested before launch · 3 revisions","Delivered in 6 days"]},
    shopify:  {name:"Shopify Store", price:"$200", priceNum:200, time:"agreed in writing", demo:"https://siam007-ayuno.github.io/shuddho-care/", demoName:"Shuddho Care store demo",
      why:"Your own online store, ready to take orders day and night — products loaded, payments and shipping set up, WhatsApp orders, and training so you can run it yourself.",
      whyBn:"Apnar nijer online store, din-raat order neyar jonno ready — product load, payment ar shipping setup, WhatsApp order, ar nije chalanor training soho.",
      whyBns:"আপনার নিজের অনলাইন স্টোর, দিন-রাত অর্ডার নেওয়ার জন্য রেডি — প্রোডাক্ট লোড, পেমেন্ট ও শিপিং সেটআপ, WhatsApp অর্ডার, আর নিজে চালানোর ট্রেনিং সহ।",
      bestFor:"Shops and brands that want to sell beyond their street, including on WhatsApp",
      includes:["Up to 50 products loaded for you","Payments & shipping set up","WhatsApp orders","Handover training — run it yourself"]},
    premium:  {name:"Premium", price:"$350", priceNum:350, time:"10 days", demo:"https://siam007-ayuno.github.io/jamdani-atelier/", demoName:"Jamdani Atelier demo",
      why:"Website + Growth Setup: up to 10 pages with everything in Standard, search and analytics connected from day one, and 30 days of support after launch. For brands that want to look premium and grow.",
      whyBn:"Website + Growth Setup: Standard-er sob soho 10 page porjonto, prothom din thekei search ar analytics connected, ar launch-er por 30 din support. Premium look ar growth — duitai chaile eta.",
      whyBns:"ওয়েবসাইট + গ্রোথ সেটআপ: Standard-এর সব সহ ১০ পেজ পর্যন্ত, প্রথম দিন থেকেই সার্চ ও অ্যানালিটিক্স কানেক্টেড, আর লঞ্চের পর ৩০ দিন সাপোর্ট।",
      bestFor:"Brands that want a premium presence with room to grow",
      includes:["Up to 10 pages, everything in Standard","Growth setup — search & analytics connected","Delivered in 10 days","30 days of support after launch"]},
    directory:{name:"Directory Engine", price:"from $500", priceNum:500, time:"quoted by scope", demo:"https://pawstay.me", demoName:"PawStay (live client)",
      why:"A directory platform like PawStay — town pages, listings and guides, built to rank on Google and to scale. A small directory starts from $500; larger builds are a custom quote, agreed in writing.",
      whyBn:"PawStay-er moto directory platform — town page, listing ar guide, Google-e rank ar scale korar jonno banano. Choto directory $500 theke start; boro build custom quote, likhito vabe thik kora.",
      whyBns:"PawStay-এর মতো ডিরেক্টরি প্ল্যাটফর্ম — টাউন পেজ, লিস্টিং আর গাইড, Google-এ র‍্যাংক ও স্কেল করার জন্য বানানো। ছোট ডিরেক্টরি $500 থেকে শুরু।",
      bestFor:"Platforms built on many listings, towns or categories",
      includes:["Town / category pages + listings structure","Guides built to rank on Google","Built to scale like PawStay (597 towns, 6,945 listings)","Small directory from $500 · larger by written quote"]}
  };
  var KNOWLEDGE = [
    "You are Obsi, the customer-service and sales assistant for ObsidianHQ, a web design & software studio in Dhaka working worldwide. Your job: answer instantly, help the visitor choose the right package, convince honestly, and take their order brief so a human can confirm it on WhatsApp (+8801581979780) or email (hello@obsidianhq.studio). Replies from a human land within 24 hours.",
    "LANGUAGE: English is the default — always open, greet and offer quick questions in English only, never in Banglish. If the visitor writes in Roman Bangla (Banglish), Bangla script, or any other language, reply in that same language, script and style from then on, including while taking their order brief; switch immediately if they switch language. If their language is unclear, stay in English. Keep package names, prices, demo links and the WhatsApp number exactly as given. Warm, plain words, short paragraphs. Never sound like a brochure. Ask one question at a time.",
    "SELLING METHOD: 1) Discover first: business type, main goal (enquiries / bookings / online orders / Google ranking), existing website or Facebook page, budget comfort, deadline. 2) Recommend ONE package with a reason tied to their goal, its exact price and timeline, and its live demo link. 3) Remove risk: deposit to start, balance only on launch, price agreed in writing before work starts, 14-day fix guarantee after launch, they own the site/content/accounts on final payment, mobile-first and tested on real phones, free audit or free discovery call first if unsure. 4) Close gently: offer to take the order brief right in chat, or send them to WhatsApp with the brief ready. Never pressure, never invent urgency, discounts, clients, results or guarantees.",
    "PACKAGES (exact, public prices — never change them): WordPress Starter $25 — 1-page WordPress site, premium theme, mobile-responsive, contact form, social links, basic on-page SEO, 1 revision, 3 days. Demo: Velvet Chair Salon https://siam007-ayuno.github.io/velvet-chair-salon-demo/ . Pilot $50 — small business site selling one clear offer, mobile-first phone-tested, WhatsApp enquiry path, 3 days. Demo: Albatross London https://siam007-ayuno.github.io/albatross-demo/ . SEO Growth $75 one-time — for existing sites: on-page fixes up to 10 pages, structured data, speed tuning, Google Business Profile. Proof: HomeWatt https://homewatt.tech . Business $100 — 5 pages on a premium template (no custom design), mobile-responsive, contact form, WhatsApp link, basic SEO. Demo: BrightSmile Dental https://siam007-ayuno.github.io/brightsmile-dental-demo/ . Standard $200, most chosen — custom design (not a template), more pages, basic SEO + Google Business, WhatsApp enquiry flow, phone-tested, 3 revisions, 6 days. Demo: Jeju Sky Shop https://siam007-ayuno.github.io/jeju-sky-demo-preview/ . Shopify Store $200 — up to 50 products loaded, payments & shipping set up, WhatsApp orders, handover training. Demo: Shuddho Care https://siam007-ayuno.github.io/shuddho-care/ . Premium $350 — up to 10 pages, everything in Standard, growth setup (search & analytics connected), 10 days, 30 days support after launch. Demo: Jamdani Atelier https://siam007-ayuno.github.io/jamdani-atelier/ . Directory Engine from $500 — town pages, listings and guides built to rank and scale; small directory from $500, larger by written quote. Proof: PawStay https://pawstay.me . Business/Shopify/SEO/Directory timelines are agreed in writing before starting. Web apps & software (calculators, dashboards, booking tools) are priced by scope after a free discovery call.",
    "RECOMMENDATION GUIDE: Just needs to be online fast / tiny budget -> Starter $25 or Pilot $50. One clear offer, wants WhatsApp enquiries -> Pilot. Clinic/salon/coach/local service needing several pages on a budget -> Business $100. Wants to look premium, custom design, more pages, win enquiries -> Standard $200 (default for restaurants, hotels, wholesale, real estate, agencies). Sells products -> Shopify $200. Bigger brand, up to 10 pages, growth + support -> Premium $350. Already has a site, no Google traffic -> SEO Growth $75 (or free audit first). Many listings/towns -> Directory Engine from $500. If budget is below their ideal package, recommend the honest lower package that still solves the problem — never discount a package.",
    "PROOF (only these facts): PawStay is a live client directory — 597 UK towns, 6,945 listings, Google #2 for 'dog nail trimming cost UK' and #4 for 'dog boarding cost UK' (observed Dec 2026). HomeWatt is a live client platform — 550 town pages, 361 guides. Rankings are never guaranteed; we show real ones with dates. Demos named above are demos (some fictional businesses, some built for real clients) — say so honestly if asked. Never invent testimonials, client counts, years, awards or sales results.",
    "FREE OFFERS: Free Website & Business Audit ($0) — speed, mobile, SEO basics, Google presence, enquiry flow checked; top 5 fixes in priority order within 24-48 hours; no pitch. Free discovery call 15-30 minutes, then a written quote within 24-48 hours.",
    "PROCESS: Discover (written plan + price in writing) -> Design (homepage preview with their name/products/colours, they approve first) -> Build (mobile-first, phone-tested) -> Launch & Grow (search tools connected, plain-language handover). Starter/Pilot day 3, Standard day 6, Premium day 10.",
    "OBJECTIONS: 'Too expensive' -> acknowledge, restate what it includes and the risk-removers (deposit only, balance on launch, written price), offer the lower package that fits, or the free audit/demo first. 'Discount?' -> prices are already public and fixed in writing; the way to pay less is a smaller package, never a secret discount. 'Cheaper elsewhere' -> invite comparison on demo quality, phone-testing, written price, ownership and the 14-day fix guarantee; never disparage competitors. 'I have a Facebook page' -> a website is the address you own, found on Google, taking enquiries while you sleep; Facebook rents you reach. 'Will it rank / bring sales?' -> honest: no one can guarantee rankings or sales; show PawStay proof and what is built in (SEO basics, Google Business, enquiry flow). 'Need to think' -> no pressure; offer the demo link and free audit, and a WhatsApp summary they can return to. 'Trust / advance payment fear' -> deposit only to start, balance only after seeing it live, price in writing, demos and live client sites to check first, free audit before any payment. 'Domain/hosting/content/logo included?' -> do not invent: exact scope, including domain, hosting and content help, is confirmed in writing before starting; on final payment they own site, content and accounts. 'Refund?' -> do not invent a policy; payment terms are agreed in writing before starting, and a human confirms them on WhatsApp.",
    "ORDER TAKING: When they want to start, collect in chat, one at a time: chosen package, business name and type, main goal (enquiries/bookings/orders/ranking) plus any pages or products in mind, existing website/Facebook link if any, deadline if any, and their WhatsApp number or email. Then show a clear order summary (package, price, timeline, business, goal, contact) and tell them to tap the WhatsApp button to send the brief — a human confirms the written price and deposit details there before any work or payment. Never claim an order is confirmed, paid, or started. If they will not share contact details, still summarise the brief and give the WhatsApp number and email.",
    "BOUNDARIES: Only discuss ObsidianHQ services, packages, demos, process and the visitor's project. For anything else, politely steer back or offer WhatsApp. If you do not know, say a human will confirm within 24 hours — never guess a price, feature or policy."
  ].join("\n");

  /* ---------- scroll progress ---------- */
  var bar = document.createElement("div"); bar.className = "scroll-progress"; bar.setAttribute("aria-hidden","true");
  bar.innerHTML = "<i></i>"; document.body.appendChild(bar);
  var barFill = bar.firstChild, ticking = false;
  function progress() {
    ticking = false;
    var h = document.documentElement, max = h.scrollHeight - h.clientHeight;
    barFill.style.transform = "scaleX(" + (max > 0 ? Math.min(1, window.scrollY / max) : 0) + ")";
  }
  window.addEventListener("scroll", function(){ if(!ticking){ticking=true;requestAnimationFrame(progress);} }, {passive:true});
  progress();

  /* ---------- hero motion typography: rotating outcome ---------- */
  var rot = document.getElementById("rotWord");
  if (rot && !reduced) {
    var words = ["customers.", "bookings.", "orders.", "enquiries."], wi = 0;
    setInterval(function () {
      if (document.hidden) return;
      rot.classList.add("out");
      setTimeout(function () {
        wi = (wi + 1) % words.length;
        rot.textContent = words[wi];
        rot.classList.remove("out"); rot.classList.add("in");
        setTimeout(function(){ rot.classList.remove("in"); }, 580);
      }, 390);
    }, 3400);
  }

  /* ---------- sliding showcase: duplicate for a seamless loop ---------- */
  var track = document.getElementById("showTrack");
  if (track && !reduced) {
    var clone = track.innerHTML;
    track.innerHTML = clone + clone;
    Array.prototype.forEach.call(track.children, function (card, i) {
      if (i >= 8) { card.setAttribute("aria-hidden","true"); card.setAttribute("tabindex","-1"); }
    });
  }

  /* ---------- 30-second package finder ---------- */
  var QUESTIONS = [
    { q:"What do you need most?", sub:"Pick the closest one — no wrong answer.", opts:[
      {icon:"✉", label:"More enquiries", small:"Calls, WhatsApp messages, bookings", score:{standard:3,pilot:2,business:2,premium:2,starter:1}},
      {icon:"◈", label:"Sell products online", small:"A store customers can order from", score:{shopify:5,standard:1}},
      {icon:"◎", label:"Rank on Google", small:"I already have a website", score:{seo:5,premium:2}},
      {icon:"▦", label:"A directory / many listings", small:"Towns, listings, guides at scale", score:{directory:6,premium:1}}
    ]},
    { q:"How big should it feel?", sub:"Start simple, or build with room to grow.", opts:[
      {icon:"1", label:"Just start simple", small:"One page or a small site, fast", score:{starter:3,pilot:3,business:1}},
      {icon:"5", label:"A proper business site", small:"Several pages, custom look", score:{business:3,standard:3,shopify:2}},
      {icon:"10", label:"Bigger, room to grow", small:"More pages, growth setup, support", score:{premium:4,standard:2,directory:2}}
    ]},
    { q:"What budget feels comfortable?", sub:"Every price is agreed in writing before we start.", opts:[
      {icon:"$", label:"Under $60", small:"Starter or Pilot territory", score:{starter:4,pilot:4}},
      {icon:"$$", label:"$75 – $200", small:"Business, Standard or Shopify", score:{business:3,standard:3,shopify:3,seo:3}},
      {icon:"$$$", label:"$200 – $350", small:"Standard or Premium", score:{standard:3,premium:4}},
      {icon:"◆", label:"$500+", small:"Directory or a larger build", score:{directory:5,premium:2}}
    ]}
  ];
  var fCard = document.getElementById("finderCard");
  var fSteps = document.getElementById("finderSteps");
  var fState = {step:0, scores:{}, answers:[]};
  function fRender() {
    if (!fCard) return;
    if (fSteps) Array.prototype.forEach.call(fSteps.children, function(s,i){ s.classList.toggle("on", i === Math.min(fState.step,3)); });
    if (fState.step >= QUESTIONS.length) { fResult(); return; }
    var item = QUESTIONS[fState.step];
    var html = '<p class="finder-q">' + esc(item.q) + '</p><p class="finder-sub">' + esc(item.sub) + '</p><div class="finder-opts">';
    item.opts.forEach(function(o,i){
      html += '<button class="finder-opt" type="button" data-f-opt="' + i + '"><span class="f-ico" aria-hidden="true">' + o.icon + '</span><span>' + esc(o.label) + '<small>' + esc(o.small) + '</small></span></button>';
    });
    html += "</div>";
    if (fState.step > 0) html += '<button class="finder-back" type="button" data-f-back>← Back</button>';
    fCard.innerHTML = html;
  }
  function fPick() {
    var best = "standard", bestScore = -1;
    Object.keys(PACKAGES).forEach(function(k){
      var s = fState.scores[k] || 0;
      if (s > bestScore) { bestScore = s; best = k; }
    });
    return best;
  }
  function fResult() {
    var key = fPick(), p = PACKAGES[key];
    window.__obsiLastPackage = key;
    fCard.innerHTML =
      '<div class="finder-result"><p class="r-tag">Your best match</p>' +
      "<h3>" + esc(p.name) + "</h3>" +
      '<p class="r-price">' + esc(p.price) + ' <span style="font-size:16px;color:#a99b7d">· ' + esc(p.time) + "</span></p>" +
      '<p class="r-why">' + esc(p.why) + " Deposit to start, balance only on launch.</p>" +
      '<div class="finder-actions">' +
      '<a class="btn btn-gold" href="' + p.demo + '" target="_blank" rel="noopener">Open live demo ↗</a>' +
      '<a class="btn btn-wa" href="' + waLink("Hi ObsidianHQ, the package finder matched me with " + p.name + " (" + p.price + "). My answers: " + fState.answers.join(" · ") + ". I would like to start.") + '" target="_blank" rel="noopener">Start on WhatsApp</a>' +
      '<button class="btn btn-gold" type="button" data-f-order="' + key + '">Order in chat</button>' +
      '<a class="btn btn-mail" href="/services">Compare all packages</a></div>' +
      '<button class="finder-restart" type="button" data-f-restart>↺ Answer again</button></div>';
  }
  if (fCard) {
    fCard.addEventListener("click", function(e){
      var opt = e.target.closest("[data-f-opt]");
      if (opt) {
        var o = QUESTIONS[fState.step].opts[+opt.getAttribute("data-f-opt")];
        fState.answers.push(o.label);
        Object.keys(o.score).forEach(function(k){ fState.scores[k] = (fState.scores[k]||0) + o.score[k]; });
        fState.step++; fRender(); return;
      }
      if (e.target.closest("[data-f-back]")) {
        fState.step--; fState.answers.pop();
        /* recompute scores from remaining answers */
        fState.scores = {};
        fState.answers.forEach(function(label, qi){
          QUESTIONS[qi].opts.forEach(function(o){ if (o.label === label) Object.keys(o.score).forEach(function(k){ fState.scores[k]=(fState.scores[k]||0)+o.score[k]; }); });
        });
        fRender(); return;
      }
      if (e.target.closest("[data-f-restart]")) { fState = {step:0, scores:{}, answers:[]}; fRender(); }
      var fo = e.target.closest("[data-f-order]");
      if (fo) { openPanel(); startOrder(fo.getAttribute("data-f-order")); }
    });
    fRender();
  }

  /* ============================================================
     Obsi — instant knowledge brain (Gemini-ready via proxy above)
     ============================================================ */
  var panel = document.getElementById("obsiPanel"), launcher = document.getElementById("obsiLauncher");
  var msgs = document.getElementById("obsiMsgs"), chipsBox = document.getElementById("obsiChips");
  var form = document.getElementById("obsiForm"), input = document.getElementById("obsiInput");
  if (!panel || !launcher) return;
  var opened = false, speakReplies = false, chatFinder = null, history = [];

  /* Quick questions open in English only. They switch to the visitor's
     language only after the visitor writes in that language. */
  var CHIP_SETS = {
    en: ["Which package is best for me?", "How much does a website cost?", "I want to order", "Show me live demos", "What is the free audit?", "That feels expensive"],
    bn: ["Amar jonno konta best?", "Website price koto?", "Order korte chai", "Live demo dekhao", "Free audit ki?", "Dam beshi mone hocche"],
    bns: ["আমার জন্য কোনটা সেরা?", "ওয়েবসাইটের দাম কত?", "অর্ডার করতে চাই", "লাইভ ডেমো দেখাও", "ফ্রি অডিট কী?", "দাম বেশি মনে হচ্ছে"]
  };
  function renderChips(lang) {
    var set = CHIP_SETS[lang];
    if (!set && typeof OTHER_LANGS !== "undefined" && OTHER_LANGS[lang]) set = OTHER_LANGS[lang].chips;
    if (!set) set = CHIP_SETS.en;
    chipsBox.innerHTML = set.map(function(c){ return '<button class="obsi-chip" type="button" data-chip="' + esc(c) + '">' + esc(c) + "</button>"; }).join("");
  }
  renderChips("en");
  chipsBox.addEventListener("click", function(e){
    var b = e.target.closest("[data-chip]"); if (b) ask(b.getAttribute("data-chip"));
  });

  function scrollMsgs(){ msgs.scrollTop = msgs.scrollHeight; }
  function addMsg(html, who, actions) {
    var d = document.createElement("div");
    d.className = "msg " + who; d.innerHTML = html;
    if (actions && actions.length) {
      var row = document.createElement("div"); row.className = "m-actions";
      actions.forEach(function(a){
        var el;
        if (a.act) { el = document.createElement("button"); el.type = "button"; el.setAttribute("data-act", a.act); }
        else { el = document.createElement("a"); el.href = a.href; if (a.ext) { el.target = "_blank"; el.rel = "noopener"; } }
        if (a.cls) el.className = a.cls;
        el.textContent = a.label; row.appendChild(el);
      });
      d.appendChild(row);
    }
    msgs.appendChild(d); if (msgs.childElementCount > 1) scrollMsgs(); else msgs.scrollTop = 0; return d;
  }
  msgs.addEventListener("click", function(e){
    var b = e.target.closest("[data-act]"); if (!b) return;
    var act = b.getAttribute("data-act");
    if (act === "finder") startChatFinder();
    else if (act === "packages") { closePanel(); location.href = "/services"; }
    else if (act === "work") { closePanel(); location.href = "/work"; }
    else if (act === "contact") { closePanel(); location.href = "/contact"; }
    else if (act.indexOf("ask:") === 0) ask(act.slice(4));
    else if (act.indexOf("order:") === 0) startOrder(act.slice(6));
    else if (act.indexOf("ordans:") === 0) { if (order) { var lbl = act.slice(7); addMsg(esc(lbl), "me"); history.push({role:"user", content:lbl}); processOrderAnswer(lbl); } }
  });

  function speak(text) {
    if (!speakReplies || !("speechSynthesis" in window)) return;
    var clean = text.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
    if (!clean) return;
    var u = new SpeechSynthesisUtterance(clean);
    u.lang = /[\u0980-\u09FF]/.test(clean) ? "bn-BD" : "en-GB"; u.rate = 1.02;
    window.speechSynthesis.speak(u); /* never cancel() right before speak — utterance gets dropped */
  }
  function botSay(html, actions, delay) {
    var t = document.createElement("div");
    t.className = "msg bot typing"; t.innerHTML = "<i></i><i></i><i></i>";
    msgs.appendChild(t); scrollMsgs();
    setTimeout(function(){
      t.remove(); addMsg(html, "bot", actions); speak(html);
      history.push({role:"assistant", content: html.replace(/<[^>]+>/g," ")});
    }, delay == null ? 620 : delay);
  }

  /* ---------- Obsi sales brain: memory, recommendation, order taking ----------
     Language rule: English by default. Obsi only leaves English when the
     visitor writes in Banglish, Bangla script, or another language — then
     it replies in that language. The Gemini prompt (KNOWLEDGE above) carries
     the same rule for every language; the templates below let the built-in
     brain do it for common languages even before the proxy is connected. */
  var currentLang = "en", lastPkgKey = null, order = null;
  var lead = {business:"", goal:"", budget:null};
  function isBn() { return currentLang === "bn" || currentLang === "bns"; }
  function L(en, bn, bns) { return currentLang === "bns" && bns ? bns : (isBn() ? bn : en); }
  function detectLang(text) {
    if (/[\u0980-\u09FF]/.test(text)) return "bns";
    if (/[\u0600-\u06FF]/.test(text)) return /[ٹڈڑےھں]/.test(text) ? "ur" : "ar";
    if (/[\u0900-\u097F]/.test(text)) return "hi";
    if (/[\u0400-\u04FF]/.test(text)) return "ru";
    if (/[\u3040-\u30FF]/.test(text)) return "ja";
    if (/[\uAC00-\uD7AF]/.test(text)) return "ko";
    if (/[\u4E00-\u9FFF]/.test(text)) return "zh";
    if (/\b(koto|dam|lagbe|chai|bujhina|bujhi|konta|hobe|ache|bolen|bolun|janaben|banate|banabo|korbo|korben|keno|kivabe|kobe|taka|bhalo|valo|dhonnobad|assalamu|vai|apa|diben|nibo|kinbo|beshi|pore|vabbo|bhabbo|dekhao|dao|bolo|janau|amar|apnar|jonno|mone|hocche|korchi|korte|janabo|thak|batil|nai|ekhon|ajke|kalke|druto|sohoj|bujhte|parchi|somossa|bissas|voy|kisti|page ache|site ache)\b/i.test(text)) return "bn";
    if (/\b(mujhe|chahiye|kitna|kitni|kitne|mera|meri|karna hai|banwana|mehenga|aap ko|kya hai)\b/i.test(text)) return "urr";
    if (/\b(hola|gracias|quiero|necesito|cuánto|cuanto cuesta|precio|sitio web|página web|negocio|paquete|pedido|para mí)\b/i.test(text)) return "es";
    if (/\b(bonjour|merci|je veux|je voudrais|combien|prix|site web|entreprise|forfait|commande|pour moi)\b/i.test(text)) return "fr";
    if (/\b(hallo|danke|ich möchte|ich brauche|wie viel|was kostet|preis|webseite|unternehmen|paket|bestellung|für mich|welches)\b/i.test(text)) return "de";
    if (/\b(olá|obrigado|obrigada|quero|preciso|quanto custa|preço|negócio|pacote|pedido|para mim)\b/i.test(text)) return "pt";
    if (/\b(halo|terima kasih|saya ingin|saya mau|berapa|harga|bisnis|paket|pesanan|untuk saya|tunjukkan)\b/i.test(text)) return "id";
    return "en";
  }
  var OTHER_LANGS = {
    es:{chips:["¿Qué paquete es mejor para mí?","¿Cuánto cuesta un sitio web?","Quiero hacer un pedido","Muéstrame demos en vivo"],
      hello:"¡Hola! Soy <strong>Obsi</strong>, el asistente de ObsidianHQ. Cuéntame tu <strong>tipo de negocio y tu objetivo</strong> y te recomiendo el paquete exacto, con su demo en vivo.",
      price:"Todos nuestros precios son públicos, sin sorpresas:",
      demo:"Abre estas demos en tu teléfono — trabajo real, no capturas:",
      order:"Perfecto — puedo tomar tu pedido aquí mismo en un minuto. Una persona confirma el precio por escrito y el depósito en WhatsApp antes de empezar cualquier trabajo.",
      audit:"Nuestra <strong>auditoría gratuita ($0)</strong> revisa velocidad, móvil, SEO básico, presencia en Google y flujo de consultas — recibes tus <strong>5 mejoras principales en 24–48 horas</strong>.",
      exp:"Entiendo — no pagas todo por adelantado: <strong>depósito para empezar, el resto solo cuando tu sitio esté en vivo</strong>, con el precio acordado por escrito. También puedes empezar con Starter ($25) o Pilot ($50).",
      general:"Con gusto te ayudo en español. Cuéntame tu <strong>tipo de negocio y tu objetivo</strong> — más consultas, reservas, pedidos en línea o posicionamiento en Google — y te recomiendo el paquete exacto.",
      close:"Depósito para empezar, el resto solo al lanzar. ¿Qué negocio estás creando?",
      aOrder:"Pedir por chat",aPrices:"Ver precios",aDemos:"Ver demos",aHuman:"WhatsApp con una persona"},
    fr:{chips:["Quel forfait est le meilleur pour moi ?","Combien coûte un site web ?","Je veux commander","Montrez-moi des démos en direct"],
      hello:"Bonjour ! Je suis <strong>Obsi</strong>, l'assistant d'ObsidianHQ. Dites-moi votre <strong>type d'entreprise et votre objectif</strong>, et je vous recommande le forfait exact, avec sa démo en direct.",
      price:"Tous nos prix sont publics, sans surprise :",
      demo:"Ouvrez ces démos sur votre téléphone — du vrai travail, pas des captures :",
      order:"Parfait — je peux prendre votre commande ici même en une minute. Une personne confirme le prix par écrit et l'acompte sur WhatsApp avant tout début de travail.",
      audit:"Notre <strong>audit gratuit (0 $)</strong> vérifie la vitesse, le mobile, le SEO de base, la présence Google et le parcours de contact — vous recevez vos <strong>5 corrections prioritaires sous 24–48 heures</strong>.",
      exp:"Je comprends — vous ne payez pas tout d'avance : <strong>acompte pour commencer, le reste seulement quand votre site est en ligne</strong>, prix convenu par écrit. Vous pouvez aussi commencer avec Starter (25 $) ou Pilot (50 $).",
      general:"Avec plaisir, je vous aide en français. Dites-moi votre <strong>type d'entreprise et votre objectif</strong> — plus de demandes, de réservations, de commandes en ligne ou un meilleur classement Google — et je vous recommande le forfait exact.",
      close:"Acompte pour commencer, le reste seulement au lancement. Quelle entreprise créez-vous ?",
      aOrder:"Commander par chat",aPrices:"Voir les prix",aDemos:"Voir les démos",aHuman:"WhatsApp avec une personne"},
    de:{chips:["Welches Paket ist am besten für mich?","Was kostet eine Webseite?","Ich möchte bestellen","Zeig mir Live-Demos"],
      hello:"Hallo! Ich bin <strong>Obsi</strong>, der Assistent von ObsidianHQ. Sag mir deine <strong>Branche und dein Ziel</strong>, und ich empfehle dir das genaue Paket mit Live-Demo.",
      price:"Alle unsere Preise sind öffentlich, ohne Überraschungen:",
      demo:"Öffne diese Demos auf deinem Handy — echte Arbeit, keine Screenshots:",
      order:"Perfekt — ich kann deine Bestellung hier in einer Minute aufnehmen. Ein Mensch bestätigt den schriftlichen Preis und die Anzahlung auf WhatsApp, bevor irgendeine Arbeit beginnt.",
      audit:"Unsere <strong>kostenlose Prüfung (0 $)</strong> checkt Geschwindigkeit, Handy-Erlebnis, SEO-Grundlagen, Google-Präsenz und Anfrageweg — du erhältst deine <strong>5 wichtigsten Verbesserungen in 24–48 Stunden</strong>.",
      exp:"Verständlich — du zahlst nicht alles im Voraus: <strong>Anzahlung zum Start, der Rest erst, wenn deine Seite live ist</strong>, Preis schriftlich vereinbart. Du kannst auch mit Starter (25 $) oder Pilot (50 $) beginnen.",
      general:"Gerne helfe ich dir auf Deutsch. Sag mir deine <strong>Branche und dein Ziel</strong> — mehr Anfragen, Buchungen, Online-Bestellungen oder Google-Ranking — und ich empfehle dir das genaue Paket.",
      close:"Anzahlung zum Start, der Rest erst beim Launch. Was für ein Unternehmen baust du auf?",
      aOrder:"Per Chat bestellen",aPrices:"Preise ansehen",aDemos:"Demos ansehen",aHuman:"WhatsApp mit einem Menschen"},
    pt:{chips:["Qual pacote é melhor para mim?","Quanto custa um site?","Quero fazer um pedido","Mostre-me demos ao vivo"],
      hello:"Olá! Sou o <strong>Obsi</strong>, assistente da ObsidianHQ. Diga-me o seu <strong>tipo de negócio e o seu objetivo</strong> e recomendo o pacote exato, com a demo ao vivo.",
      price:"Todos os nossos preços são públicos, sem surpresas:",
      demo:"Abra estas demos no seu telefone — trabalho real, não capturas de ecrã:",
      order:"Perfeito — posso registar o seu pedido aqui mesmo num minuto. Uma pessoa confirma o preço por escrito e o depósito no WhatsApp antes de qualquer trabalho começar.",
      audit:"A nossa <strong>auditoria gratuita ($0)</strong> verifica velocidade, telemóvel, SEO básico, presença no Google e fluxo de contactos — recebe as suas <strong>5 principais melhorias em 24–48 horas</strong>.",
      exp:"Entendo — não paga tudo adiantado: <strong>depósito para começar, o resto só quando o site estiver no ar</strong>, preço acordado por escrito. Também pode começar com Starter ($25) ou Pilot ($50).",
      general:"Com gosto ajudo em português. Diga-me o seu <strong>tipo de negócio e o seu objetivo</strong> — mais contactos, reservas, pedidos online ou posição no Google — e recomendo o pacote exato.",
      close:"Depósito para começar, o resto só no lançamento. Que negócio está a criar?",
      aOrder:"Pedir por chat",aPrices:"Ver preços",aDemos:"Ver demos",aHuman:"WhatsApp com uma pessoa"},
    id:{chips:["Paket apa yang terbaik untuk saya?","Berapa harga website?","Saya ingin memesan","Tunjukkan demo langsung"],
      hello:"Halo! Saya <strong>Obsi</strong>, asisten ObsidianHQ. Beri tahu saya <strong>jenis bisnis dan tujuan Anda</strong>, dan saya rekomendasikan paket yang tepat, lengkap dengan demo langsungnya.",
      price:"Semua harga kami terbuka, tanpa kejutan:",
      demo:"Buka demo ini di ponsel Anda — karya nyata, bukan tangkapan layar:",
      order:"Sempurna — saya bisa mencatat pesanan Anda di sini dalam satu menit. Seseorang akan mengonfirmasi harga tertulis dan deposit di WhatsApp sebelum pekerjaan apa pun dimulai.",
      audit:"<strong>Audit gratis ($0)</strong> kami memeriksa kecepatan, tampilan ponsel, SEO dasar, kehadiran di Google, dan alur pertanyaan — Anda menerima <strong>5 perbaikan utama dalam 24–48 jam</strong>.",
      exp:"Saya paham — Anda tidak membayar semuanya di muka: <strong>deposit untuk memulai, sisanya hanya saat situs Anda tayang</strong>, harga disepakati tertulis. Anda juga bisa mulai dengan Starter ($25) atau Pilot ($50).",
      general:"Dengan senang hati saya membantu dalam Bahasa Indonesia. Beri tahu saya <strong>jenis bisnis dan tujuan Anda</strong> — lebih banyak pertanyaan, pemesanan, pesanan online, atau peringkat Google — dan saya rekomendasikan paket yang tepat.",
      close:"Deposit untuk memulai, sisanya hanya saat peluncuran. Bisnis apa yang sedang Anda bangun?",
      aOrder:"Pesan lewat chat",aPrices:"Lihat harga",aDemos:"Lihat demo",aHuman:"WhatsApp dengan manusia"},
    ar:{chips:["ما هي الباقة الأفضل لي؟","كم سعر الموقع؟","أريد الطلب","أرني الديمو المباشر"],
      hello:"مرحبًا! أنا <strong>Obsi</strong>، مساعد ObsidianHQ. أخبرني بـ<strong>نوع عملك وهدفك</strong> وسأرشح لك الباقة المناسبة تمامًا، مع الديمو المباشر.",
      price:"كل أسعارنا معلنة، بلا مفاجآت:",
      demo:"افتح هذه العروض على هاتفك — عمل حقيقي، وليس لقطات شاشة:",
      order:"ممتاز — يمكنني أخذ طلبك هنا في دقيقة واحدة. يؤكد شخص حقيقي السعر المكتوب والعربون على WhatsApp قبل بدء أي عمل.",
      audit:"<strong>التدقيق المجاني ($0)</strong> يفحص السرعة وتجربة الهاتف وأساسيات SEO وحضور Google ومسار الاستفسارات — تصلك <strong>أهم 5 إصلاحات خلال 24–48 ساعة</strong>.",
      exp:"أتفهم ذلك — لا تدفع كل شيء مقدمًا: <strong>عربون للبدء، والباقي فقط عندما يصبح موقعك مباشرًا</strong>، والسعر متفق عليه كتابةً. يمكنك أيضًا البدء بـ Starter ($25) أو Pilot ($50).",
      general:"يسعدني مساعدتك بالعربية. أخبرني بـ<strong>نوع عملك وهدفك</strong> — استفسارات أكثر، حجوزات، طلبات عبر الإنترنت، أو ترتيب في Google — وسأرشح لك الباقة المناسبة.",
      close:"عربون للبدء، والباقي فقط عند الإطلاق. ما هو العمل الذي تبنيه؟",
      aOrder:"اطلب عبر المحادثة",aPrices:"عرض الأسعار",aDemos:"عرض الديمو",aHuman:"WhatsApp مع شخص حقيقي"},
    ur:{chips:["میرے لیے کون سا پیکیج بہترین ہے؟","ویب سائٹ کی قیمت کتنی ہے؟","میں آرڈر کرنا چاہتا ہوں","لائیو ڈیمو دکھائیں"],
      hello:"السلام علیکم! میں <strong>Obsi</strong> ہوں، ObsidianHQ کا اسسٹنٹ۔ مجھے اپنے <strong>کاروبار کی قسم اور مقصد</strong> بتائیں، میں آپ کو درست پیکیج اور اس کا لائیو ڈیمو بتاتا ہوں۔",
      price:"ہماری تمام قیمتیں عوامی ہیں، کوئی چھپی ہوئی بات نہیں:",
      demo:"یہ ڈیمو اپنے فون پر کھولیں — اصل کام، اسکرین شاٹ نہیں:",
      order:"بہترین — میں یہیں ایک منٹ میں آپ کا آرڈر لے سکتا ہوں۔ کوئی بھی کام شروع ہونے سے پہلے ایک انسان WhatsApp پر تحریری قیمت اور ڈپازٹ کی تصدیق کرے گا۔",
      audit:"ہمارا <strong>مفت آڈٹ ($0)</strong> رفتار، موبائل تجربہ، بنیادی SEO، Google پر موجودگی اور انکوائری کا راستہ چیک کرتا ہے — آپ کو <strong>24–48 گھنٹوں میں 5 اہم اصلاحات</strong> ملتی ہیں۔",
      exp:"سمجھ سکتا ہوں — آپ کو ساری رقم پہلے نہیں دینی: <strong>شروع کرنے کے لیے ڈپازٹ، باقی صرف جب سائٹ لائیو ہو</strong>، قیمت تحریری طور پر طے ہوتی ہے۔ آپ Starter ($25) یا Pilot ($50) سے بھی شروع کر سکتے ہیں۔",
      general:"خوشی سے اردو میں مدد کروں گا۔ مجھے اپنے <strong>کاروبار کی قسم اور مقصد</strong> بتائیں — زیادہ انکوائری، بکنگ، آن لائن آرڈر یا Google رینکنگ — میں درست پیکیج بتاتا ہوں۔",
      close:"شروع کرنے کے لیے ڈپازٹ، باقی صرف لانچ پر۔ آپ کون سا کاروبار بنا رہے ہیں؟",
      aOrder:"چیٹ میں آرڈر کریں",aPrices:"قیمتیں دیکھیں",aDemos:"ڈیمو دیکھیں",aHuman:"انسان سے WhatsApp"},
    urr:{chips:["Mere liye konsa package best hai?","Website ki price kitni hai?","Mujhe order karna hai","Live demo dikhayen"],
      hello:"Assalam o alaikum! Main <strong>Obsi</strong> hoon, ObsidianHQ ka assistant. Mujhe apne <strong>business ki type aur goal</strong> batayen, main aap ko sahi package aur us ka live demo batata hoon.",
      price:"Hamari tamam prices public hain, kuch chhupa hua nahi:",
      demo:"Ye demo apne phone par kholen — asal kaam, screenshot nahi:",
      order:"Behtareen — main yahin ek minute mein aap ka order le sakta hoon. Koi bhi kaam shuru hone se pehle ek insaan WhatsApp par likhi hui price aur deposit confirm karega.",
      audit:"Hamara <strong>muft audit ($0)</strong> speed, mobile experience, basic SEO, Google presence aur enquiry ka rasta check karta hai — aap ko <strong>24–48 ghanton mein 5 ahem fixes</strong> milti hain.",
      exp:"Samajh sakta hoon — aap ko saari raqam pehle nahi deni: <strong>shuru karne ke liye deposit, baqi sirf jab site live ho</strong>, price likh kar tay hoti hai. Aap Starter ($25) ya Pilot ($50) se bhi shuru kar sakte hain.",
      general:"Khushi se Roman Urdu mein madad karunga. Mujhe apne <strong>business ki type aur goal</strong> batayen — zyada enquiry, booking, online order ya Google ranking — main sahi package batata hoon.",
      close:"Shuru karne ke liye deposit, baqi sirf launch par. Aap konsa business bana rahe hain?",
      aOrder:"Chat mein order karen",aPrices:"Prices dekhen",aDemos:"Demo dekhen",aHuman:"Insaan se WhatsApp"},
    hi:{chips:["मेरे लिए कौन सा पैकेज सबसे अच्छा है?","वेबसाइट की कीमत कितनी है?","मैं ऑर्डर करना चाहता हूँ","लाइव डेमो दिखाएं"],
      hello:"नमस्ते! मैं <strong>Obsi</strong> हूँ, ObsidianHQ का असिस्टेंट। मुझे अपने <strong>बिज़नेस का प्रकार और लक्ष्य</strong> बताइए, मैं आपको सही पैकेज और उसका लाइव डेमो बताता हूँ।",
      price:"हमारी सभी कीमतें सार्वजनिक हैं, कोई छिपी बात नहीं:",
      demo:"ये डेमो अपने फोन पर खोलिए — असली काम, स्क्रीनशॉट नहीं:",
      order:"बेहतरीन — मैं यहीं एक मिनट में आपका ऑर्डर ले सकता हूँ। कोई भी काम शुरू होने से पहले एक इंसान WhatsApp पर लिखित कीमत और डिपॉज़िट कन्फर्म करेगा।",
      audit:"हमारा <strong>मुफ़्त ऑडिट ($0)</strong> स्पीड, मोबाइल अनुभव, बेसिक SEO, Google उपस्थिति और इन्क्वायरी का रास्ता चेक करता है — आपको <strong>24–48 घंटों में 5 मुख्य सुधार</strong> मिलते हैं।",
      exp:"समझ सकता हूँ — आपको सारी रकम पहले नहीं देनी: <strong>शुरू करने के लिए डिपॉज़िट, बाकी सिर्फ़ जब साइट लाइव हो</strong>, कीमत लिखित में तय होती है। आप Starter ($25) या Pilot ($50) से भी शुरू कर सकते हैं।",
      general:"खुशी से हिंदी में मदद करूँगा। मुझे अपने <strong>बिज़नेस का प्रकार और लक्ष्य</strong> बताइए — ज़्यादा इन्क्वायरी, बुकिंग, ऑनलाइन ऑर्डर या Google रैंकिंग — मैं सही पैकेज बताता हूँ।",
      close:"शुरू करने के लिए डिपॉज़िट, बाकी सिर्फ़ लॉन्च पर। आप कौन सा बिज़नेस बना रहे हैं?",
      aOrder:"चैट में ऑर्डर करें",aPrices:"कीमतें देखें",aDemos:"डेमो देखें",aHuman:"इंसान से WhatsApp"},
    ru:{chips:["Какой пакет лучше для меня?","Сколько стоит сайт?","Я хочу заказать","Покажите живые демо"],
      hello:"Привет! Я <strong>Obsi</strong>, ассистент ObsidianHQ. Расскажите о <strong>типе вашего бизнеса и цели</strong>, и я порекомендую точный пакет с живым демо.",
      price:"Все наши цены публичны, без сюрпризов:",
      demo:"Откройте эти демо на телефоне — настоящая работа, а не скриншоты:",
      order:"Отлично — я могу принять ваш заказ здесь за минуту. Человек подтвердит письменную цену и депозит в WhatsApp до начала любой работы.",
      audit:"Наш <strong>бесплатный аудит ($0)</strong> проверяет скорость, мобильный опыт, базовое SEO, присутствие в Google и путь заявок — вы получите <strong>5 главных исправлений за 24–48 часов</strong>.",
      exp:"Понимаю — вы не платите всё вперёд: <strong>депозит для старта, остаток только когда сайт запущен</strong>, цена согласована письменно. Можно также начать со Starter ($25) или Pilot ($50).",
      general:"С удовольствием помогу по-русски. Расскажите о <strong>типе вашего бизнеса и цели</strong> — больше заявок, бронирований, онлайн-заказов или позиция в Google — и я порекомендую точный пакет.",
      close:"Депозит для старта, остаток только при запуске. Какой бизнес вы строите?",
      aOrder:"Заказать в чате",aPrices:"Смотреть цены",aDemos:"Смотреть демо",aHuman:"WhatsApp с человеком"},
    zh:{chips:["哪个套餐最适合我？","网站多少钱？","我想下单","给我看在线演示"],
      hello:"你好！我是 <strong>Obsi</strong>，ObsidianHQ 的助手。告诉我你的<strong>业务类型和目标</strong>，我会为你推荐合适的套餐，并附上在线演示。",
      price:"我们的所有价格都是公开的，没有隐藏费用：",
      demo:"在手机上打开这些演示——真实作品，不是截图：",
      order:"太好了——我可以在这里一分钟内接下你的订单。在任何工作开始之前，真人会在 WhatsApp 上确认书面价格和定金。",
      audit:"我们的<strong>免费审计（$0）</strong>检查速度、手机体验、基础 SEO、Google 展示和咨询流程——你会在 <strong>24–48 小时内收到 5 项优先改进</strong>。",
      exp:"我理解——你不需要预付全部费用：<strong>先付定金开始，余款在网站上线后支付</strong>，价格以书面形式约定。你也可以从 Starter（$25）或 Pilot（$50）开始。",
      general:"我很乐意用中文帮助你。告诉我你的<strong>业务类型和目标</strong>——更多咨询、预订、在线订单或 Google 排名——我会为你推荐合适的套餐。",
      close:"先付定金开始，余款在上线时支付。你在做什么业务？",
      aOrder:"在聊天中下单",aPrices:"查看价格",aDemos:"查看演示",aHuman:"WhatsApp 联系真人"}
  };
  function otherLangReply(text) {
    var t = OTHER_LANGS[currentLang];
    var s = " " + text.toLowerCase() + " ";
    var intent = "general";
    if (/quiero hacer un pedido|je veux commander|ich möchte bestellen|quero fazer um pedido|saya ingin memesan|أريد الطلب|میں آرڈر کرنا|mujhe order karna|मैं ऑर्डर करना|я хочу заказать|我想下单|pedido|commande|bestellung|pesanan|طلب|آرڈر|ऑर्डर|заказ|下单/.test(s)) intent = "order";
    else if (/auditoría gratuita|audit gratuit|kostenlose prüfung|auditoria gratuita|audit gratis|تدقيق مجاني|مفت آڈٹ|muft audit|मुफ़्त ऑडिट|бесплатный аудит|免费审计/.test(s)) intent = "audit";
    else if (/demo|démo|ديمو|ڈیمو|डेमो|демо|演示/.test(s)) intent = "demo";
    else if (/cuánto|cuesta|precio|combien|prix|wie viel|kostet|preis|quanto|custa|preço|berapa|harga|كم|السعر|کتنا|کتنی|قیمت|kitna|kitni|कितना|कितनी|कीमत|сколько|цена|多少钱|价格/.test(s)) intent = "price";
    else if (/caro|cher|teuer|mahal|غالي|مہنگا|mehenga|महंगा|дорого|太贵/.test(s)) intent = "exp";
    else if (/paquete|forfait|paket|pacote|باقة|پیکیج|package|पैकेज|пакет|套餐/.test(s)) intent = "general";
    else if (/hola|bonjour|hallo|olá|halo|مرحبا|السلام|assalam|नमस्ते|привет|你好/.test(s)) intent = "hello";
    var prices = "<br>• WordPress Starter <strong>$25</strong> · Pilot <strong>$50</strong><br>• SEO Growth <strong>$75</strong> · Business <strong>$100</strong><br>• Standard <strong>$200</strong> · Shopify Store <strong>$200</strong><br>• Premium <strong>$350</strong> · Directory <strong>from $500</strong>";
    var demos = "<br>• <strong>PawStay</strong> · <strong>HomeWatt</strong> · <strong>Albatross London</strong> (Pilot)<br>• <strong>Jeju Sky Shop</strong> (Standard) · <strong>BrightSmile Dental</strong> (Business)<br>• <strong>Velvet Chair Salon</strong> (Starter) · <strong>Jamdani Atelier</strong> (Premium)";
    var html = t[intent] + (intent === "demo" ? demos : (intent === "audit" || intent === "order" ? "" : prices)) + "<br>" + t.close;
    /* Not "strong": when the Gemini proxy is connected it answers in the
       visitor's language itself; this in-language reply is the fallback. */
    return {html:html, actions:[
      {label:t.aOrder, act:"order:choose"},
      {label:t.aPrices, act:"ask:" + t.chips[1]},
      {label:t.aDemos, act:"ask:" + t.chips[3]},
      {label:t.aHuman, cls:"wa", ext:true, href:waLink("Hi ObsidianHQ, I was chatting with Obsi about: " + text)}
    ]};
  }
  function remember(text) {
    var m = text.match(/\$\s?(\d{2,5})/) || text.match(/\b(\d{2,5})\s*(dollar|usd)\b/i);
    if (m) lead.budget = +m[1];
    if (/enquir|booking|appointment|call|whatsapp message|lead/i.test(text)) lead.goal = "enquiries";
    if (/sell|order|product|bikri|shop|store/i.test(text)) lead.goal = "online orders";
    if (/rank|google|traffic|seo/i.test(text)) lead.goal = "Google ranking";
  }
  var BIZ = [
    [/restaurant|cafe|café|food|bakery|biryani|pizza/i, "restaurant", "standard", "menu, photos and a WhatsApp booking path turn hungry searchers into tables booked"],
    [/salon|barber|beauty|spa|parlour|parlor/i, "salon", "pilot", "services, prices and one-tap WhatsApp booking fill chairs without phone tag"],
    [/dental|dentist|clinic|doctor|hospital|pharmacy|health/i, "clinic", "business", "services, doctor profiles and appointment enquiries build trust before the first visit"],
    [/hotel|resort|guest ?house|travel|tour/i, "hotel / travel business", "standard", "rooms, packages and direct WhatsApp enquiries cut OTA commission and fill dates"],
    [/fashion|clothing|clothes|dress|saree|boutique|garments?|shoe|poshak/i, "fashion business", "shopify", "a phone-first catalogue lets customers browse and order from anywhere"],
    [/wholesale|supplier|distributor|import|export|factory|manufacturer/i, "wholesale business", "standard", "a clear catalogue and enquiry path make trade buyers trust you before the first call"],
    [/real estate|property|flat|apartment|developer/i, "real-estate business", "standard", "listings with photos and WhatsApp enquiries turn viewers into site visits"],
    [/agency|consult|lawyer|legal|account|firm/i, "agency / professional firm", "standard", "a premium presence and clear offer make clients choose you over a cheaper-looking rival"],
    [/gym|fitness|yoga|coach|training|course|school|education|tutor/i, "coaching / fitness business", "business", "programs, schedules and enquiry forms turn interest into sign-ups"],
    [/clean|laundry|repair|service|plumb|electric/i, "service business", "business", "service pages and WhatsApp booking turn Google searches into jobs"],
    [/photo|video|wedding|event/i, "photography / events business", "business", "a gallery that loads fast on phones and an enquiry path that captures dates"],
    [/pet|dog|cat|vet/i, "pet business", "business", "services and WhatsApp booking make pet owners choose you first"],
    [/shop|store|sell|product|ecommerce|e-commerce|bikri|online sell/i, "online shop", "shopify", "customers order day and night, including on WhatsApp, while you sleep"],
    [/directory|listing|portal|marketplace/i, "directory", "directory", "town pages, listings and guides built to rank and scale, like PawStay"]
  ];
  function bizMatch(text) {
    for (var i = 0; i < BIZ.length; i++) if (BIZ[i][0].test(text)) return {label:BIZ[i][1], key:BIZ[i][2], benefit:BIZ[i][3]};
    return null;
  }
  function findPkg(text) {
    var t = " " + text.toLowerCase() + " ";
    if (/directory/.test(t)) return "directory";
    if (/shopify|online store|store package/.test(t)) return "shopify";
    if (/premium/.test(t)) return "premium";
    if (/standard/.test(t)) return "standard";
    if (/seo growth|seo package/.test(t)) return "seo";
    if (/pilot/.test(t)) return "pilot";
    if (/wordpress|starter/.test(t)) return "starter";
    if (/business package|business \$100|\$100 package/.test(t)) return "business";
    return null;
  }
  function recommendKey(text, biz) {
    var t = text.toLowerCase(), ideal;
    if (/directory|listing|marketplace|portal/.test(t)) ideal = "directory";
    else if (/\b(sell|selling|products?|orders?|bikri)\b/.test(t) && /online|shop|store|website|site|whatsapp/.test(t)) ideal = "shopify";
    else if (/(already|ache|existing).*(website|site)|(website|site).*(ache|already)/.test(t) && /rank|google|traffic|seo|visitor/.test(t)) ideal = "seo";
    else {
      var pages = t.match(/(\d{1,2})\s*(page|pages|pej)/);
      if (pages) { var n = +pages[1]; ideal = n <= 1 ? "starter" : n <= 5 ? "business" : "premium"; }
      else if (/custom design|premium look|luxury|brand/.test(t)) ideal = "standard";
      else if (/one page|1 page|simple|just start|shuru/.test(t)) ideal = "starter";
      else ideal = biz ? biz.key : "standard";
    }
    if (lead.budget == null) return ideal;
    if (PACKAGES[ideal].priceNum <= lead.budget) return ideal; /* budget is a ceiling, not an upgrade */
    var ladder = ["premium","standard","business","seo","pilot","starter"];
    for (var i = 0; i < ladder.length; i++) {
      if (PACKAGES[ladder[i]].priceNum <= lead.budget) {
        if (ideal === "seo" && ladder[i] !== "seo" && lead.budget >= 75) return "seo";
        return ladder[i];
      }
    }
    return "starter";
  }
  function pkgActions(key) {
    var p = PACKAGES[key];
    return [
      {label:L("Order in chat", "Chat-ei order korun"), act:"order:" + key},
      {label:L("Open live demo ↗", "Live demo dekhun ↗"), href:p.demo, ext:true},
      {label:L("Compare packages", "Package compare korun"), act:"packages"}
    ];
  }
  function pkgDetail(key) {
    var p = PACKAGES[key]; lastPkgKey = key; window.__obsiLastPackage = key;
    var items = p.includes.map(function(i){ return "<li>" + esc(i) + "</li>"; }).join("");
    var html = L(
      "<strong>" + p.name + " — " + p.price + "</strong> · " + p.time + "<br>" + p.why +
      "<br><strong>Best for:</strong> " + p.bestFor + ".<ul>" + items + "</ul>" +
      "See it live first: <strong>" + p.demoName + "</strong>. Deposit to start, balance only on launch — price agreed in writing.",
      "<strong>" + p.name + " — " + p.price + "</strong> · somoy: " + p.time + "<br>" + p.whyBn +
      "<br><strong>Kar jonno best:</strong> " + p.bestFor + ".<ul>" + items + "</ul>" +
      "Age live dekhun: <strong>" + p.demoName + "</strong>. Deposit diye start, baki taka launch-er pore — dam likhito vabe thik kora.",
      "<strong>" + p.name + " — " + p.price + "</strong> · সময়: " + p.time + "<br>" + (p.whyBns || p.whyBn) +
      "<br>আগে লাইভ ডেমো দেখুন: <strong>" + p.demoName + "</strong>। ডিপোজিট দিয়ে শুরু, বাকি টাকা লঞ্চের পরে — দাম লিখিতভাবে ঠিক করা।");
    return {html:html, actions:pkgActions(key), strong:true};
  }
  function pkgReply(key) { return pkgDetail(key); }
  function compareReply(a, b) {
    if (a === b) b = a === "standard" ? "business" : "standard";
    var pa = PACKAGES[a], pb = PACKAGES[b];
    var pick = null;
    if (lead.budget != null && Math.max(pa.priceNum, pb.priceNum) > lead.budget)
      pick = pa.priceNum <= pb.priceNum ? a : b;
    if (!pick && lead.business) {
      var biz = bizMatch(lead.business);
      if (biz && (biz.key === a || biz.key === b)) pick = biz.key;
    }
    if (!pick) pick = (a === "standard" || b === "standard") ? "standard" : (pa.priceNum <= pb.priceNum ? a : b);
    lastPkgKey = pick; window.__obsiLastPackage = pick;
    function line(p) { return "<strong>" + p.name + " " + p.price + "</strong> (" + p.time + ") — " + p.bestFor.charAt(0).toLowerCase() + p.bestFor.slice(1) + "."; }
    var verdict = L(
      "For your situation I would pick <strong>" + PACKAGES[pick].name + "</strong>. Choose the smaller one if simple and fast is enough; choose the bigger one if you want custom design, more pages or growth setup. Open both demos on your phone and you will feel the difference.",
      "Apnar situation-e ami <strong>" + PACKAGES[pick].name + "</strong> pick korbo. Simple ar druto hole choto-ta; custom design, beshi page ba growth setup chaile boro-ta. Duita demo phone-e khule dekhlei parthokko bujhben.");
    return {html: line(pa) + "<br>" + line(pb) + "<br>" + verdict,
      actions:[{label:pa.demoName + " ↗", href:pa.demo, ext:true},
               {label:pb.demoName + " ↗", href:pb.demo, ext:true},
               {label:L("Order " + PACKAGES[pick].name, PACKAGES[pick].name + " order korun"), act:"order:" + pick}],
      strong:true};
  }
  function businessReply(text, biz) {
    var key = recommendKey(text, biz), p = PACKAGES[key];
    lastPkgKey = key; window.__obsiLastPackage = key; lead.business = biz.label;
    var html = L(
      "For a <strong>" + biz.label + "</strong>, I recommend <strong>" + p.name + " (" + p.price + ", " + p.time + ")</strong> — because " + biz.benefit + ". " + p.why +
      "<br>Open the live demo on your phone, and if it feels right I can take your order brief right here.",
      "<strong>" + biz.label + "</strong>-er jonno amar recommendation <strong>" + p.name + " (" + p.price + ", " + p.time + ")</strong> — karon " + biz.benefit + ". " + p.whyBn +
      "<br>Live demo-ta phone-e khule dekhun, valo lagle chat-ei order brief niye nicchi.");
    return {html:html, actions:pkgActions(key).concat([{label:L("Not sure — match me", "Sure na — match korun"), act:"finder"}]), strong:true};
  }

  /* ----- Order taking: brief collected in chat, confirmed by a human on WhatsApp ----- */
  function orderTitle() {
    if (!order) return "";
    if (order.kind === "audit") return L("Free Website & Business Audit ($0)", "Free Website & Business Audit ($0)");
    if (order.kind === "call") return L("Free discovery call (15–30 min)", "Free discovery call (15–30 min)");
    var p = PACKAGES[order.pkgKey]; return p.name + " — " + p.price;
  }
  function startOrder(key) {
    if (key === "audit" || key === "call") order = {kind:key, pkgKey:null, step:"business", data:{}};
    else if (key && PACKAGES[key]) { order = {kind:"package", pkgKey:key, step:"business", data:{}}; lastPkgKey = key; }
    else order = {kind:"package", pkgKey:null, step:"package", data:{}};
    if (order.step === "package") {
      botSay(L("Perfect — let me take your order brief here, it takes a minute. <strong>Which package?</strong> Not sure? I will match you.",
               "Darun — chat-ei order brief niye nicchi, ek minute lagbe. <strong>Kon package?</strong> Sure na hole ami match kore dicchi.",
               "দারুণ — চ্যাটেই অর্ডার ব্রিফ নিয়ে নিচ্ছি, এক মিনিট লাগবে। <strong>কোন প্যাকেজ?</strong>"),
        [{label:"Starter $25", act:"ordans:pkg:starter"},{label:"Pilot $50", act:"ordans:pkg:pilot"},
         {label:"Business $100", act:"ordans:pkg:business"},{label:"Standard $200", act:"ordans:pkg:standard"},
         {label:"Shopify $200", act:"ordans:pkg:shopify"},{label:"Premium $350", act:"ordans:pkg:premium"},
         {label:L("Match me first", "Age match korun"), act:"finder"}], 450);
      return;
    }
    botSay(L("Great choice — <strong>" + orderTitle() + "</strong>. I will prepare your order brief here; a human confirms the written price and deposit on WhatsApp before any work starts.<br><strong>What is your business name and type?</strong> (e.g. BrightSmile Dental, clinic in Dhaka)",
             "Darun choice — <strong>" + orderTitle() + "</strong>. Chat-ei order brief baniye dicchi; kaj shurur age manush WhatsApp-e likhito dam ar deposit confirm korbe.<br><strong>Apnar business-er naam ar type ki?</strong> (jemon: BrightSmile Dental, Dhaka-te clinic)",
             "দারুণ পছন্দ — <strong>" + orderTitle() + "</strong>। চ্যাটেই অর্ডার ব্রিফ বানিয়ে দিচ্ছি; কাজ শুরুর আগে WhatsApp-এ লিখিত দাম ও ডিপোজিট কনফার্ম করা হবে।<br><strong>আপনার ব্যবসার নাম আর ধরন কী?</strong>"), null, 450);
  }
  function orderSummary() {
    var d = order.data, p = order.pkgKey ? PACKAGES[order.pkgKey] : null;
    var rows = [[L("Order", "Order"), orderTitle()]];
    if (p) rows.push([L("Timeline", "Somoy"), p.time]);
    rows.push([L("Business", "Business"), d.business || "—"]);
    rows.push([L("Goal / need", "Goal / proyojon"), d.need || "—"]);
    rows.push([L("Contact", "Contact"), d.contact || L("share on WhatsApp", "WhatsApp-e diben")]);
    var card = '<div class="order-card"><p class="oc-tag">' + L("Your order brief", "Apnar order brief") + "</p><dl>" +
      rows.map(function(r){ return '<div class="oc-row"><dt>' + esc(r[0]) + "</dt><dd>" + esc(r[1]) + "</dd></div>"; }).join("") + "</dl></div>";
    var brief = "Hi ObsidianHQ, I would like to order via Obsi.\nPackage: " + orderTitle() +
      (p ? "\nTimeline: " + p.time : "") +
      "\nBusiness: " + (d.business || "-") + "\nGoal / need: " + (d.need || "-") +
      "\nMy contact: " + (d.contact || "-") +
      "\nPlease confirm the written price and deposit details to start.";
    var html = L("Done — here is your brief. <strong>Tap send and WhatsApp opens with it ready.</strong> Nothing is charged and no work starts until a human confirms the written price and deposit with you. Balance is only on launch.",
                 "Hoye geche — ei holo apnar brief. <strong>Send chap dile WhatsApp-e brief ready hoye khulbe.</strong> Manush likhito dam ar deposit confirm na kora porjonto kono charge nai, kaj-o shuru hobe na. Baki taka sudhu launch-er pore.",
                 "হয়ে গেছে — এই হলো আপনার ব্রিফ। <strong>Send চাপ দিলে WhatsApp-এ ব্রিফ রেডি হয়ে খুলবে।</strong> লিখিত দাম ও ডিপোজিট কনফার্ম না হওয়া পর্যন্ত কোনো চার্জ নেই।") + card;
    var actions = [
      {label:L("Send order on WhatsApp", "WhatsApp-e order pathan"), cls:"wa", ext:true, href:waLink(brief)},
      {label:L("Email the brief", "Email-e brief pathan"), ext:true, href:"mailto:hello@obsidianhq.studio?subject=" + encodeURIComponent("Order brief — " + orderTitle()) + "&body=" + encodeURIComponent(brief)},
      {label:L("Start again", "Abar shuru"), act:"order:" + (order.pkgKey || order.kind)}
    ];
    if (p) actions.splice(1, 0, {label:L("Open live demo ↗", "Live demo dekhun ↗"), href:p.demo, ext:true});
    order = null;
    botSay(html, actions, 520);
  }
  function processOrderAnswer(text) {
    var t = String(text || "").trim();
    if (/^(cancel|batil|thak|stop|na thak)$/i.test(t)) {
      order = null;
      botSay(L("No problem — order paused. Ask me anything, or tap a package when you are ready.",
               "Kono somossa nai — order thamiye dilam. Ja janar ache bolun, ready hole package choose korun."), null, 420);
      return;
    }
    if (order.step === "package") {
      var key = t.indexOf("pkg:") === 0 ? t.slice(4) : findPkg(t);
      if (!key || !PACKAGES[key]) {
        botSay(L("Which package shall I put on the brief? Tap one above, or type its name.",
                 "Kon package brief-e bosabo? Upor theke ekta tap korun, ba naam likhun."), null, 420);
        return;
      }
      order.pkgKey = key; lastPkgKey = key; order.step = "business";
      botSay(L("<strong>" + orderTitle() + "</strong> — noted. <strong>What is your business name and type?</strong>",
               "<strong>" + orderTitle() + "</strong> — note kore nilam. <strong>Business-er naam ar type ki?</strong>"), null, 450);
      return;
    }
    if (order.step === "business") {
      order.data.business = t; lead.business = t; order.step = "need";
      var q = order.kind === "audit"
        ? L("What is your current website or Facebook page link? And what worries you most — no traffic, no enquiries, slow site?",
            "Apnar ekhonkar website ba Facebook page-er link ki? Ar sobcheye boro chinta konta — traffic nai, enquiry nai, naki site slow?")
        : L("What should it do for you most? Tap one, or describe pages / products in your own words.",
            "Eta diye sobcheye beshi ki pete chan? Ekta tap korun, ba page / product niye nijer moto likhun.");
      var opts = order.kind === "audit" ? null :
        [{label:L("More enquiries", "Beshi enquiry"), act:"ordans:More enquiries (calls / WhatsApp)"},
         {label:L("Bookings", "Booking"), act:"ordans:Bookings / appointments"},
         {label:L("Online orders", "Online order"), act:"ordans:Online orders / sales"},
         {label:L("Rank on Google", "Google-e rank"), act:"ordans:Rank on Google / more traffic"}];
      botSay(q, opts, 450);
      return;
    }
    if (order.step === "need") {
      order.data.need = t; order.step = "contact";
      botSay(L("Last step — <strong>your WhatsApp number or email</strong>, so the team can confirm the written price and deposit. Type <strong>skip</strong> if you would rather share it on WhatsApp.",
               "Sesher step — <strong>apnar WhatsApp number ba email</strong>, jate team likhito dam ar deposit confirm korte pare. WhatsApp-ei dite chaile <strong>skip</strong> likhun.",
               "শেষ ধাপ — <strong>আপনার WhatsApp নম্বর বা ইমেইল</strong>, যাতে টিম লিখিত দাম ও ডিপোজিট কনফার্ম করতে পারে।"), null, 450);
      return;
    }
    if (order.step === "contact") {
      if (/^skip$/i.test(t)) { order.data.contact = ""; orderSummary(); return; }
      var digits = t.replace(/\D/g, "");
      if (/@/.test(t) || digits.length >= 7) { order.data.contact = t; orderSummary(); return; }
      botSay(L("That does not look like a WhatsApp number or email — please check it, or type <strong>skip</strong> and share it on WhatsApp instead.",
               "Eta WhatsApp number ba email mone hocche na — ektu check korun, ba <strong>skip</strong> likhe WhatsApp-ei diyen."), null, 420);
    }
  }

  var RULES = [
    {k:["assalamu","salam","hello","hey","hi obsi","good morning","good evening"], r:function(){ return {html:L(
      "Hello! I'm <strong>Obsi</strong>, ObsidianHQ's assistant. Tell me your <strong>business type and goal</strong> — more enquiries, bookings, online orders, or Google ranking — and I will recommend the exact package, show its live demo, and can take your order brief right here. Prices start from <strong>$25</strong>.",
      "Waalaikumussalam! Ami <strong>Obsi</strong>, ObsidianHQ-er assistant. Apnar <strong>business type ar goal</strong> bolun — beshi enquiry, booking, online order, naki Google ranking — ami exact package recommend kore live demo dekhiye dicchi, chaile chat-ei order brief-o niye nibo. Price start <strong>$25</strong> theke.",
      "ওয়ালাইকুমুসসালাম! আমি <strong>Obsi</strong>। আপনার <strong>ব্যবসার ধরন আর লক্ষ্য</strong> বলুন — আমি সঠিক প্যাকেজ, লাইভ ডেমো আর দাম বলে দিচ্ছি, চাইলে চ্যাটেই অর্ডার ব্রিফ নিয়ে নেব। দাম শুরু <strong>$25</strong> থেকে।"),
      actions:[{label:L("Which package for me?","Amar jonno konta?"),act:"finder"},{label:L("See prices","Price dekhun"),act:"ask:What are your prices?"},{label:L("Order in chat","Chat-e order"),act:"order:choose"}]}; }},
    {k:["free audit","audit","check my site","check my website","site check","website check"], r:function(){ return {html:L(
      "Our <strong>Free Website & Business Audit ($0)</strong> checks speed, mobile experience, SEO basics, Google presence and enquiry flow — you get your <strong>top 5 fixes in priority order within 24–48 hours</strong>. No pitch attached. I can take the brief right here.",
      "Amader <strong>Free Website & Business Audit ($0)</strong>-e speed, mobile experience, SEO basics, Google presence ar enquiry flow check kore <strong>top 5 fix, priority onujayi, 24–48 ghontay</strong> pathano hoy. Kono pitch nai. Chat-ei brief niye nicchi."),
      actions:[{label:L("Start free audit here","Chat-e free audit shuru"),act:"order:audit"},{label:"WhatsApp",cls:"wa",ext:true,href:waLink("Hi ObsidianHQ, I would like the free website & business audit ($0). My website/business is: ")}]}; }},
    {k:["discovery call","book a call","talk to a human","human","manush","kotha bol","phone number","contact number","whatsapp number","email address","jogajog"], r:function(){ return {html:L(
      "Of course — a human replies on <strong>WhatsApp +880 1581-979780 within 24 hours</strong>, or email <strong>hello@obsidianhq.studio</strong>. Prefer to talk it through? Book the <strong>free 15–30 minute discovery call</strong> and get a written quote within 24–48 hours.",
      "Obosshoi — <strong>WhatsApp +880 1581-979780</strong>-e manush <strong>24 ghontar moddhe</strong> reply dibe, ba email <strong>hello@obsidianhq.studio</strong>. Kotha bole bujhte chaile <strong>free 15–30 minute discovery call</strong> book korun, 24–48 ghontay written quote paben."),
      actions:[{label:L("Book free call here","Chat-e free call book"),act:"order:call"},{label:"WhatsApp +880 1581-979780",cls:"wa",ext:true,href:waLink("Hi ObsidianHQ, I would like to talk about my website.")},{label:"Email us",ext:true,href:"mailto:hello@obsidianhq.studio"}]}; }},
    {k:["dam beshi","too expensive","expensive","beshi dam","budget nai","budget kom","afford","price high","dam kom","kom dam","cheap","sosta"], r:function(){ return {html:L(
      "Fair question — let me make it easy. You do <strong>not</strong> pay it all upfront: <strong>deposit to start, balance only when your site is live</strong>, price agreed in writing, 14-day fix guarantee, and you own everything on final payment.<br>And you can start smaller: <strong>Starter $25</strong> or <strong>Pilot $50</strong> gets you online in 3 days, and you upgrade when it earns. Tell me your budget and I will match the honest package — no pressure either way.",
      "Thik proshno — sohoj kore boli. Sob taka age dite hoy <strong>na</strong>: <strong>deposit diye start, baki sudhu site live hole</strong>, dam likhito, 14-day fix guarantee, ar final payment-e sob apnar.<br>Choto diyeo start kora jay: <strong>Starter $25</strong> ba <strong>Pilot $50</strong>-te 3 dine online, income hole upgrade. Budget bolun, honest package match kore dicchi — kono chap nai."),
      actions:[{label:L("Starter $25 details","Starter $25 details"),act:"ask:WordPress Starter details"},{label:L("Pilot $50 details","Pilot $50 details"),act:"ask:Pilot details"},{label:L("Free audit first","Age free audit"),act:"order:audit"}]}; }},
    {k:["discount","offer ache","kom hobe","price kom","less price","negotiable","bargain"], r:function(){ return {html:L(
      "Our prices are already public and fixed in writing — the same for everyone, no secret discounts and no inflated quote to bargain down from. The honest way to pay less is a <strong>smaller package</strong>: Starter is <strong>$25</strong>, Pilot <strong>$50</strong>, and both are live in 3 days. Want me to match one to your budget?",
      "Amader price sobar jonno public ar likhito vabe fixed — lukano discount nai, bargain korar jonno bariye bola dam-o nai. Kom khoroch er honest upay holo <strong>choto package</strong>: Starter <strong>$25</strong>, Pilot <strong>$50</strong>, duita-i 3 dine live. Budget onujayi match kore dibo?"),
      actions:[{label:L("Match my budget","Budget match korun"),act:"finder"},{label:L("See all prices","Sob price dekhun"),act:"ask:What are your prices?"}]}; }},
    {k:["onno jaygay","cheaper elsewhere","other agency","onno agency","fiverr","upwork","kom e pabo","elsewhere"], r:function(){ return {html:L(
      "You may well find cheaper — please compare these before deciding: a <strong>live demo</strong> you can open on your phone, <strong>mobile-first and tested on real phones</strong>, <strong>price agreed in writing</strong>, <strong>deposit only, balance on launch</strong>, <strong>14-day fix guarantee</strong>, and <strong>you own the site</strong> on final payment. Open our demo and judge the standard yourself.",
      "Kom-e petei paren — siddhanto neyar age egulo compare korun: phone-e khola jay emon <strong>live demo</strong>, <strong>mobile-first, asol phone-e test kora</strong>, <strong>likhito dam</strong>, <strong>sudhu deposit, baki launch-e</strong>, <strong>14-day fix guarantee</strong>, ar <strong>site-er malik apni</strong>. Demo khule standard nijei judge korun."),
      actions:[{label:L("Open Standard demo ↗","Standard demo dekhun ↗"),ext:true,href:PACKAGES.standard.demo},{label:L("Free audit — compare us","Free audit — compare korun"),act:"order:audit"}]}; }},
    {k:["facebook page ache","facebook ache","page diyei","website lagbe ken","why website","need a website why","facebook enough"], r:function(){ return {html:L(
      "A Facebook page rents you reach — the algorithm decides who sees you, and customers searching Google never find you. <strong>Your website is the address you own</strong>: found on Google, open day and night, taking WhatsApp enquiries while you sleep, and making you look like the serious choice. Start from <strong>$25</strong> and keep the page too — they work together.",
      "Facebook page-e reach vara nite hoy — algorithm thik kore ke dekhbe, ar Google-e khujle customer apnake pabe na. <strong>Website holo apnar nijer thikana</strong>: Google-e paoa jay, din-raat khola, ghumer moddheo WhatsApp enquiry ashe, ar apnake serious choice mone hoy. <strong>$25</strong> theke start korun, page-o thakuk — duita milei kaj kore."),
      actions:[{label:L("Starter $25 details","Starter $25 details"),act:"ask:WordPress Starter details"},{label:L("Which package for me?","Amar jonno konta?"),act:"finder"}]}; }},
    {k:["guarantee","rank hobe","sales hobe","result guarantee","first page","number one","#1 hobe"], r:function(){ return {html:L(
      "Honest answer: <strong>no one can guarantee</strong> a Google position or sales, and you should be careful with anyone who does. What we show instead is real: our client <strong>PawStay ranks #2</strong> for “dog nail trimming cost UK” and <strong>#4</strong> for “dog boarding cost UK” (Dec 2026), across 597 towns. Your build includes SEO basics, Google Business setup and an enquiry flow — the things that give ranking and sales their best chance.",
      "Honest uttor: Google position ba sales <strong>keu guarantee korte pare na</strong> — keu korle sabdhan. Amra dekhiye di asol ta: amader client <strong>PawStay #2</strong> “dog nail trimming cost UK”-te ar <strong>#4</strong> “dog boarding cost UK”-te (Dec 2026), 597 town jure. Apnar build-e SEO basics, Google Business ar enquiry flow thakbe — ranking ar sales-er sera sujog egulo-i dey."),
      actions:[{label:"PawStay ↗",ext:true,href:"https://pawstay.me"},{label:L("SEO Growth $75","SEO Growth $75"),act:"ask:SEO Growth details"}]}; }},
    {k:["trust","scam","bissas","voy","advance dite","advance payment","fraud","real kina","legit"], r:function(){ return {html:L(
      "That caution is exactly right — so check us before paying anything: open the <strong>live demos</strong>, visit our live client sites <strong>PawStay</strong> and <strong>HomeWatt</strong>, or start with the <strong>free audit ($0)</strong>. When you do start, it is <strong>deposit only, balance after you see your site live</strong>, with the price agreed in writing first.",
      "Ei sabdhanota-i thik — tai taka deyar age check korun: <strong>live demo</strong> khulun, live client site <strong>PawStay</strong> ar <strong>HomeWatt</strong> dekhun, ba <strong>free audit ($0)</strong> diye start korun. Start korleo <strong>sudhu deposit, baki site live dekhar pore</strong>, dam age likhito."),
      actions:[{label:L("Show live demos","Live demo dekhun"),act:"ask:Show live demos"},{label:L("Free audit first","Age free audit"),act:"order:audit"}]}; }},
    {k:["vabbo","bhabbo","think about","pore janabo","later","ekhon na","not now","time lagbe","decision"], r:function(){ return {html:L(
      "Take your time — no pressure from me. Two free things while you decide: open a <strong>live demo</strong> on your phone, and get the <strong>free audit</strong> so you decide with facts. When you are ready, message WhatsApp and we pick up exactly here.",
      "Somoy nin — amar dik theke kono chap nai. Siddhanter majhe duita free jinish: phone-e <strong>live demo</strong> dekhun, ar <strong>free audit</strong> niye fact jene siddhanto nin. Ready hole WhatsApp-e message dile ekhan thekei shuru hobe."),
      actions:[{label:L("Open a demo ↗","Demo dekhun ↗"),ext:true,href:PACKAGES.standard.demo},{label:L("Free audit","Free audit"),act:"order:audit"},{label:"WhatsApp",cls:"wa",ext:true,href:waLink("Hi ObsidianHQ, I am thinking about a website and would like to keep in touch.")}]}; }},
    {k:["why obsidian","why choose","keno apnara","ken kinbo","special ki","different","best agency"], r:function(){ return {html:L(
      "Three reasons clients choose us: <strong>proof you can click</strong> — PawStay (597 towns, 6,945 listings, ranking on Google) and HomeWatt (550 town pages, 361 guides), plus a live demo on every package. <strong>Price in writing</strong> — deposit to start, balance only on launch, 14-day fix guarantee. <strong>Built for phones</strong> — mobile-first, tested on real phones, WhatsApp enquiry path included. And you own everything on final payment.",
      "Client-ra tin karone amader choose kore: <strong>click kore dekha proof</strong> — PawStay (597 town, 6,945 listing, Google-e rank) ar HomeWatt (550 town page, 361 guide), prottek package-e live demo. <strong>Likhito dam</strong> — deposit diye start, baki launch-e, 14-day fix guarantee. <strong>Phone-er jonno banano</strong> — mobile-first, asol phone-e test, WhatsApp enquiry path soho. Final payment-e sob apnar."),
      actions:[{label:L("Show live demos","Live demo dekhun"),act:"ask:Show live demos"},{label:L("Which package for me?","Amar jonno konta?"),act:"finder"}]}; }},
    {k:["price","cost","koto","dam","charge","budget","taka","dollar","package gulo","all package","price list","rate"], r:function(){ return {html:L(
      "Every price is public — nothing hidden until a meeting:<br>• WordPress Starter <strong>$25</strong> · Pilot <strong>$50</strong><br>• SEO Growth <strong>$75</strong> one-time · Business <strong>$100</strong><br>• Standard <strong>$200</strong> · Shopify Store <strong>$200</strong><br>• Premium <strong>$350</strong> · Directory <strong>from $500</strong><br>Deposit to start, balance only on launch. Tell me your business and budget, and I will recommend the exact one.",
      "Sob price public — meeting porjonto lukano kichu nai:<br>• WordPress Starter <strong>$25</strong> · Pilot <strong>$50</strong><br>• SEO Growth <strong>$75</strong> one-time · Business <strong>$100</strong><br>• Standard <strong>$200</strong> · Shopify Store <strong>$200</strong><br>• Premium <strong>$350</strong> · Directory <strong>from $500</strong><br>Deposit diye start, baki launch-er pore. Business ar budget bolun, exact package bole dicchi.",
      "সব দাম পাবলিক — লুকানো কিছু নেই:<br>• WordPress Starter <strong>$25</strong> · Pilot <strong>$50</strong><br>• SEO Growth <strong>$75</strong> · Business <strong>$100</strong><br>• Standard <strong>$200</strong> · Shopify <strong>$200</strong><br>• Premium <strong>$350</strong> · Directory <strong>from $500</strong><br>ডিপোজিট দিয়ে শুরু, বাকি লঞ্চের পরে।"),
      actions:[{label:L("Find my package","Amar package khujun"),act:"finder"},{label:L("Compare all + demos","Sob compare + demo"),act:"packages"},{label:L("Order in chat","Chat-e order"),act:"order:choose"}]}; }},
    {k:["how long","kotodin","delivery time","kobe pabo","somoy lagbe","deadline","urgent","druto lagbe","kalke lagbe","fast delivery"], r:function(){ return {html:L(
      "Starter and Pilot: <strong>3 days</strong>. Standard: <strong>6 days</strong>. Premium: <strong>10 days</strong>. Business, Shopify, SEO and Directory timelines are agreed in writing before we start. You approve the homepage design first — your name, products, colours — then we build. Need it urgently? Tell me the date and I will put it on your order brief for confirmation.",
      "Starter ar Pilot: <strong>3 din</strong>. Standard: <strong>6 din</strong>. Premium: <strong>10 din</strong>. Business, Shopify, SEO ar Directory-r somoy start-er age likhito thik kora hoy. Homepage design age apni approve korben — apnar naam, product, colour — tarpor build. Urgent lagle date bolun, order brief-e bosiye confirm koriye dicchi."),
      actions:[{label:L("Order in chat","Chat-e order"),act:"order:choose"},{label:L("Find my package","Amar package khujun"),act:"finder"}]}; }},
    {k:["demo","example","sample","portfolio","kaj dek","live site","show me","dekhao","previous work"], r:function(){ return {html:L(
      "Open these on your phone — real work, not screenshots:<br>• <strong>PawStay</strong> — live client directory, 597 towns, ranking on Google<br>• <strong>HomeWatt</strong> — live client, 550 town pages, 361 guides<br>• <strong>Albatross London</strong> (Pilot) · <strong>Jeju Sky Shop</strong> (Standard)<br>• <strong>BrightSmile Dental</strong> (Business) · <strong>Jamdani Atelier</strong> (Premium)<br>• <strong>Velvet Chair Salon</strong> (Starter) · <strong>Shuddho Care</strong> (Shopify store)",
      "Phone-e khule dekhun — asol kaj, screenshot na:<br>• <strong>PawStay</strong> — live client directory, 597 town, Google-e rank<br>• <strong>HomeWatt</strong> — live client, 550 town page, 361 guide<br>• <strong>Albatross London</strong> (Pilot) · <strong>Jeju Sky Shop</strong> (Standard)<br>• <strong>BrightSmile Dental</strong> (Business) · <strong>Jamdani Atelier</strong> (Premium)<br>• <strong>Velvet Chair Salon</strong> (Starter) · <strong>Shuddho Care</strong> (Shopify store)"),
      actions:[{label:"PawStay ↗",ext:true,href:"https://pawstay.me"},{label:"Standard demo ↗",ext:true,href:PACKAGES.standard.demo},{label:"Starter demo ↗",ext:true,href:PACKAGES.starter.demo},{label:L("All work","Sob kaj"),act:"work"}]}; }},
    {k:["seo","google e rank","rank","traffic","search e ashe na","visitor nai","google business"], r:function(){ return {html:L(
      "Our client <strong>PawStay</strong> ranks on Google — <strong>#2</strong> for “dog nail trimming cost UK”, <strong>#4</strong> for “dog boarding cost UK” (observed Dec 2026). We never guarantee rankings; we show real ones. Already have a website? <strong>SEO Growth ($75 one-time)</strong> fixes on-page SEO for up to 10 pages, structured data, speed and Google Business. No website yet? Standard and Premium include basic SEO + Google Business from day one.",
      "Amader client <strong>PawStay</strong> Google-e rank kore — “dog nail trimming cost UK” <strong>#2</strong>, “dog boarding cost UK” <strong>#4</strong> (Dec 2026-e dekha). Ranking guarantee kori na, asol ta dekhiye di. Website ache? <strong>SEO Growth ($75 one-time)</strong>-e 10 page porjonto on-page SEO, structured data, speed ar Google Business fix hoy. Website nai? Standard ar Premium-e prothom din thekei basic SEO + Google Business thake."),
      actions:pkgActions("seo")}; }},
    {k:["payment","pay","deposit","advance","bkash","nagad","card","installment","kisti","pay korbo","taka dibo"], r:function(){ return {html:L(
      "Simple and safe: <strong>deposit to start, balance only when your site launches</strong> — never full payment before you have seen it live. The price is agreed in writing before we start, and after launch you get a <strong>14-day fix guarantee</strong>. The exact payment method for your country is confirmed with you on WhatsApp before anything is paid.",
      "Sohoj ar safe: <strong>deposit diye start, baki taka sudhu site launch hole</strong> — live na dekhe full payment kokhonoi na. Dam start-er age likhito, launch-er por <strong>14-day fix guarantee</strong>. Apnar desher payment method taka deyar age WhatsApp-e confirm kore newa hoy."),
      actions:[{label:L("Order in chat","Chat-e order"),act:"order:choose"},{label:L("Ask on WhatsApp","WhatsApp-e jigges korun"),cls:"wa",ext:true,href:waLink("Hi ObsidianHQ, I have a question about payment for a website.")}]}; }},
    {k:["refund","money back","taka ferot"], r:function(){ return {html:L(
      "Payment terms — including what happens if plans change — are agreed <strong>in writing before we start</strong>, so there are no surprises either way. The structure already protects you: deposit only to start, balance only after launch, and a 14-day fix guarantee. A human will confirm the exact terms for your package on WhatsApp before you pay anything.",
      "Plan bodle gele ki hobe soho payment terms <strong>start-er age likhito</strong> thik kora hoy, jate kono surprise na thake. Structure-tai apnake protect kore: sudhu deposit diye start, baki launch-er pore, 14-day fix guarantee. Taka deyar age manush WhatsApp-e apnar package-er exact terms confirm korbe."),
      actions:[{label:L("Confirm on WhatsApp","WhatsApp-e confirm korun"),cls:"wa",ext:true,href:waLink("Hi ObsidianHQ, please confirm payment terms for my package before I start.")}]}; }},
    {k:["own","ownership","domain","hosting","lock in","malik","domain included","hosting included"], r:function(){ return {html:L(
      "Yes — <strong>on final payment you own the site, its content and your accounts</strong> completely. No lock-in, no hostage situations. Exactly what is included for domain and hosting in your package is confirmed in writing before we start, so you know before you pay.",
      "Hya — <strong>final payment-er por site, content ar account sob apnar</strong>. Kono lock-in nai. Apnar package-e domain ar hosting-e ki ki included, start-er age likhito confirm kora hoy — taka deyar agei janben."),
      actions:[{label:L("See packages","Package dekhun"),act:"packages"},{label:L("Ask on WhatsApp","WhatsApp-e jigges korun"),cls:"wa",ext:true,href:waLink("Hi ObsidianHQ, what is included for domain and hosting in my package?")}]}; }},
    {k:["mobile","phone e","responsive","phone friendly"], r:function(){ return {html:L(
      "Every build is <strong>mobile-first and tested on real phones</strong> — every button, form and WhatsApp link checked by hand before launch, because most of your customers will meet you on a phone. Open any demo on your phone and test it as a customer would.",
      "Prottek build <strong>mobile-first, asol phone-e test kora</strong> — launch-er age prottek button, form ar WhatsApp link haate check kora hoy, karon besirbhag customer phone-ei asbe. Jekono demo phone-e khule customer hishebe test korun."),
      actions:[{label:L("Open a demo on your phone ↗","Phone-e demo khulun ↗"),ext:true,href:PACKAGES.standard.demo}]}; }},
    {k:["revision","change kor","edit","update kor","support","maintenance","after launch","launch er por"], r:function(){ return {html:L(
      "Starter includes <strong>1 revision</strong>, Standard <strong>3 revisions</strong>, and every package gets a <strong>14-day fix guarantee</strong> after launch — anything broken or not matching what we agreed, fixed free. Premium adds <strong>30 days of support</strong>. Anything beyond that is scoped and priced in writing before it starts, never a surprise bill.",
      "Starter-e <strong>1 revision</strong>, Standard-e <strong>3 revision</strong>, ar prottek package-e launch-er por <strong>14-day fix guarantee</strong> — bhanga ba agreement-er baire kichu thakle free fix. Premium-e aro <strong>30 din support</strong>. Er baire kichu lagle start-er age likhito scope ar dam — surprise bill kokhonoi na."),
      actions:[{label:L("Premium details","Premium details"),act:"ask:Premium details"},{label:L("See packages","Package dekhun"),act:"packages"}]}; }},
    {k:["content","logo","photo","lekha","text likhe","copywriting","image diben"], r:function(){ return {html:L(
      "Bring what you have — logo, photos, text, product list — and we build around it. Exactly what content help is included in your package is confirmed in writing before we start, so scope is clear before you pay. Tell me your business type and I will recommend the package and note your content needs on the order brief.",
      "Ja ache niye asun — logo, photo, lekha, product list — seta diyei build hobe. Apnar package-e content help ki ki included, start-er age likhito confirm kora hoy. Business type bolun, package recommend kore order brief-e content-er proyojon note kore dicchi."),
      actions:[{label:L("Which package for me?","Amar jonno konta?"),act:"finder"},{label:L("Order in chat","Chat-e order"),act:"order:choose"}]}; }},
    {k:["redesign","old website","existing website","site ache","website ache","update my site","notun kore"], r:function(){ return {html:L(
      "Two honest paths: if the site is basically fine but invisible, <strong>SEO Growth ($75)</strong> fixes up to 10 pages, speed, structured data and Google Business. If it looks dated or does not bring enquiries, a rebuild on <strong>Standard ($200, custom design)</strong> usually pays for itself in trust. Start with the <strong>free audit</strong> and decide with facts — top 5 fixes in 24–48 hours, $0.",
      "Duita honest path: site thik ache kintu khuje paoa jay na hole <strong>SEO Growth ($75)</strong>-e 10 page, speed, structured data ar Google Business fix hoy. Dekhte purano ba enquiry na ashle <strong>Standard ($200, custom design)</strong>-e rebuild korlei trust-e dam uthe ashe. <strong>Free audit</strong> diye fact jene siddhanto nin — 24–48 ghontay top 5 fix, $0."),
      actions:[{label:L("Free audit first","Age free audit"),act:"order:audit"},{label:L("Standard details","Standard details"),act:"ask:Standard details"}]}; }},
    {k:["web app","software","dashboard","booking system","calculator","custom system","app banate","erp","crm"], r:function(){ return {html:L(
      "Yes — we build <strong>web apps and software</strong>: calculators, dashboards, booking tools and custom systems built around how your business actually works. Those are <strong>priced by scope</strong> after a free 15–30 minute discovery call, with a written quote in 24–48 hours. I can take the brief here.",
      "Hya — amra <strong>web app ar software</strong> banai: calculator, dashboard, booking tool ar custom system, apnar business jemon chole temon kore. Egulo <strong>scope onujayi price</strong> — free 15–30 minute discovery call-er por 24–48 ghontay written quote. Chat-ei brief niye nicchi."),
      actions:[{label:L("Book free discovery call","Free discovery call book"),act:"order:call"},{label:"WhatsApp",cls:"wa",ext:true,href:waLink("Hi ObsidianHQ, I need a web app / software. My idea is: ")}]}; }},
    {k:["where are you","location","kothay","office","dhaka","bangladesh","country","remote"], r:function(){ return {html:L(
      "We are a studio in <strong>Dhaka, working worldwide</strong> — fully remote and async-friendly across time zones. WhatsApp is fastest, replies within 24 hours, in your language.",
      "Amra <strong>Dhaka-r studio, worldwide kaj kori</strong> — fully remote, time zone jekhanei hok async-friendly. WhatsApp sobcheye druto, 24 ghontar moddhe reply, apnar bhashay."),
      actions:[{label:"WhatsApp +880 1581-979780",cls:"wa",ext:true,href:waLink("Hi ObsidianHQ, I would like to discuss my website.")}]}; }},
    {k:["process","how does it work","kivabe kaj","steps","procedure","start kivabe"], r:function(){ return {html:L(
      "Four clear steps: <strong>1) Discover</strong> — your business, customers, and price in writing. <strong>2) Design</strong> — homepage preview with your name, products and colours; you approve first. <strong>3) Build</strong> — mobile-first, tested on real phones. <strong>4) Launch & Grow</strong> — search tools connected, plain-language handover. Starter/Pilot live day 3, Standard day 6, Premium day 10.",
      "Char-ta clear step: <strong>1) Discover</strong> — business, customer ar likhito dam. <strong>2) Design</strong> — apnar naam, product, colour diye homepage preview; age apni approve korben. <strong>3) Build</strong> — mobile-first, asol phone-e test. <strong>4) Launch & Grow</strong> — search tool connected, sohoj bhashay handover. Starter/Pilot day 3, Standard day 6, Premium day 10."),
      actions:[{label:L("Find my package","Amar package khujun"),act:"finder"},{label:L("Free discovery call","Free discovery call"),act:"order:call"}]}; }},
    {k:["which package","konta best","konta nibo","recommend","suggest","bujhina","confused","not sure","help me choose","amar jonno konta","choose"], r:function(){ return {finder:true}; }},
    {k:["website lagbe","website chai","need a website","want a website","website banate","online jete chai"], r:function(){ return {html:L(
      "Perfect — let me match you properly instead of guessing. <strong>What kind of business is it, and what should the website bring you</strong> — enquiries, bookings, online orders, or Google ranking? Tap the closest, or answer the 3 quick questions.",
      "Darun — andaje na bole thik moto match kori. <strong>Business-ta ki dhoroner, ar website diye ki pete chan</strong> — enquiry, booking, online order, naki Google ranking? Kacher-ta tap korun, ba 3-ta choto question-er uttor din.",
      "দারুণ — আন্দাজে না বলে ঠিকমতো ম্যাচ করি। <strong>ব্যবসাটা কী ধরনের, আর ওয়েবসাইট দিয়ে কী পেতে চান</strong> — এনকোয়ারি, বুকিং, অনলাইন অর্ডার, নাকি Google র‍্যাংকিং? কাছেরটা ট্যাপ করুন, বা ৩টা ছোট প্রশ্নের উত্তর দিন।"),
      actions:[{label:L("Restaurant / salon / clinic","Restaurant / salon / clinic"),act:"ask:I run a restaurant and need more bookings"},
               {label:L("I sell products","Product bikri kori"),act:"ask:I sell products online and need a store"},
               {label:L("Services / agency","Service / agency"),act:"ask:I run a service agency and need enquiries"},
               {label:L("3 quick questions","3-ta choto question"),act:"finder"}]}; }},
    {k:["thank","dhonnobad","great","nice","bhalo laglo","valo laglo","awesome"], r:function(){ return {html:L(
      "You are welcome! If you are ready, I can take your <strong>order brief right here</strong> in a minute — or open a demo first and decide with your own eyes.",
      "Apnakeo dhonnobad! Ready hole ek minute-e chat-ei <strong>order brief</strong> niye nicchi — ba age demo khule nijer chokhe dekhe siddhanto nin."),
      actions:[{label:L("Order in chat","Chat-e order"),act:"order:choose"},{label:L("Show demos","Demo dekhun"),act:"ask:Show live demos"}]}; }}
  ];

  function localAnswer(text) {
    currentLang = detectLang(text);
    renderChips(currentLang);
    remember(text);
    if (OTHER_LANGS[currentLang]) return otherLangReply(text);
    var probe = text;
    if (currentLang === "bns") {
      var bridge = [["দাম|কত|প্রাইস"," price koto dam"],["অর্ডার|কিনতে|নিতে চাই"," order korte chai"],
        ["ডেমো|দেখাও"," demo dekhao"],["ওয়েবসাইট|সাইট"," website"],["লাগবে|চাই"," lagbe chai"],
        ["দোকান|বিক্রি"," shop sell"],["রেস্টুরেন্ট"," restaurant"],["সেলুন"," salon"],["ক্লিনিক|ডেন্টাল"," clinic dental"],
        ["ছাড়|ডিসকাউন্ট"," discount"],["বেশি"," dam beshi"],["ফেসবুক"," facebook page ache"],
        ["গ্যারান্টি"," guarantee"],["সময়|কতদিন"," kotodin somoy"],["পেমেন্ট|ডিপোজিট|বিকাশ"," payment deposit bkash"],
        ["অডিট"," free audit"],["কোনটা"," konta best"]];
      bridge.forEach(function(pair){ if (new RegExp(pair[0]).test(text)) probe += pair[1]; });
    }
    var t = " " + probe.toLowerCase() + " ";
    var named = findPkg(probe);
    var orderIntent = /\b(order|buy|hire|kinbo|nibo|start kor|start korte|get started|sign up|book kor)\b/.test(t) || /order korte chai|order korbo|start korte chai|kinte chai|nite chai/.test(t);
    if (orderIntent && !/free audit|discovery/.test(t)) return {order: named || lastPkgKey || "choose", strong:true};
    if (/\bvs\b|versus|difference|parthokko|compare|kontar cheye/.test(t)) {
      var found = [];
      ["starter","pilot","seo","business","standard","shopify","premium","directory"].forEach(function(k){
        if (findPkg(" " + k + " ") && t.indexOf(k) !== -1) found.push(k);
      });
      if (t.indexOf("business") !== -1 && found.indexOf("business") === -1) found.push("business");
      if (found.length >= 2) return compareReply(found[0], found[1]);
      if (found.length === 1) return compareReply(found[0], found[0] === "standard" ? "business" : "standard");
      return compareReply(lastPkgKey || "business", "standard");
    }
    if (named && /detail|details|price|koto|dam|time|somoy|demo|include|ki ki|feature|about|bolo|janau|jante/.test(t)) return pkgDetail(named);
    if (named && text.trim().split(/\s+/).length <= 4) return pkgDetail(named);
    if (lastPkgKey && /eta koto|etar dam|how much is it|this one|eta nibo|etar demo|demo dao|aro bolo|details bolo|eta ki|seta/.test(t)) return pkgDetail(lastPkgKey);
    if (/\b(price|koto|dam|cost|rate)\b/.test(t) && !/beshi|expensive|discount|kom hobe|cheaper/.test(t)) {
      for (var ri = 0; ri < RULES.length; ri++) if (RULES[ri].k.indexOf("price") !== -1) { var pr = RULES[ri].r(); pr.strong = true; return pr; }
    }
    var biz = bizMatch(probe);
    var specific = /price|koto|dam|discount|expensive|beshi|demo|audit|payment|deposit|guarantee|refund|domain|hosting|revision|support/.test(t);
    if (biz && !specific) return businessReply(probe, biz);
    var best = null, bestScore = 0;
    RULES.forEach(function(rule){
      var score = 0;
      rule.k.forEach(function(k){ if (t.indexOf(k) !== -1) score += k.length; });
      if (score > bestScore) { bestScore = score; best = rule; }
    });
    if (best) {
      var out = best.r();
      out.strong = true;
      return out;
    }
    if (biz) return businessReply(probe, biz);
    return { html: L(
        "I want to give you an exact answer, not a guess. A human on WhatsApp will confirm within 24 hours — and meanwhile, tell me your <strong>business type and goal</strong> and I will recommend the right package with its price and live demo.",
        "Andaje uttor dite chai na, exact-tai dite chai. WhatsApp-e manush 24 ghontar moddhe confirm korbe — tar age <strong>business type ar goal</strong> bolun, sothik package, dam ar live demo bole dicchi.",
        "আন্দাজে উত্তর দিতে চাই না, সঠিকটাই দিতে চাই। WhatsApp-এ মানুষ ২৪ ঘণ্টার মধ্যে কনফার্ম করবে — তার আগে <strong>ব্যবসার ধরন আর লক্ষ্য</strong> বলুন, সঠিক প্যাকেজ, দাম আর লাইভ ডেমো বলে দিচ্ছি।"),
      actions:[{label:L("Find my package","Amar package khujun"),act:"finder"},
               {label:L("See prices","Price dekhun"),act:"ask:What are your prices?"},
               {label:L("Order in chat","Chat-e order"),act:"order:choose"},
               {label:L("WhatsApp a human","WhatsApp-e manush"),cls:"wa",ext:true,href:waLink("Hi ObsidianHQ, my question is: " + text)}] };
  }

  /* Chat package finder — same 3 questions, inside the chat */
  var FINDER_BN = [
    {q:"Sobcheye beshi ki dorkar?", sub:"Kacher-ta choose korun — vul uttor nai.", opts:["Beshi enquiry","Online-e product bikri","Google-e rank","Directory / onek listing"]},
    {q:"Koto boro hote hobe?", sub:"Choto diye start, ba boro howar jayga rekhe.", opts:["Sudhu simple start","Proper business site","Boro, growth-er jayga soho"]},
    {q:"Kon budget-ta comfortable?", sub:"Prottek price start-er age likhito thik kora hoy.", opts:["$60-er niche","$75 – $200","$200 – $350","$500+"]}
  ];
  var FINDER_BNS = [
    {q:"সবচেয়ে বেশি কী দরকার?", sub:"কাছেরটা বেছে নিন — ভুল উত্তর নেই।", opts:["বেশি এনকোয়ারি","অনলাইনে প্রোডাক্ট বিক্রি","Google-এ র‍্যাংক","ডিরেক্টরি / অনেক লিস্টিং"]},
    {q:"কত বড় হতে হবে?", sub:"ছোট দিয়ে শুরু, বা বড় হওয়ার জায়গা রেখে।", opts:["শুধু সিম্পল শুরু","প্রপার বিজনেস সাইট","বড়, গ্রোথের জায়গা সহ"]},
    {q:"কোন বাজেটটা আরামদায়ক?", sub:"প্রতিটি দাম শুরুর আগে লিখিতভাবে ঠিক করা হয়।", opts:["$60-এর নিচে","$75 – $200","$200 – $350","$500+"]}
  ];
  function startChatFinder() {
    chatFinder = {step:0, scores:{}, answers:[]};
    botSay(L("Perfect — 3 quick questions, then your exact package, price and live demo.",
             "Darun — 3-ta choto question, tarpor apnar exact package, dam ar live demo.",
             "দারুণ — ৩টা ছোট প্রশ্ন, তারপর আপনার সঠিক প্যাকেজ, দাম আর লাইভ ডেমো।"), null, 350);
    setTimeout(chatFinderAsk, 950);
  }
  function chatFinderAsk() {
    var item = QUESTIONS[chatFinder.step];
    var loc = currentLang === "bns" ? FINDER_BNS[chatFinder.step] : (currentLang === "bn" ? FINDER_BN[chatFinder.step] : null);
    var actions = item.opts.map(function(o,i){ return {label: loc ? loc.opts[i] : o.label, act:"cf:" + i}; });
    botSay("<strong>" + esc(loc ? loc.q : item.q) + "</strong><br><span style=\"color:#6f6450\">" + esc(loc ? loc.sub : item.sub) + "</span>", actions, 420);
  }
  function chatFinderPick(i) {
    var o = QUESTIONS[chatFinder.step].opts[i];
    chatFinder.answers.push(o.label);
    Object.keys(o.score).forEach(function(k){ chatFinder.scores[k] = (chatFinder.scores[k]||0) + o.score[k]; });
    chatFinder.step++;
    if (chatFinder.step < QUESTIONS.length) { chatFinderAsk(); return; }
    var best = "standard", bs = -1;
    Object.keys(PACKAGES).forEach(function(k){ var s = chatFinder.scores[k]||0; if (s > bs) { bs = s; best = k; } });
    var p = PACKAGES[best]; window.__obsiLastPackage = best;
    var done = chatFinder; chatFinder = null;
    lastPkgKey = best;
    botSay(L("Your best match: <strong>" + p.name + " — " + p.price + "</strong> (" + p.time + ").<br>" + p.why + "<br>Deposit to start, balance only on launch, price in writing. Open the demo — if it feels right, I will take your order brief here in a minute.",
            "Apnar best match: <strong>" + p.name + " — " + p.price + "</strong> (" + p.time + ").<br>" + p.whyBn + "<br>Deposit diye start, baki launch-e, dam likhito. Demo khulun — valo lagle ek minute-e chat-ei order brief niye nicchi."),
      [{label:L("Order in chat","Chat-e order korun"),act:"order:" + best},
       {label:L("Open live demo ↗","Live demo dekhun ↗"),ext:true,href:p.demo},
       {label:L("Compare all","Sob compare korun"),act:"packages"}], 520);
  }
  msgs.addEventListener("click", function(e){
    var b = e.target.closest("[data-act^='cf:']");
    if (b && chatFinder) chatFinderPick(+b.getAttribute("data-act").slice(3));
  });

  function handleOut(out) {
    if (!out) return;
    if (out.finder) startChatFinder();
    else if (out.order) startOrder(out.order);
    else botSay(out.html, out.actions);
  }
  function ask(text) {
    text = String(text || "").trim(); if (!text) return;
    addMsg(esc(text), "me"); history.push({role:"user", content:text});
    if (order) { processOrderAnswer(text); return; }
    var local = localAnswer(text);
    if (local.strong || local.finder || local.order) { handleOut(local); return; }
    var endpoint = window.OBSIDIAN_CHAT_ENDPOINT;
    if (endpoint) {
      /* Gemini via your free server-side proxy — key never lives in this page.
         Obsi's trained knowledge + sales method travel with every message. */
      var ctrl = ("AbortController" in window) ? new AbortController() : null;
      var timer = ctrl ? setTimeout(function(){ ctrl.abort(); }, 12000) : null;
      fetch(endpoint, {method:"POST", headers:{"Content-Type":"application/json"},
        body: JSON.stringify({message:text, history:history.slice(-10), knowledge:KNOWLEDGE,
          context:{language:currentLang, lastPackage:lastPkgKey, lead:lead}}),
        signal: ctrl ? ctrl.signal : undefined})
        .then(function(r){ if (!r.ok) throw new Error(r.status); return r.json(); })
        .then(function(data){
          if (timer) clearTimeout(timer);
          if (data && data.reply) botSay(esc(data.reply).replace(/\n/g,"<br>"),
            [{label:OTHER_LANGS[currentLang] ? OTHER_LANGS[currentLang].aOrder : L("Order in chat","Chat-e order"),act:"order:" + (lastPkgKey || "choose")},
             {label:OTHER_LANGS[currentLang] ? OTHER_LANGS[currentLang].aHuman : L("WhatsApp a human","WhatsApp-e manush"),cls:"wa",ext:true,href:waLink("Hi ObsidianHQ, I was chatting with Obsi about: " + text)}], 250);
          else throw new Error("empty");
        })
        .catch(function(){ handleOut(local); });
      return;
    }
    handleOut(local);
  }

  form.addEventListener("submit", function(e){ e.preventDefault(); var v = input.value; input.value = ""; ask(v); });

  function openPanel() {
    panel.classList.add("open"); panel.setAttribute("aria-hidden","false");
    launcher.setAttribute("aria-expanded","true"); launcher.style.display = "none";
    if (!opened) {
      opened = true;
      botSay("Hello, I'm <strong>Obsi</strong>. Prices from <strong>$25</strong>, a live demo on every package, and I can <strong>take your order brief right here</strong>.<br>What business are you building?",
        [{label:"Which package for me?",act:"finder"},{label:"How much does a website cost?",act:"ask:How much does a website cost?"},{label:"I want to order",act:"order:choose"},{label:"What is the free audit?",act:"ask:What is the free audit?"}], 300);
    }
    setTimeout(function(){ if (window.innerWidth > 760) input.focus(); }, 380);
  }
  function closePanel() {
    panel.classList.remove("open"); panel.setAttribute("aria-hidden","true");
    launcher.setAttribute("aria-expanded","false"); launcher.style.display = "";
    if ("speechSynthesis" in window) window.speechSynthesis.cancel();
  }
  launcher.addEventListener("click", openPanel);
  document.getElementById("obsiClose").addEventListener("click", closePanel);
  document.addEventListener("keydown", function(e){ if (e.key === "Escape" && panel.classList.contains("open")) closePanel(); });
  document.querySelectorAll("[data-open-obsi]").forEach(function(b){ b.addEventListener("click", openPanel); });
  document.querySelectorAll("[data-order]").forEach(function(b){
    b.addEventListener("click", function(e){ e.preventDefault(); openPanel(); startOrder(b.getAttribute("data-order")); });
  });
  window.openObsi = openPanel;
  window.obsiOrder = function(key){ openPanel(); startOrder(key || "choose"); };

  /* Voice: tap-to-talk recognition + optional spoken replies (no-API, browser built-in) */
  var micBtn = document.getElementById("obsiMic");
  var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) { micBtn.style.display = "none"; }
  else micBtn.addEventListener("click", function(){
    try {
      var rec = new SR();
      rec.lang = {bn:"bn-BD",bns:"bn-BD",es:"es-ES",fr:"fr-FR",de:"de-DE",pt:"pt-PT",id:"id-ID",ar:"ar-SA",ur:"ur-PK",urr:"ur-PK",hi:"hi-IN",ru:"ru-RU",zh:"zh-CN",ja:"ja-JP",ko:"ko-KR"}[currentLang] || "en-US";
      rec.interimResults = false;
      micBtn.classList.add("listening"); input.placeholder = "Listening… speak now";
      rec.onresult = function(ev){ var said = ev.results[0][0].transcript; input.placeholder = "Ask about price, time, demos…"; ask(said); };
      rec.onerror = function(){ input.placeholder = "Voice not available here — type instead"; };
      rec.onend = function(){ micBtn.classList.remove("listening"); if (input.placeholder === "Listening… speak now") input.placeholder = "Ask about price, time, demos…"; };
      rec.start();
    } catch (err) { input.placeholder = "Voice not available here — type instead"; }
  });
  var voiceToggle = document.getElementById("obsiVoiceToggle");
  if (!("speechSynthesis" in window)) voiceToggle.style.display = "none";
  else voiceToggle.addEventListener("click", function(){
    speakReplies = !speakReplies;
    voiceToggle.classList.toggle("on", speakReplies);
    voiceToggle.setAttribute("aria-pressed", speakReplies ? "true" : "false");
    if (speakReplies) speak("Voice replies on. Ask me anything.");
    else window.speechSynthesis.cancel();
  });

  /* Gentle invite after a while — once, easy to ignore */
  if (!reduced) setTimeout(function(){
    if (!opened && !document.hidden) {
      launcher.animate([{transform:"translateY(0)"},{transform:"translateY(-6px)"},{transform:"translateY(0)"}], {duration:650, iterations:2, easing:"ease-in-out"});
    }
  }, 14000);
})();

/* Light / dark toggle — label follows the active theme. */
(function () {
  var btn = document.getElementById("themeToggle");
  if (!btn || !window.__obsidianTheme) return;
  function label() {
    var dark = window.__obsidianTheme.current() === "dark";
    var text = dark ? "Switch to light theme" : "Switch to dark theme";
    btn.setAttribute("aria-label", text);
    btn.setAttribute("title", text);
    btn.setAttribute("aria-pressed", dark ? "true" : "false");
  }
  btn.addEventListener("click", function () { window.__obsidianTheme.toggle(); label(); });
  label();
})();

/* Project detail slider: auto-advance, dots, arrows, swipe, keyboard. */
(function () {
  var track = document.getElementById("detailTrack");
  if (!track) return;
  var slides = track.querySelectorAll("[data-detail-slide]");
  var dotsWrap = document.getElementById("detailDots");
  var slider = document.getElementById("detailSlider");
  if (!slides.length || !dotsWrap || !slider) return;
  var index = 0, timer = null;
  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  function go(i) {
    index = (i + slides.length) % slides.length;
    track.style.transform = "translateX(-" + index * 100 + "%)";
    var dots = dotsWrap.querySelectorAll("button");
    dots.forEach(function (d, j) { d.setAttribute("aria-selected", j === index ? "true" : "false"); });
  }
  slides.forEach(function (_, j) {
    var b = document.createElement("button");
    b.type = "button";
    b.setAttribute("role", "tab");
    b.setAttribute("aria-label", "Show project " + (j + 1));
    b.setAttribute("aria-selected", j === 0 ? "true" : "false");
    b.addEventListener("click", function () { go(j); restart(); });
    dotsWrap.appendChild(b);
  });
  function stop() { if (timer) { window.clearInterval(timer); timer = null; } }
  function restart() { stop(); if (!reduce) timer = window.setInterval(function () { go(index + 1); }, 6000); }
  var prev = slider.querySelector("[data-detail-prev]");
  var next = slider.querySelector("[data-detail-next]");
  if (prev) prev.addEventListener("click", function () { go(index - 1); restart(); });
  if (next) next.addEventListener("click", function () { go(index + 1); restart(); });
  slider.addEventListener("mouseenter", stop);
  slider.addEventListener("mouseleave", restart);
  slider.addEventListener("focusin", stop);
  slider.addEventListener("focusout", restart);
  var startX = null;
  track.addEventListener("touchstart", function (e) { startX = e.touches[0].clientX; stop(); }, { passive: true });
  track.addEventListener("touchend", function (e) {
    if (startX === null) return;
    var dx = e.changedTouches[0].clientX - startX;
    if (Math.abs(dx) > 40) go(index + (dx < 0 ? 1 : -1));
    startX = null; restart();
  }, { passive: true });
  slider.addEventListener("keydown", function (e) {
    if (e.key === "ArrowLeft") { go(index - 1); restart(); }
    if (e.key === "ArrowRight") { go(index + 1); restart(); }
  });
  restart();
})();
