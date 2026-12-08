/* ObsidianHQ hero — the EXACT logo mark in 3D (SAIF approved preview,
   live Dec 8 2026). Ported unchanged in structure from the preview
   Space: hexagonal shell, open inner void, central pillar, left fold,
   gold facet + separate gold tip with the open gap at the base, thin
   orbit rings, floating shards, gold dust. No flame, no crack, no
   halo/floor/shadow shade behind the mark — uniform background.
   Drag clamped +-25deg with inertia + auto-return, idle sway +-6deg.
   Lazy: Three.js r160 loads only near the viewport; static crystal
   photo remains the fallback (no WebGL / reduced motion / lib fail).
   The old hero scene in the site bundle is disabled on the home page
   by the canvas id (heroExactCanvas) — it returns early. */
(function(){
  var booted=false;
  function boot(){
    if(booted) return; booted=true;
    if(window.THREE){ init(); return; }
    var s=document.createElement('script');
    s.src='https://cdnjs.cloudflare.com/ajax/libs/three.js/0.160.0/three.min.js';
    s.async=true;
    s.onload=function(){ if(window.THREE) init(); };
    document.head.appendChild(s);
  }
  function arm(){
    var frame=document.getElementById('heroFrame');
    if(!frame || !document.getElementById('heroExactCanvas')) return;
    if(window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if('IntersectionObserver' in window){
      var io=new IntersectionObserver(function(es){
        es.forEach(function(e){ if(e.isIntersecting){ boot(); io.disconnect(); } });
      },{rootMargin:'300px'});
      io.observe(frame);
    } else { boot(); }
  }
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded', arm);
  else arm();

  function init(){
  var canvas = document.getElementById('heroExactCanvas');
  var frame = document.getElementById('heroFrame');
  var playBtn = document.getElementById('heroPause');
  var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  var playing = !reduced;
  var inView = true;
  var pageVisible = true;
  var scrolling = false;
  if(!canvas || !frame) return;
  var scrollTimer=null;
  window.addEventListener('scroll', function(){ scrolling=true; clearTimeout(scrollTimer); scrollTimer=setTimeout(function(){ scrolling=false; },140); }, {passive:true});
  var resetting = false;

  function showFallback(){ /* static crystal photo stays as fallback */ }

  function setPlaying(p){
    playing = p;
    if(playBtn){
      playBtn.setAttribute('aria-pressed', p?'false':'true');
      playBtn.setAttribute('aria-label', p ? 'Pause the 3D logo animation' : 'Play the 3D logo animation');
      var sp=playBtn.querySelector('span'); if(sp) sp.textContent = p ? 'Pause' : 'Play';
      var ip=playBtn.querySelector('.ic-pause'); if(ip) ip.style.display = p ? '' : 'none';
      var ipl=playBtn.querySelector('.ic-play'); if(ipl) ipl.style.display = p ? 'none' : '';
    }
  }
  if(playBtn) playBtn.addEventListener('click', function(){ setPlaying(!playing); });
  if(reduced){ return; } /* static photo fallback, as before */

  if('IntersectionObserver' in window){
    new IntersectionObserver(function(es){ es.forEach(function(e){ inView = e.isIntersecting; }); },{threshold:0.08}).observe(frame);
  }
  document.addEventListener('visibilitychange', function(){ pageVisible = !document.hidden; });

  if(!window.THREE){ showFallback(); return; }

  var renderer;
  try{
    renderer = new THREE.WebGLRenderer({canvas:canvas, antialias:true, alpha:false, powerPreference:'high-performance'});
  }catch(e){ showFallback(); return; }
  var isMobile = Math.min(window.innerWidth||9999, window.innerHeight||9999) < 720;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio||1, isMobile ? 1.25 : 1.5));
  if('outputColorSpace' in renderer && THREE.SRGBColorSpace){ renderer.outputColorSpace = THREE.SRGBColorSpace; } else if(THREE.sRGBEncoding){ renderer.outputEncoding = THREE.sRGBEncoding; }
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = false;

  var scene = new THREE.Scene();
  scene.background = new THREE.Color(0x080706);

  // Dark environment ONLY: one narrow gold strip + one faint cool strip.
  // No white room — that was the silver washout. Black envMapIntensity <= 0.35.
  try{
    var pmrem = new THREE.PMREMGenerator(renderer);
    var envScene = new THREE.Scene();
    envScene.add(new THREE.Mesh(new THREE.BoxGeometry(24,24,24),
      new THREE.MeshBasicMaterial({side:THREE.BackSide, color:new THREE.Color(0.008,0.008,0.01)})));
    function envStrip(w,h,r,g,b,x,y,z){
      var m = new THREE.Mesh(new THREE.PlaneGeometry(w,h),
        new THREE.MeshBasicMaterial({color:new THREE.Color(r,g,b), side:THREE.DoubleSide}));
      m.position.set(x,y,z); m.lookAt(0,0,0); envScene.add(m);
    }
    envStrip(1.2, 9, 1.1,0.72,0.25,  8, 2, 3);   // narrow gold strip, right
    envStrip(6, 0.8, 0.16,0.18,0.24, -4, 8, 4);  // faint cool strip, upper-left
    envStrip(1.0, 8, 0.85,0.55,0.18, -8, 1, 2);   // warm strip, left — lights facets when turned left
    envStrip(7, 0.7, 0.95,0.68,0.28,  0, 9, 2);   // warm top strip — top facets never dead
    envStrip(5, 5, 0.55,0.38,0.12,  0, 0, -9);    // dim gold back panel — rim definition from behind
    envStrip(0.9, 7, 0.35,0.42,0.58,  7, -1, -4); // faint cool strip, back-right
    envStrip(8, 0.6, 0.28,0.22,0.10,  0, -9, 3);  // low warm bounce strip, bottom
    scene.environment = pmrem.fromScene(envScene, 0.06).texture;
    pmrem.dispose();
  }catch(e){ /* lights below still carry the scene */ }

  // Default camera: straight-on at the reference angle. No initial tilt.
  var camera = new THREE.PerspectiveCamera(38, 1, 0.1, 100);
  camera.position.set(0, 0, 6.4);
  camera.lookAt(0, 0, 0);

  scene.add(new THREE.AmbientLight(0x2a2c33, 0.22));
  scene.add(new THREE.HemisphereLight(0x3a352a, 0x0a0906, 0.35));
  var key = new THREE.DirectionalLight(0xfff1d6, 1.55); key.position.set(-4.5,5,5); scene.add(key);
  var rim = new THREE.DirectionalLight(0xffc766, 1.45); rim.position.set(4.5,2.5,-4); scene.add(rim);
  var fill = new THREE.DirectionalLight(0x8fa3c0, 0.3); fill.position.set(3.5,0.5,4.5); scene.add(fill);
  var keyR = new THREE.DirectionalLight(0xffe3b0, 0.85); keyR.position.set(5,3,4.5); scene.add(keyR);
  var topL = new THREE.DirectionalLight(0xfff6e0, 0.7); topL.position.set(0,7,1.5); scene.add(topL);
  var backL = new THREE.DirectionalLight(0xffd27a, 0.9); backL.position.set(-2,1.5,-6); scene.add(backL);
  var lowFill = new THREE.DirectionalLight(0xd8c9a0, 0.28); lowFill.position.set(0,-4,3.5); scene.add(lowFill);
  // Rotation-compensating light: eases toward the turned side so no angle is unlit.
  // Intensity stays low and movement is damped — reads as ambience, not a spotlight.
  var compLight = new THREE.PointLight(0xffd98a, 0.0, 14); compLight.position.set(0,0.6,4.2); scene.add(compLight);

  // ---- Materials: obsidian BLACK. Value from facet tone + edge light only. ----
  function black(color, rough){
    return new THREE.MeshPhysicalMaterial({color:color, roughness:rough||0.46, metalness:0.0,
      clearcoat:0.3, clearcoatRoughness:0.38, envMapIntensity:0.3, flatShading:true});
  }
  var matTopL   = black(0x121215, 0.44);  // left top facet, slightly lighter
  var matTopR   = black(0x080809, 0.48);  // right top facet, darker
  var matFoldU  = black(0x0f0f11, 0.45);
  var matFoldL  = black(0x070708, 0.5);
  var matBotU   = black(0x101012, 0.46);
  var matBotL   = black(0x050506, 0.54);
  var matWall   = black(0x0a0a0c, 0.52); matWall.side = THREE.DoubleSide;
  var matPillarF= black(0x0b0b0d, 0.42);
  var matPillarS= black(0x151518, 0.4);
  var goldMat   = new THREE.MeshStandardMaterial({color:0xdcb26e, metalness:0.55, roughness:0.36,
                    envMapIntensity:0.85, emissive:0x8a6414, emissiveIntensity:0.42, flatShading:true});
  var goldBright= new THREE.MeshStandardMaterial({color:0xf0d49a, metalness:0.5, roughness:0.3,
                    envMapIntensity:0.85, emissive:0x8a6414, emissiveIntensity:0.4, flatShading:true});
  var goldEdgeMat = new THREE.MeshStandardMaterial({color:0xf0d49a, metalness:0.3, roughness:0.3,
                    emissive:0xa87c1e, emissiveIntensity:0.85});
  var paleEdgeMat = new THREE.MeshStandardMaterial({color:0xf5ead0, metalness:0.2, roughness:0.35,
                    emissive:0x6e5c34, emissiveIntensity:0.55});

  // Reference trace: image % -> world. Silhouette spans x 4..96, y 1..98.
  function P(x,y){ return [(x-50)/50*1.6, (50-y)/50*1.6]; }
  function shapeFrom(pts){
    var s = new THREE.Shape(); var p0 = P(pts[0][0],pts[0][1]);
    s.moveTo(p0[0],p0[1]);
    for(var i=1;i<pts.length;i++){ var p=P(pts[i][0],pts[i][1]); s.lineTo(p[0],p[1]); }
    s.closePath(); return s;
  }
  // Faceted extruded polygon at a real depth layer.
  function facet(pts, depth, z, mat, bevel){
    var g = new THREE.ExtrudeGeometry(shapeFrom(pts), {depth:depth, steps:1,
      bevelEnabled: bevel===true, bevelThickness:0.008, bevelSize:0.007, bevelSegments:1});
    g.translate(0,0,z);
    var m = new THREE.Mesh(g, mat); mark.add(m); return m;
  }
  function planeFacet(pts, z, mat){
    var m = new THREE.Mesh(new THREE.ShapeGeometry(shapeFrom(pts)), mat);
    m.position.z = z; mark.add(m); return m;
  }
  function quad3D(a,b,c,d,mat){ // a-b front edge, d-c back edge (inner walls)
    var v = [a,b,c, a,c,d], arr = [];
    v.forEach(function(p){ var w=P(p[0],p[1]); arr.push(w[0],w[1],p[2]); });
    var g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(arr),3));
    g.computeVertexNormals();
    var m = new THREE.Mesh(g, mat); mark.add(m); return m;
  }
  function seg(a,b,z,r,mat,parent){
    var pa=P(a[0],a[1]), pb=P(b[0],b[1]);
    var va=new THREE.Vector3(pa[0],pa[1],z), vb=new THREE.Vector3(pb[0],pb[1],z);
    var dir=new THREE.Vector3().subVectors(vb,va); var len=dir.length();
    var m=new THREE.Mesh(new THREE.CylinderGeometry(r,r,len,6), mat);
    m.position.copy(va).addScaledVector(dir,0.5);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0), dir.normalize());
    (parent||mark).add(m); return m;
  }
  function polyline(pts,z,r,mat){ for(var i=0;i<pts.length-1;i++) seg(pts[i],pts[i+1],z,r,mat); }

  var mark = new THREE.Group();

  // ======== STRUCTURE LOCK — traced facets, layered in real depth ========
  // NO back wall, NO black shade behind the mark — removed completely, as
  // requested. There is no plane, panel or shadow surface behind the logo
  // at any depth: looking through the open inner void (and through the open
  // gap at the base) you see straight through to the one uniform scene
  // background, exactly the same shade inside the void as outside the mark,
  // at every drag angle. The mark's depth now comes only from its own
  // extruded facets and the pillar — nothing sits behind it.

  // Top shell — two black facets meeting at the vertical centre ridge
  facet([[4,25],[52,1],[52,16],[29,32]], 0.34, -0.1, matTopL, true);   // left, lighter
  facet([[52,1],[96,23],[96,33],[84,33],[52,16]], 0.34, -0.1, matTopR, true); // right, darker

  // Left fold — large black fold, diagonal crease 4,25 -> 31,62, in front of cavity
  facet([[4,25],[29,32],[31,37],[31,62]], 0.3, -0.02, matFoldU, true);
  facet([[4,25],[31,62],[4,76]], 0.3, -0.02, matFoldL, true);

  // Bottom facet — upper medium black, lower darkest; covers pillar base-left
  facet([[4,76],[31,62],[61,87]], 0.34, 0.0, matBotU, true);
  facet([[4,76],[61,87],[29,97]], 0.34, 0.0, matBotL, true);

  // RIGHT GOLD FACET + long gold tip — gold lives here and on thin edges. Nowhere else.
  // Gold tip is a SEPARATE triangle [[84,72],[96,72],[62,98]] — it must NEVER
  // include the black point (61,87); the open gap sits between them.
  facet([[84,33],[96,28],[96,72],[84,72]], 0.36, -0.08, goldMat);
  facet([[84,72],[96,72],[62,98]], 0.3, -0.04, goldMat);
  // Gold diagonal band along inner-right cavity edge (top-right shell underside)
  planeFacet([[52,16],[84,33],[84,37.5],[54,21]], 0.262, goldMat);
  planeFacet([[29,32],[52,16],[54,21],[31,37]], 0.262, matWall); // left underside stays black

  // Central pillar — black prism in front of back wall, behind bottom facet edge
  facet([[41,41],[52,36],[61,41],[61,87],[41,72]], 0.42, -0.2, matPillarF, true);
  planeFacet([[41,41],[52,36],[52,87],[41,72]], 0.24, matPillarF);   // front face
  planeFacet([[52,36],[61,41],[61,87],[52,87]], 0.242, matPillarS);    // right side, lighter

  // Edge lines — thin pale/gold silhouette + inner edges (the premium signature)
  polyline([[4,25],[52,1],[96,23]], 0.25, 0.009, paleEdgeMat);
  polyline([[52,1],[52,16]], 0.25, 0.007, paleEdgeMat);                 // centre ridge
  polyline([[29,32],[52,16],[84,33]], 0.26, 0.01, goldEdgeMat);         // cavity top gold edge
  polyline([[4,76],[31,62],[61,87]], 0.36, 0.013, goldEdgeMat);         // bottom gold rim
  polyline([[4,76],[29,97]], 0.35, 0.007, goldEdgeMat);
  polyline([[4,25],[31,62]], 0.3, 0.006, paleEdgeMat);                  // left fold crease
  polyline([[41,41],[52,36],[61,41]], 0.255, 0.008, paleEdgeMat);        // pillar cap
  polyline([[52,36],[52,87]], 0.255, 0.006, paleEdgeMat);                // pillar centre ridge
  polyline([[61,41],[61,87]], 0.255, 0.007, goldEdgeMat);                // pillar right edge
  polyline([[84,33],[84,72]], 0.29, 0.008, goldEdgeMat);                // gold facet inner edge
  polyline([[62,98],[84,72]], 0.32, 0.013, goldEdgeMat);                 // gold tip diagonal — far side of the open gap
  polyline([[4,76],[61,87]], 0.345, 0.006, paleEdgeMat);                 // bottom facet crease to the black point

  scene.add(mark);

  // ======== SURROUNDING ELEMENTS — premium, restrained, never covering the mark ========
  var surround = new THREE.Group(); scene.add(surround);
  // NO halo, NO floor disc, NO contact shadow behind or under the mark —
  // the black shade that sat behind the logo is cut completely. The mark
  // floats on the single uniform scene background; the only things around
  // it are the thin orbit rings, the small shards and the gold dust below.
  // One thin tilted gold orbit ring
  var orbitRing = new THREE.Mesh(new THREE.TorusGeometry(2.28, 0.011, 8, 128),
    new THREE.MeshStandardMaterial({color:0xdcb26e, metalness:0.6, roughness:0.3, emissive:0x7a5510, emissiveIntensity:0.5, envMapIntensity:0.8}));
  orbitRing.rotation.set(1.22, 0.15, -0.28); surround.add(orbitRing);
  var orbitRing2 = new THREE.Mesh(new THREE.TorusGeometry(2.52, 0.006, 8, 128),
    new THREE.MeshBasicMaterial({color:0xdcb26e, transparent:true, opacity:0.28}));
  orbitRing2.rotation.set(1.38, -0.2, 0.35); surround.add(orbitRing2);
  // Small floating obsidian shards with gold edges, varied depths
  var shardMat = black(0x0d0d0f, 0.44);
  var shardEdgeMat = new THREE.LineBasicMaterial({color:0xf0d49a, transparent:true, opacity:0.85});
  var shards = [];
  var shardDefs = [
    [-2.05, 1.15, -0.5, 0.20], [2.1, 0.85, -0.7, 0.15], [-1.95, -0.95, 0.25, 0.13],
    [2.0, -1.2, 0.1, 0.18], [1.55, 1.75, -1.1, 0.11], [-1.5, -1.7, -0.9, 0.12], [0.4, 2.05, -1.3, 0.09]
  ];
  shardDefs.forEach(function(d, i){
    var geo = new THREE.OctahedronGeometry(d[3], 0);
    var sm = new THREE.Mesh(geo, shardMat);
    sm.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo), shardEdgeMat));
    sm.position.set(d[0], d[1], d[2]);
    sm.rotation.set(i*0.7, i*1.1, i*0.4);
    sm.userData = { baseY: d[1], phase: i*1.37, spin: 0.12 + (i%3)*0.05 };
    surround.add(sm); shards.push(sm);
  });
  // Sparse tiny gold dust points
  var dustCount = 110, dustPos = new Float32Array(dustCount*3);
  for(var di=0; di<dustCount; di++){
    dustPos[di*3] = (Math.random()-0.5)*5.2;
    dustPos[di*3+1] = (Math.random()-0.5)*4.6;
    dustPos[di*3+2] = -1.4 + Math.random()*1.6;
  }
  var dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
  var dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({color:0xf0d49a, size:0.028, transparent:true, opacity:0.55, depthWrite:false}));
  surround.add(dust);

  // Resize — fit whole mark (gold tip + bottom point) at any aspect, incl. 390px
  var box = frame;
  function resize(){
    var w = box.clientWidth, h = box.clientHeight;
    if(!w||!h) return;
    renderer.setSize(w,h,false);
    camera.aspect = w/h;
    var tan = Math.tan(camera.fov*Math.PI/360);
    var distH = 1.78/tan, distW = 1.72/(tan*camera.aspect);
    camera.position.z = Math.max(distH, distW) * 1.06;
    camera.updateProjectionMatrix();
  }
  window.addEventListener('resize', resize);
  if('ResizeObserver' in window) new ResizeObserver(resize).observe(frame);
  resize();

  // ---- Interaction: drag clamped ±25° (never flips/ulta), inertia, auto-return ----
  var CLAMP = 0.436; // 25 degrees
  var dragRY = 0, dragRX = 0, velY = 0, velX = 0;
  var curRY = 0, curRX = 0;
  var dragging = false, px = 0, py = 0, mx = 0, my = 0, lastDragEnd = 0;
  function clampDrag(){
    dragRY = Math.max(-CLAMP, Math.min(CLAMP, dragRY));
    dragRX = Math.max(-CLAMP, Math.min(CLAMP, dragRX));
  }
  canvas.addEventListener('pointerdown', function(ev){
    dragging = true; resetting = false; velY = 0; velX = 0;
    px = ev.clientX; py = ev.clientY;
    try{ canvas.setPointerCapture(ev.pointerId); }catch(e){}
  });
  canvas.addEventListener('pointermove', function(ev){
    var r = canvas.getBoundingClientRect();
    if(r.width){ mx = ((ev.clientX - r.left)/r.width - 0.5)*2; my = ((ev.clientY - r.top)/r.height - 0.5)*2; }
    if(!dragging) return;
    var dx = ev.clientX - px, dy = ev.clientY - py;
    dragRY += dx*0.006; dragRX += dy*0.0045; clampDrag();
    velY = velY*0.6 + dx*0.006*0.4;
    velX = velX*0.6 + dy*0.0045*0.4;
    px = ev.clientX; py = ev.clientY;
  });
  ['pointerup','pointercancel','pointerleave'].forEach(function(n){
    canvas.addEventListener(n, function(){ if(dragging){ dragging=false; lastDragEnd=performance.now(); } });
  });

  var clock = new THREE.Clock();
  var animTime = 1.2;
  var firstFrame = true;
  function render(){
    requestAnimationFrame(render);
    var dt = Math.min(clock.getDelta(), 0.05);
    if(!inView || !pageVisible || scrolling){ if(!firstFrame) return; }
    if(playing) animTime += dt;
    var t = animTime;

    if(!dragging && !resetting){
      dragRY += velY; dragRX += velX; clampDrag();
      velY *= 0.94; velX *= 0.94;
      // auto-return easing to the reference angle after a short hold
      if(performance.now() - lastDragEnd > 1400){
        dragRY += (0-dragRY)*0.02; dragRX += (0-dragRX)*0.02;
      }
    }
    if(resetting){
      velY = 0; velX = 0;
      dragRY += (0-dragRY)*0.1; dragRX += (0-dragRX)*0.1;
      if(Math.abs(dragRY)<0.002 && Math.abs(dragRX)<0.002){ dragRY=0; dragRX=0; resetting=false; }
    }

    // Idle sway max ±6°, pointer lean ≤3° — default view is the reference angle
    var swayY = Math.sin(t*0.32)*0.105;
    var swayX = Math.sin(t*0.24 + 1.3)*0.035;
    var targetRY = dragRY + swayY + mx*0.052;
    var targetRX = dragRX + swayX - my*0.052;
    curRY += (targetRY-curRY)*0.06;
    curRX += (targetRX-curRX)*0.06;
    mark.rotation.y = curRY;
    mark.rotation.x = curRX;
    mark.rotation.z = 0;
    mark.position.y = Math.sin(t*0.8)*0.035;

    // Surrounding motion — driven by animTime so Pause / reduced-motion freeze it too
    orbitRing.rotation.z = -0.28 + t*0.045;
    orbitRing.rotation.x = 1.22 + Math.sin(t*0.21)*0.03;
    orbitRing2.rotation.z = 0.35 - t*0.03;
    for(var si=0; si<shards.length; si++){
      var sh = shards[si];
      sh.position.y = sh.userData.baseY + Math.sin(t*0.55 + sh.userData.phase)*0.07;
      sh.rotation.y += playing ? dt*sh.userData.spin : 0;
      sh.rotation.x += playing ? dt*sh.userData.spin*0.6 : 0;
    }
    dust.rotation.y = Math.sin(t*0.07)*0.05;
    dust.position.y = Math.sin(t*0.3)*0.05;
    // Compensating light eases toward the side the mark turned to
    compLight.position.x += ((curRY*5.2) - compLight.position.x)*0.05;
    compLight.intensity += ((Math.abs(curRY)*0.85) - compLight.intensity)*0.05;

    renderer.render(scene, camera);
    if(firstFrame && frame) frame.classList.add('webgl-on');
    firstFrame = false;
  }
  render();
  }
})();
