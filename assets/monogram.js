/* Gold monogram — the Obsidian "O", cast in gold (Three.js, concept 02).
   Desktop only: on phones the static gold SVG shows instead and Three.js
   is never downloaded. The SVG is visible by default; the live canvas
   only replaces it after a successful first WebGL frame — so a WebGL
   failure, a slow device or JS being off can never leave a blank hero. */
(function () {
  var hero = document.querySelector('.hero');
  var mono = document.getElementById('heroMono');
  var canvas = document.getElementById('monoCanvas');
  if (!hero || !mono || !canvas) return;
  if (!window.matchMedia('(min-width: 621px)').matches) return; // phone: static SVG

  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  async function init() {
    var THREE = await import('three');
    var RoomEnvironment = (await import('/assets/RoomEnvironment.js')).RoomEnvironment;

    var renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    renderer.outputColorSpace = THREE.SRGBColorSpace;

    var scene = new THREE.Scene();
    var pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

    var camera = new THREE.PerspectiveCamera(38, 1, 0.1, 100);
    camera.position.set(0, 0.2, 7.4);

    var shape = new THREE.Shape();
    shape.absarc(0, 0, 1.55, 0, Math.PI * 2, false);
    var hole = new THREE.Path();
    hole.absarc(0, 0, 0.98, 0, Math.PI * 2, true);
    shape.holes.push(hole);
    var geo = new THREE.ExtrudeGeometry(shape, {
      depth: 0.5, bevelEnabled: true, bevelThickness: 0.09, bevelSize: 0.09,
      bevelSegments: 4, curveSegments: 96
    });
    geo.center();
    var gold = new THREE.MeshPhysicalMaterial({
      color: 0xc9a227, metalness: 1.0, roughness: 0.26,
      clearcoat: 0.4, clearcoatRoughness: 0.25, envMapIntensity: 1.25
    });
    var monogram = new THREE.Group();
    monogram.add(new THREE.Mesh(geo, gold));
    var ring = new THREE.Mesh(
      new THREE.TorusGeometry(2.05, 0.02, 8, 140),
      new THREE.MeshStandardMaterial({ color: 0x3a352c, metalness: 0.8, roughness: 0.4 })
    );
    ring.position.z = -0.55;
    monogram.add(ring);
    scene.add(monogram);

    var key = new THREE.DirectionalLight(0xfff2d0, 2.0);
    key.position.set(-4, 5, 5);
    scene.add(key);
    var rim = new THREE.DirectionalLight(0xc9a227, 2.6);
    rim.position.set(4, 1, -4);
    scene.add(rim);
    scene.add(new THREE.AmbientLight(0xffffff, 0.12));
    var sweep = new THREE.PointLight(0xffe9a8, 60, 30, 1.8);
    sweep.position.set(-6, 1.5, 2.5);
    scene.add(sweep);

    function size() {
      var w = mono.clientWidth;
      var h = mono.clientHeight;
      if (!w || !h) return;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    }
    size();

    var clock = new THREE.Clock();
    var raf = null;
    var running = false;
    var frames = 0;
    var frameTimeTotal = 0;
    var lastT = 0;

    function tick() {
      if (!running) return;
      raf = requestAnimationFrame(tick);
      var t = clock.getElapsedTime();
      if (lastT) {
        frameTimeTotal += (t - lastT) * 1000;
        frames++;
        // Slow device: stop the loop after ~90 frames if it cannot keep
        // up. The canvas keeps its last frame; the hero never breaks.
        if (frames === 90 && frameTimeTotal / frames > 45) { stop(); return; }
      }
      lastT = t;
      monogram.rotation.y = Math.sin(t * 0.28) * 0.34;
      monogram.rotation.x = Math.sin(t * 0.21) * 0.08;
      if (!reduced) monogram.position.y = Math.sin(t * 0.7) * 0.08;
      var ph = (t % 7) / 7;
      sweep.position.x = -6 + ph * 12;
      sweep.intensity = ph < 0.85 ? 60 : 18;
      camera.lookAt(0, 0, 0);
      renderer.render(scene, camera);
    }
    function start() {
      if (running) return;
      running = true;
      lastT = 0;
      tick();
    }
    function stop() {
      running = false;
      if (raf) { cancelAnimationFrame(raf); raf = null; }
    }

    // First frame proves WebGL works — only then swap SVG for canvas.
    renderer.render(scene, camera);
    hero.classList.add('mono-live');
    if (reduced) return; // one static frame is the whole show
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { if (e.isIntersecting) { start(); } else { stop(); } });
    }, { threshold: 0.02 });
    io.observe(hero);
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) { stop(); } else { start(); }
    });
    if ('ResizeObserver' in window) {
      new ResizeObserver(size).observe(mono);
    } else {
      window.addEventListener('resize', size);
    }
    canvas.addEventListener('webglcontextlost', function (e) {
      e.preventDefault();
      stop();
      hero.classList.remove('mono-live'); // static SVG takes over again
    });
    start();
  }

  init().catch(function () { /* SVG stays visible — nothing breaks */ });
})();
