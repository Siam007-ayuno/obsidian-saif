
(function(){
  /* Save a form submission to the studio inbox (server-side relay).
     Fire-and-forget safe: WhatsApp/email fallbacks still work if this fails. */
  window.__obsSave = function(kind, subject, text){
    try {
      return fetch('/api/submit', {
        method:'POST', keepalive:true,
        headers:{'Content-Type':'application/json'},
        body: JSON.stringify({kind:kind, subject:subject, text:text, honey:''})
      }).then(function(r){ return r.json().catch(function(){ return {ok:false}; }); })
        .then(function(res){
          if (res && res.ok) return res;
          // Fallback: direct to the inbox relay from the browser (real referer)
          return fetch('https://api.web3forms.com/submit', {
            method:'POST', keepalive:true,
            headers:{'Content-Type':'application/json','Accept':'application/json'},
            body: JSON.stringify({access_key:'4cb00e0f-7c56-4254-bb9e-3cd9a4a39164', subject:subject, from_name:'ObsidianHQ Website', form:kind, message:text})
          }).then(function(r){ return r.json().catch(function(){ return {ok:false}; }); })
            .then(function(d){
              var ok = d && (d.success === true || d.success === 'true');
              return {ok:!!ok, activation: !ok && /activation/i.test(String(d && d.message || ''))};
            }).catch(function(){ return res || {ok:false}; });
        })
        .catch(function(){ return {ok:false}; });
    } catch(e){ return Promise.resolve({ok:false}); }
  };


  /* NOTE: do NOT getUserMedia() before SpeechRecognition. On Android
     Chrome, opening then stopping a mic stream makes recognition abort
     right after the permission prompt ("permission, then stops").
     SpeechRecognition shows its own permission prompt — start it
     synchronously inside the tap handler instead. */
  window.__obsMic = function(){ return Promise.resolve(true); };

  /* Voice brief input (speech-to-text, browser built-in, no upload).
     Buttons: [data-voice-for="fieldId"] + optional [data-voice-lang] select.
     Chrome/Edge/Android supported; unsupported browsers get a clear note. */
  (function(){
    var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    document.querySelectorAll('[data-voice-for]').forEach(function(btn){
      var field = document.getElementById(btn.getAttribute('data-voice-for'));
      var status = document.getElementById(btn.getAttribute('data-voice-status') || '');
      if (!field) return;
      if (!SR) {
        btn.disabled = true;
        btn.textContent = '🎙 Voice not supported in this browser';
        return;
      }
      var rec = null, listening = false, want = false, restarts = 0, langIdx = 0, base = '';
      btn.addEventListener('click', function(){
        if (want && rec) { want = false; try { rec.stop(); } catch(e){} btn.textContent = '🎙 Speak your brief'; return; }
        want = true; restarts = 0; langIdx = 0;
        base = field.value ? field.value.replace(/\s+$/, '') + ' ' : '';
        btn.textContent = '⏹ Stop voice input';
        if (status) status.textContent = 'Listening… speak now. Tap stop when done.';
        startRec();
      });
      function startRec(){
        var langSel = document.querySelector('[data-voice-lang]');
        var langs = langSel ? [langSel.value] : [(navigator.language || 'en-US'), 'en-US', 'en-GB'];
        if (langs[0] && langs[0].indexOf('bn') === 0) langs = [langs[0], 'bn-IN', 'en-US'];
        rec = new SR();
        rec.lang = langs[Math.min(langIdx, langs.length - 1)];
        rec.interimResults = true;
        rec.continuous = false; /* Android ends per phrase; we auto-restart */
        rec.maxAlternatives = 1;
        rec.onresult = function(e){
          var finalText = '', interim = '';
          for (var i = e.resultIndex; i < e.results.length; i++) {
            if (e.results[i].isFinal) finalText += e.results[i][0].transcript;
            else interim += e.results[i][0].transcript;
          }
          if (finalText) base += finalText + ' ';
          field.value = base + interim;
          field.dispatchEvent(new Event('input', {bubbles:true}));
        };
        rec.onstart = function(){
          listening = true;
          btn.textContent = '⏹ Stop voice input';
          if (status) status.textContent = 'Listening… speak now (' + rec.lang + '). Tap stop when done.';
        };
        rec.onend = function(){
          listening = false;
          if (want && restarts < 40) { /* phrase ended, keep listening with a FRESH recognizer (Android reuses badly) */
            restarts++;
            setTimeout(function(){ if (want) startRec(); }, 250);
            return;
          }
          want = false;
          btn.textContent = '🎙 Speak your brief';
          if (status) status.textContent = 'Voice added — check the text, edit anything, then submit.';
        };
        rec.onerror = function(e){
          if (e.error === 'no-speech' || e.error === 'aborted') return; /* onend restarts */
          if (e.error === 'language-not-supported' && langIdx < 2) { langIdx++; return; }
          if (e.error === 'network' && restarts < 3) { if (status) status.textContent = 'Reconnecting mic…'; return; }
          want = false; listening = false;
          btn.textContent = '🎙 Speak your brief';
          if (status) status.textContent = (e.error === 'not-allowed' || e.error === 'service-not-allowed' || e.error === 'audio-capture')
            ? 'Mic error (' + e.error + ') — permission is on, so check Android Settings > Google voice typing is enabled, then retry. Or type instead.'
            : 'Voice input stopped (' + e.error + ') — tap to try again, or type instead.';
        };
        try { rec.start(); } catch(e){ if (want && restarts < 40) { restarts++; setTimeout(function(){ if (want) startRec(); }, 400); } else { want = false; btn.textContent = '🎙 Speak your brief'; if (status) status.textContent = 'Voice could not start — tap to try again, or type instead.'; } }
      }
    });
  })();
  // Mobile menu
  var menuBtn = document.getElementById('menuBtn');
  var mobileMenu = document.getElementById('mobileMenu');
  menuBtn.addEventListener('click', function(){
    var open = mobileMenu.classList.toggle('open');
    menuBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
  });
  mobileMenu.querySelectorAll('a').forEach(function(a){
    a.addEventListener('click', function(){
      mobileMenu.classList.remove('open');
      menuBtn.setAttribute('aria-expanded','false');
    });
  });

  // Work filter
  var filterBtns = document.querySelectorAll('.filters .chip');
  var cards = document.querySelectorAll('.work-card');
  filterBtns.forEach(function(btn){
    btn.addEventListener('click', function(){
      filterBtns.forEach(function(b){ b.classList.remove('active'); });
      btn.classList.add('active');
      var f = btn.getAttribute('data-filter');
      cards.forEach(function(card){
        var show = (f === 'all' || card.getAttribute('data-cat') === f);
        card.classList.toggle('hidden', !show);
      });
    });
  });

  // Reveal on scroll
  var revealEls = document.querySelectorAll('.reveal');
  if ('IntersectionObserver' in window && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    var io = new IntersectionObserver(function(entries){
      entries.forEach(function(e){
        if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
      });
    }, { threshold: 0.12 });
    revealEls.forEach(function(el){ io.observe(el); });
  } else {
    revealEls.forEach(function(el){ el.classList.add('in'); });
  }

  // Brief builder
  function chipGroup(id){
    var group = document.getElementById(id);
    if (!group) return function(){ return ''; };
    var chips = group.querySelectorAll('.chip');
    chips.forEach(function(chip){
      chip.addEventListener('click', function(){
        chips.forEach(function(c){ c.classList.remove('active'); });
        chip.classList.add('active');
      });
    });
    return function(){
      var active = group.querySelector('.chip.active');
      return active ? active.getAttribute('data-val') : '';
    };
  }
  var getType = chipGroup('typeChips');
  var getEngage = chipGroup('engageChips');
  var getBudget = chipGroup('budgetChips');
  var getRoute = chipGroup('routeChips');
  var getTime = chipGroup('timeChips');
  var getContact = chipGroup('contactChips');

  var briefOut = document.getElementById('briefOut');
  var copyBtn = document.getElementById('copyBrief');
  var submitBtn = document.getElementById('submitBrief');
  var submitMsg = document.getElementById('submitMsg');
  var copiedMsg = document.getElementById('copiedMsg');
  var lastBrief = '';

  function renderBrief(){
    var type = getType();
    var time = getTime();
    var name = document.getElementById('bizName').value.trim();
    var notes = document.getElementById('bizNotes').value.trim();
    var email = document.getElementById('contactEmail').value.trim();
    var whatsapp = document.getElementById('contactWhatsapp').value.trim();
    var contactPref = getContact();
    if (!type && !name && !email && !whatsapp) {
      briefOut.textContent = 'Pick what you need above (and add your business name) — then your brief appears here, ready to copy.';
      briefOut.classList.add('show');
      copyBtn.style.display = 'none';
      if (submitBtn) submitBtn.style.display = 'none';
      return;
    }
    var lines = ['PROJECT BRIEF — for ObsidianHQ', ''];
    if (name) lines.push('Business: ' + name);
    if (type) lines.push('I need: ' + type.replace(/&amp;/g,'&'));
    var engage = getEngage();
    if (engage) lines.push('Work type: ' + engage.replace(/&amp;/g,'&'));
    var budget = getBudget();
    if (budget) lines.push('Budget: ' + budget);
    var route = getRoute();
    if (route) lines.push('Order via: ' + route);
    if (time) lines.push('Timeline: ' + time);
    if (notes) lines.push('About the project: ' + notes);
    if (email || whatsapp || contactPref) {
      lines.push('');
      lines.push('CONTACT ME — please reach out to me directly:');
      if (contactPref) lines.push('Preferred contact: ' + contactPref);
      if (email) lines.push('My email: ' + email);
      if (whatsapp) lines.push('My WhatsApp: ' + whatsapp);
    }
    lines.push('');
    if (engage === 'Free Website & Business Audit') {
      lines.push('Please send me my free Website & Business Audit within 24–48 hours — speed, mobile, SEO basics, Google presence and WhatsApp / enquiry flow, with my top 5 fixes. I understand it is free, with no obligation.');
    } else if (engage) {
      lines.push('Please send me a plan and a scoped quote — price agreed in writing.');
    } else {
      lines.push('Please contact me for an audit or a consultancy chat.');
    }
    if (email || whatsapp) {
      lines.push('Please contact me using the email / WhatsApp details above.');
    }
    lastBrief = lines.join('\n');
    briefOut.textContent = lastBrief;
    briefOut.classList.add('show');
    copyBtn.style.display = 'inline-flex';
    if (submitBtn) submitBtn.style.display = 'inline-flex';
    copiedMsg.classList.remove('show');
  }
  var buildBriefBtn = document.getElementById('buildBrief');
  if (buildBriefBtn) buildBriefBtn.addEventListener('click', renderBrief);

  if (copyBtn) copyBtn.addEventListener('click', function(){
    function done(){ copiedMsg.classList.add('show'); }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(lastBrief).then(done, function(){ fallback(); });
    } else { fallback(); }
    function fallback(){
      var ta = document.createElement('textarea');
      ta.value = lastBrief;
      ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy'); done(); } catch(e){}
      document.body.removeChild(ta);
    }
  });


  if (submitBtn) submitBtn.addEventListener('click', function(){
    renderBrief();
    var _em=document.getElementById('contactEmail'), _wa=document.getElementById('contactWhatsapp');
    var _email=_em?_em.value.trim():'', _whats=_wa?_wa.value.trim():'';
    var _emailOk=/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(_email);
    var _waOk=_whats.replace(/[^0-9]/g,'').length>=7;
    if (!_emailOk && !_waOk) {
      if (submitMsg) { submitMsg.textContent='Please add your email or WhatsApp number above — without it we cannot reply to your brief.'; submitMsg.classList.add('show'); }
      var _f=_email?_em:(_whats?_wa:_em); if(_f){_f.focus(); _f.scrollIntoView({behavior:'smooth',block:'center'});}
      return;
    }
    if (!lastBrief) return;
    submitBtn.disabled = true;
    if (submitMsg) { submitMsg.textContent = 'Submitting…'; submitMsg.classList.add('show'); }
    window.__obsSave('brief', 'Project brief — ObsidianHQ website', lastBrief).then(function(res){
      submitBtn.disabled = false;
      if (submitMsg) {
        if (res && res.ok) {
          submitMsg.textContent = 'Submitted and saved to our inbox — we reply within 24 hours. Want it faster? Send the same brief on WhatsApp too.';
        } else {
          submitMsg.innerHTML = 'Inbox relay is busy — send this brief on <a href="https://wa.me/8801581979780?text=' + encodeURIComponent(lastBrief) + '" target="_blank" rel="noopener" style="color:var(--gold-2);font-weight:700;text-decoration:underline">WhatsApp (one tap, brief pre-filled)</a> or email hello@obsidianhq.studio so nothing is lost.';
        }
        submitMsg.classList.add('show');
      }
    });
  });

  // Restore brief pre-selections saved before navigating to /studio
  try {
    var savedSel = JSON.parse(sessionStorage.getItem('obsBriefSel') || '{}');
    [['typeChips',savedSel.pkg],['engageChips',savedSel.engage],['budgetChips',savedSel.budget],['routeChips',savedSel.route]].forEach(function(pair){
      if (!pair[1]) return;
      document.querySelectorAll('#'+pair[0]+' .chip').forEach(function(c){
        c.classList.toggle('active', c.getAttribute('data-val') === pair[1]);
      });
    });
  } catch(e){}
  document.addEventListener('click', function(e){
    var a = e.target;
    while (a && a !== document && !(a.getAttribute && (a.getAttribute('data-pkg')||a.getAttribute('data-engage')||a.getAttribute('data-budget')||a.getAttribute('data-route')))) a = a.parentNode;
    if (!a || a === document || !a.getAttribute) return;
    try {
      var cur = JSON.parse(sessionStorage.getItem('obsBriefSel') || '{}');
      if (a.getAttribute('data-pkg')) cur.pkg = ({'Business Website (Launch)':'New business website','Online Store (Sell)':'Online store','Custom Web App (Build)':'Custom web app / software','Elite — Immersive 3D Website ($2,999)':'Elite — Immersive 3D Website ($2,999)','SEO Growth ($99)':'SEO & speed improvement','Shopify Store ($250)':'Online store'})[a.getAttribute('data-pkg')] || cur.pkg;
      if (a.getAttribute('data-engage')) cur.engage = a.getAttribute('data-engage');
      if (a.getAttribute('data-budget')) cur.budget = a.getAttribute('data-budget');
      if (a.getAttribute('data-route')) cur.route = a.getAttribute('data-route');
      sessionStorage.setItem('obsBriefSel', JSON.stringify(cur));
    } catch(e2){}
  }, true);

  // Package buttons pre-select the brief type
  document.querySelectorAll('[data-pkg]').forEach(function(link){
    link.addEventListener('click', function(){
      var pkg = link.getAttribute('data-pkg');
      var map = {
        'Business Website (Launch)': 'New business website',
        'Online Store (Sell)': 'Online store',
        'Custom Web App (Build)': 'Custom web app / software',
        'Elite — Immersive 3D Website ($2,999)': 'Elite — Immersive 3D Website ($2,999)',
        'SEO Growth ($99)': 'SEO & speed improvement'
      };
      var target = map[pkg];
      document.querySelectorAll('#typeChips .chip').forEach(function(c){
        c.classList.toggle('active', c.getAttribute('data-val') === target);
      });
    });
  });

  // Care / retainer / quick-win buttons pre-select the engagement type
  document.querySelectorAll('[data-engage]').forEach(function(link){
    link.addEventListener('click', function(){
      var target = link.getAttribute('data-engage');
      document.querySelectorAll('#engageChips .chip').forEach(function(c){
        c.classList.toggle('active', c.getAttribute('data-val') === target);
      });
    });
  });

  // Flagship package buttons also pre-select the budget chip (Elite — $2,999)
  document.querySelectorAll('[data-budget]').forEach(function(link){
    link.addEventListener('click', function(){
      var target = link.getAttribute('data-budget');
      document.querySelectorAll('#budgetChips .chip').forEach(function(c){
        c.classList.toggle('active', c.getAttribute('data-val') === target);
      });
    });
  });

  // Order-path buttons pre-select the order route
  document.querySelectorAll('[data-route]').forEach(function(link){
    link.addEventListener('click', function(){
      var target = link.getAttribute('data-route');
      document.querySelectorAll('#routeChips .chip').forEach(function(c){
        c.classList.toggle('active', c.getAttribute('data-val') === target);
      });
    });
  });
})();

;

(function(){
  // Reveal fail-safe: never leave a section invisible
  setTimeout(function(){
    document.querySelectorAll('.reveal:not(.in)').forEach(function(el){ el.classList.add('in'); });
  }, 2600);

  /* ============ VOICE ASSISTANT (single assistant; old chatbot removed) ============ */
  var fab = document.getElementById('chatFab');
  var panel = document.getElementById('chatPanel');
  var body = document.getElementById('chatBody');
  var chipsBox = document.getElementById('chatChips');
  var form = document.getElementById('chatForm');
  var input = document.getElementById('chatInput');
  var started = false;
  /* Highlight CTAs open the voice assistant (single entry point).
     Voice-navigation work hooks in here via window.__obsVoiceNav. */
  document.querySelectorAll('[data-voice-open]').forEach(function(b){
    b.addEventListener('click', function(){ if (fab) fab.click(); });
  });

  var lead = { need:'', business:'' };
  var askedBusiness = false;

  /* Obsidian crystal mascot — the same inline SVG as the launcher and
     header avatars, stamped beside every bot message. Pure CSS motion
     (blink, bob, wave, bounce); nothing here runs under reduced motion. */
  var MASCOT_SVG = '<svg viewBox="0 0 48 48" fill="none" aria-hidden="true" focusable="false"><path d="M24 4 L37 15 L33.5 39 Q24 45.5 14.5 39 L11 15 Z" fill="#14110b" stroke="#dcb26e" stroke-width="1.6" stroke-linejoin="round"/><path d="M24 4 L29 15 L19 15 Z" fill="#f0d49a" opacity=".16"/><path d="M11 15 L19 15 L21 40 L14.5 39 Z" fill="#ffffff" opacity=".05"/><path d="M19 15 L21 40 M29 15 L27 40 M11 15 H37" stroke="#dcb26e" stroke-width="1" opacity=".4"/><g class="arm"><path d="M35.8 24 Q42 23 42.5 17.5" stroke="#dcb26e" stroke-width="2.6" stroke-linecap="round"/><circle cx="42.5" cy="16.3" r="2.1" fill="#14110b" stroke="#dcb26e" stroke-width="1.3"/></g><g class="eyes"><ellipse cx="19" cy="25" rx="3.1" ry="3.9" fill="#f4f1ea"/><ellipse cx="29" cy="25" rx="3.1" ry="3.9" fill="#f4f1ea"/><circle cx="19.5" cy="26" r="1.7" fill="#171106"/><circle cx="29.5" cy="26" r="1.7" fill="#171106"/><circle cx="18.9" cy="25.1" r=".55" fill="#ffffff"/><circle cx="28.9" cy="25.1" r=".55" fill="#ffffff"/></g><path d="M20.5 32 Q24 34.6 27.5 32" stroke="#f0d49a" stroke-width="1.7" stroke-linecap="round"/><path class="spark" d="M9 4.5 L10.1 7.9 L13.5 9 L10.1 10.1 L9 13.5 L7.9 10.1 L4.5 9 L7.9 7.9 Z" fill="#f0d49a"/></svg>';
  function mascotSpan(cls){
    return '<span class="mascot ' + cls + '" aria-hidden="true">' + MASCOT_SVG + '</span>';
  }
  function mascotBounce(){
    var svg = panel.querySelector('.mascot-head svg');
    if (!svg) return;
    svg.classList.remove('is-bouncing');
    void svg.getBoundingClientRect();
    svg.classList.add('is-bouncing');
    setTimeout(function(){ svg.classList.remove('is-bouncing'); }, 650);
  }

  var KB = {
    services: "Here's what we build at ObsidianHQ:\n\n<strong>Business Websites</strong> — premium company sites that make buyers trust you before the first call.\n<strong>Shopify Stores — $250</strong> (was $350) — your own online store with up to 50 products included, payment and shipping setup, and handover training so you can run it yourself. Domain and Shopify monthly plan are separate, in your name.\n<strong>Web Apps &amp; Software</strong> — calculators, dashboards, booking tools, custom systems.\n<strong>SEO &amp; Speed</strong> — audits, structured data and Core Web Vitals tuning so Google sends you buyers.\n\nWhich of these sounds closest to what you need?",
    price: "Clear starting prices — no vague quotes:\n\n<strong>Standard — $250</strong>: our anchor package. Up to 5 pages, custom design, basic SEO + Google Business setup, plus a <strong>FREE multi-language voice assistant</strong> (22 languages, call mode, no API cost). Delivery in <strong>6 days</strong>, <strong>3 revisions</strong> included.\n<strong>Shopify Store — $250</strong> (was $350): your own online store with up to 50 products included, premium theme customised, payment + shipping setup, domain connection, WhatsApp button, basic SEO, handover training and a <strong>FREE multi-language voice assistant</strong> (no API cost). Your domain and Shopify monthly plan are separate, in your name.\n<strong>SEO Growth — $99 one-time</strong>: for an existing website — audit, on-page fixes for up to 10 pages, 1 Google Business Profile set up or fixed, and a 30-day ranking check.\n<strong>Premium — $450</strong> (founding price): up to 10 pages, everything in Standard (free voice assistant included) plus 30 days support. Delivery in <strong>10 days</strong>, <strong>5 revisions</strong> included.\n<strong>Landing Pilot — $80</strong>: a strict-scope paid pilot — exactly one page, delivery in <strong>3 days</strong>, <strong>2 revisions</strong>. Add the voice assistant for <strong>+$50</strong>. A first step, not a full website.\n<strong>Elite — $2,999</strong> (our flagship): an immersive 3D website with an interactive hero and premium motion design, up to 15 pages, AI chatbot, advanced SEO and priority support. Delivery in <strong>21 days</strong>, <strong>8 revisions</strong> — and your first 3 months of Growth care are included.\n\nYou pay a deposit to start and the balance only on launch, with a 14-day fix guarantee after launch. Most website clients start with Standard ($250); selling products from a Facebook page? Shopify Store ($250) is the one. Which sounds right for your business?",
    elite: "Elite is our <strong>flagship</strong> — the build for brands that want to be unforgettable:\n\n<strong>Immersive 3D / interactive hero</strong> — your homepage becomes an experience visitors can explore, not just scroll.\n<strong>Premium motion design</strong> — considered animation across every page.\n<strong>Up to 15 pages</strong>, custom flagship design — everything in Premium, taken further.\n<strong>Multi-language voice assistant</strong> answering visitors out loud in their own language, around the clock — free from Standard up, no API cost.\n<strong>Advanced SEO</strong> — technical setup, structured data and speed tuning.\n<strong>Priority support</strong> — first in the queue, every time.\n<strong>First 3 months of Growth care included</strong> — hosting, updates and edits handled (the $129/mo plan, on us).\n\nPrice <strong>$2,999</strong>, delivery in <strong>21 days</strong>, <strong>8 revisions</strong> — deposit to start, balance only on launch, like every package. Want me to point you to the brief?",
    timeline: "Fast, scoped, and in writing:\n\n<strong>Landing Pilot — $80</strong>: delivery in <strong>3 days</strong>, 2 revisions.\n<strong>Standard — $250</strong>: delivery in <strong>6 days</strong>, 3 revisions.\n<strong>Premium — $450</strong>: delivery in <strong>10 days</strong>, 5 revisions.\n<strong>Elite — $2,999</strong>: delivery in <strong>21 days</strong>, 8 revisions.\n<strong>Shopify Store — $250</strong>: delivery timeline and revisions agreed in writing before we start, based on your products and content.\n\nDay 1 is discovery and your written plan, then design, build and testing on real phones, and launch with a plain-language handover summary — all inside your package timeline.",
    process: "Our process has four steps, and it's the same on every project:\n\n<strong>1. Discover</strong> — we learn your business and customers; you get a plan + scoped quote.\n<strong>2. Design</strong> — a real preview of your homepage before anything else is built.\n<strong>3. Build</strong> — mobile-first, every button and form tested by hand.\n<strong>4. Launch &amp; Grow</strong> — we launch, connect search tools, and hand over a summary of what your site does for you.\n\nNo chaos, no disappearing developer. You always know what happens next.",
    work: "Real projects, all live:\n\n<strong>Mahi International</strong> — a premium deep-teal and amber website for a chemical supplier: product catalogue of 9 products with pack size, MOQ and lead times, and one-tap WhatsApp enquiries per product.\n<strong>PAW PAW BD</strong> — SEO and growth work for a live online pet store: 221 of 223 products SEO-optimised, structured data, sale campaigns, homepage ~8s → ~9ms cached.\n\nThe Work page also has a What we deliver section and 16 live concept demos — law firms, restaurants, gyms, clinics and more — so you can see our design range. Open the Work page to explore them, then imagine your business presented like that.",
    why: "Why clients pick Obsidian over a cheaper freelancer or a template shop:\n\n<strong>Premium by design</strong> — your site is judged in ten seconds; we design to the standard of brands your clients already trust.\n<strong>Every button works</strong> — we test every link, form and tap target before handover. One dead button costs you a customer.\n<strong>Built to be found</strong> — SEO structure, speed and mobile come standard, not as an upsell.\n<strong>You talk to the founder</strong> — one accountable lead coordinating the specialist bench, in clear English wherever you're based.\n\nThat's the whole pitch: a site that looks expensive, works perfectly, and gets found.",
    tech: "We build with modern, fast technology and clean, tested code — no plugin pile-ups that break in six months. Every build is mobile-first, deployed live with a real URL, and tuned for Core Web Vitals so it opens fast on any phone and any connection, anywhere in the world.\n\nFor stores, we set up the payment options your customers already trust — cards, PayPal, Stripe and the local methods for your market.",
    team: "Obsidian is a <strong>founder-led studio with a specialist bench</strong> — every project is led personally by our founder, <strong>MD. Saif Siam</strong>, who sets the standard, coordinates the specialists and quality-checks every page before launch. He doesn't pretend to do everything alone: professional expert builders are brought in per project, per segment.\n\nEvery segment has its own specialists:\n\n<strong>Premium UI/UX design</strong> — expert designers, custom and mobile-first, never a copied template.\n<strong>Front-end development</strong> — expert builders writing clean, fast code that works on any phone, anywhere, including web apps and custom tools.\n<strong>E-commerce</strong> — store specialists for product pages, sale campaigns and card / PayPal / Stripe-friendly checkout.\n<strong>SEO &amp; performance</strong> — SEO specialists for technical audits, structured data and Core Web Vitals (including SEO fixes across 221 of 223 products for PAW PAW BD).\n<strong>Automation &amp; AI</strong> — automation experts for WhatsApp auto-replies, booking reminders, lead follow-ups and chatbots.\n<strong>Care &amp; support</strong> — care specialists for hosting, updates, backups and small edits after launch.\n\nThat's why our sites come out topnotch: a specialist on every segment, and one accountable founder-led lead from start to launch.",
    global: "Yes — Obsidian is a <strong>remote-first studio working with clients worldwide</strong>, across time zones.\n\nEverything runs online: communication in clear English by message and email, design previews you can open from anywhere, and async updates — so progress lands in your inbox without a meeting in the middle of your night. Delivery dates are agreed in writing before we start, and package prices are the same wherever you're based: <strong>Landing Pilot $80</strong>, <strong>SEO Growth $99</strong>, <strong>Standard $250</strong>, <strong>Shopify Store $250</strong> (was $350), <strong>Premium $450</strong> (founding price), <strong>Elite $2,999</strong>.\n\nTell me where you're based and what your business does, and I'll point you to the right package.",
    support: "Launch is not goodbye. You get a plain-language handover summary of everything that was built and what it does, plus a 14-day fix guarantee after launch. Premium includes <strong>30 days of support</strong>; after that, most clients continue on a <strong>Care plan from $79/mo</strong> — hosting included, plus updates, backups, security, monitoring, small edits and a monthly care report in one line. Cancel anytime. Ongoing SEO, campaigns and new features are available as follow-on work whenever you're ready.",
    contract: "Yes — we work on contract too:\n\n<strong>Care — $79/mo</strong>: hosting included, updates tested before they go live, backups, security checks, uptime &amp; speed monitoring, 30 min of small edits, bug fixes, and a plain-English monthly care report.\n<strong>Care Growth — $129/mo</strong>: everything in Care plus 60 min of edits and priority replies in 1–2 business days.\n<strong>Care Partner — $199/mo</strong>: everything in Growth plus 120 min of edits, first in the queue and a quarterly check-in.\n<strong>Studio Retainer — from $300/mo</strong>: 6 hours a month of design, development and SEO as a task queue, with a monthly report. 3-month minimum, then month-to-month.\n\nCare plans are month-to-month and cancel anytime. Redesigns, new features, domain and paid licences are never inside a plan — always quoted separately, in writing. And if you refer a business that signs with us, you choose: 10% of their first project, or one free month of Care. Open the <strong>Care &amp; Contracts</strong> page for the full lists.",
    order: "You can order two ways — your choice:\n\n<strong>Direct (outside Fiverr)</strong> — pick your package on the Order page — Shopify Store included — and send the short order brief. You get a free 15–30 min discovery call (no pitch, no obligation) and a <strong>written quote within 24–48 hours</strong>. You pay a deposit to start and the balance only on launch. Direct deposits are paid through <strong>Payoneer</strong> — we send a payment request with your invoice (invoice number as the reference), you get a receipt, and we confirm in writing once it arrives. WhatsApp is fastest; brief and email replies land within 24 hours.\n\n<strong>On Fiverr</strong> — the same studio and scope (marketplace prices shown on the gig), with Fiverr's escrow protection and our verified reviews there. Pick \"On Fiverr\" in the brief, or open the gig from the link on the Reviews page.\n\nStart free if you prefer: the <strong>Free Website &amp; Business Audit</strong> (top 5 fixes in 24–48 hours, no obligation). There's also the deeper <strong>$49 Website Health Check</strong>, credited toward any build you start afterwards.",
    reviews: "Fair question — here's the honest answer. We're a young studio, so instead of a wall of quotes we show <strong>case studies</strong> you can check: Mahi International (supplier site, WhatsApp enquiries) and PAW PAW BD (223-product SEO audit for a live pet store).\n\n<strong>Verified buyer reviews live on our Fiverr profile</strong>, where Fiverr verifies each order — and the Reviews page links straight to the gig. And if you'd like to speak to a past client first, we can arrange a <strong>reference call</strong> with a client who has agreed to take one. Open the <strong>Reviews &amp; Proof</strong> page for the full picture.",
    payment: "Simple, and built to protect you:\n\n<strong>Deposit to start</strong> — that books your project and starts the work. It's all you pay until launch.\n<strong>Balance only on launch</strong> — the rest is due when your site is live and you've seen it working. Never before.\n\nPay by card, PayPal or bank transfer — or order through Fiverr if you'd like escrow holding your payment until you approve the delivery. Every launch also carries a <strong>14-day fix guarantee</strong>.",
    revisions: "Every package includes revision rounds, so the design feels right before launch:\n\n<strong>Landing Pilot — 2 revisions · Standard — 3 · Premium — 5 · Elite — 8.</strong> Shopify Store revisions are agreed in writing before we start.\n\nA revision is a round of changes on the pages we're building — colours, photos, wording, layout. Most clients spend theirs there. A bigger change of direction mid-build is always quoted in writing first — no surprise bills.",
    hosting: "Hosting, kept simple:\n\n<strong>Included in Care</strong> — every Care plan (from <strong>$79/mo</strong>) includes hosting on our server: SSL, daily backups, security and uptime monitoring in one monthly line.\n<strong>Your domain stays yours</strong> — the domain name itself isn't in the package price (it's registered in your name, so you own it); we set it up and connect it for you.\n<strong>Prefer your own hosting?</strong> We'll build on your provider instead — Namecheap, Hostinger, Bluehost, whoever you like — and hand everything over. No lock-in, ever.",
    freeaudit: "Yes — we offer a <strong>Free Website &amp; Business Audit</strong>, and it really is free: <strong>no charge, no card, no obligation</strong>.\n\nSend us your website and we check:\n\n<strong>Speed</strong> — how fast it loads on a real phone.\n<strong>Mobile</strong> — how it looks and works where most customers meet you.\n<strong>SEO basics</strong> — titles and structure Google needs.\n<strong>Google presence</strong> — whether local customers can find you.\n<strong>WhatsApp &amp; enquiry flow</strong> — whether a visitor can reach you in one tap, and where enquiries leak.\n\nYou get your <strong>top 5 fixes</strong>, in priority order, delivered within <strong>24–48 hours</strong> — use them with us or with anyone else.\n\nClaim it two ways: tap <strong>WhatsApp</strong> below and add your website address, or open the brief — <strong>Free Audit is pre-selected</strong> there.\n\nWant deeper afterwards? The <strong>$49 Health Check</strong> is the paid, hands-on version — every button and form tested one by one — credited toward any build you start with us.",
    healthcheck: "Start free first if you like: our <strong>Free Website &amp; Business Audit</strong> checks speed, mobile, SEO basics, Google presence and your enquiry flow, with your top 5 fixes in 24–48 hours — no obligation.\n\nThe <strong>Website Health Check — $49</strong> is the deeper paid option if you already have a site:\n\nWe audit speed, SEO structure, the mobile experience, and whether every button and form actually works, tested hands-on — then hand you a detailed fix-first priority list: what to fix, in what order, and why.\n\nAnd the $49 is <strong>credited toward any build</strong> you start with us afterwards. Want one? Pick the $49 Health Check in the 2-minute brief, or ask me anything about it here.",
    sdlc: "We build with a proven <strong>SDLC model</strong> — seven stages, in order, on every project:\n\n<strong>1. Planning &amp; discovery</strong> — plan, scoped quote and delivery date in writing.\n<strong>2. Requirements</strong> — a plain-language spec of exactly what gets built.\n<strong>3. Design</strong> — a real preview of your site, approved by you first.\n<strong>4. Development</strong> — mobile-first build, with progress previews.\n<strong>5. Testing &amp; QA</strong> — every link, form and phone view checked by hand.\n<strong>6. Deployment</strong> — live on your domain, connected to search tools.\n<strong>7. Maintenance &amp; care</strong> — updates and fixes after launch.\n\nIt's why our quotes are agreed by scope and our dates hold. The Studio page walks through the full model.",
    seo: "Yes — SEO is built into how we work, not bolted on afterwards:\n\n<strong>Every build</strong> gets clean structure, proper meta tags and mobile-first speed. <strong>Standard</strong> adds basic SEO plus Google Business setup; <strong>Elite</strong> adds advanced SEO with structured data.\n<strong>Standalone SEO work</strong> starts with an audit and a fix-first priority order, then structured data so your products show rich in Google, and Core Web Vitals tuned for real phones. For PAW PAW BD we SEO-fixed 221 of 223 products.\n\nAlready have a site and only want the SEO work? The standalone <strong>SEO Growth package — $99 one-time</strong> covers a full audit, on-page fixes for up to 10 pages, titles and meta descriptions written for you, Google Search Console + sitemap setup, Google Business Profile setup or fix for 1 profile (you complete Google’s owner verification), speed quick wins, and a 30-day ranking check — no rebuild, no monthly contract.\n\nOne honest note: solid structure gets you indexed and ready to rank — rankings build over weeks, and anyone promising #1 overnight is selling you something. Want us to look at your site first? Start with the free audit — or the $49 Health Check for the deeper version.",
    chatbot: "That old chatbot is gone — this is our <strong>voice assistant</strong> now. Tap <strong>Start call</strong> and just talk: it listens, answers out loud in your language (22 languages), shows the reply as text, and guides you to the right service or package.\n\nOn your site it answers visitor questions, explains your prices and captures enquiries while you sleep — and it runs in the visitor's browser, so there is <strong>no API cost</strong>.\n\n<strong>Standard ($250)</strong>, <strong>Shopify Store ($250)</strong>, <strong>Premium ($450)</strong> and <strong>Elite</strong> include it <strong>free</strong>; on the <strong>Landing Pilot ($80)</strong> add it for <strong>+$50</strong>.\n\nTell me what your business sells and I'll point you to the right route.", 
    industries: "We've designed across a wide range — the Work page has <strong>16 live concept demos</strong> you can open and click through:\n\nLaw firms · restaurants &amp; cafés · clinics &amp; dermatology · gyms · salons · boutiques · real estate · trading &amp; manufacturing · education · industrial suppliers.\n\nReal client work runs from a B2B chemical supplier to an online pet store. The pattern is the same in every industry: premium design, the details buyers decide on, and one-tap enquiries. Which industry is yours?",
    concept: "Here's our favourite part — we work <strong>concept-first</strong>:\n\nBefore you commit to a full build, you see a <strong>real preview of your own homepage</strong> — your name, your products, your colours. Not a generic template. We sent personal concepts to 25 businesses this week alone, because seeing your own business presented at this standard makes the decision easy.\n\nThe full process keeps the same rule: you approve the design preview, then we build the rest. The Work page also has 16 live concept demos if you want to browse the range first. Shall I start yours with the 2-minute brief?",
    expensive: "Fair question — let me put the price in context:\n\nA DIY builder rents you a template forever, and still leaves the design, copy and SEO to you. A cut-price freelancer is cheaper until they disappear mid-project. Our prices are <strong>in writing and split</strong> — deposit to start, balance only when your site is live.\n\nAnd there are gentler ways in:\n<strong>Landing Pilot — $80</strong> — one page, live in 3 days; proof before you commit more.\n<strong>Standard — $250</strong> — where most clients land: a full site in 6 days.\n<strong>Shopify Store — $250</strong> (was $350) — your own store with up to 50 products, if you sell from a Facebook page today.\n<strong>Free Audit</strong> — already have a site? We check what's hurting it and send your top 5 fixes, free. The deeper <strong>$49 Health Check</strong> credits toward a build.\n\nWhich of those feels like the right size for now?",
    ownsite: "Then you're ahead of most people — the real question is whether your current site is <strong>earning its place</strong>. Start with our <strong>Free Website &amp; Business Audit</strong> — speed, mobile, SEO basics, Google presence and enquiry flow, with your top 5 fixes in 24–48 hours, no obligation. Two further options:\n\n<strong>$49 Website Health Check</strong> — the deeper paid audit — we audit design, speed, SEO and whether every button works, and hand you a fix-first priority list. Credited toward any build afterwards.\n<strong>Redesign</strong> — some of our best work. We keep what already earns its place and rebuild what doesn't — like Mahi International, rebuilt into a premium catalogue with one-tap WhatsApp enquiries.\n\nWant to start with the Health Check, or tell me what's bugging you about the current site?",
    own: "Completely yours. On final payment you own <strong>the site, its content and your accounts</strong> — no lock-in, and nothing held hostage if you ever move on. Hosting is included while you're on a Care plan, or take the site to your own hosting and domain. Your choice, always.",
    guarantee: "You're covered three ways:\n\n<strong>Balance only on launch</strong> — you never pay in full before you've seen your site live.\n<strong>14-day fix guarantee</strong> — anything that breaks, or doesn't match what we agreed, within 14 days of launch: we fix it free.\n<strong>Care cancels anytime</strong> — month-to-month, no lock-in, and the site stays yours either way.\n\nWant a marketplace in the middle too? Order through Fiverr and your payment sits in escrow until you approve the delivery.",
    startinfo: "Starting is light — I need very little from you:\n\n<strong>Your business details</strong> — name, what you sell, where you're based.\n<strong>Your products or services</strong> — a simple list is plenty.\n<strong>Any photos you have</strong> — no photos or written content yet? We handle that in the plan, and you approve everything before it goes live.\n\nThe 2-minute brief collects exactly this — then a free discovery call and a written quote within 24–48 hours.",
    human: "Honest answer: I'm <strong>Obsidian's scripted assistant</strong> — I reply instantly from the studio's playbook, but I'm not a live human, and I'd never pretend to be.\n\nFor a real conversation, message <strong>Saif — the founder</strong> — directly on WhatsApp. He leads every project and quality-checks every build, and WhatsApp is where he replies fastest. Tap the green button below; your first message is already written.",
    contact: "Fastest first: <strong>WhatsApp</strong> — tap the green button below and you'll be chatting with Saif, the founder, directly. Your first message is already written.\n\nPrefer email? <strong>hello@obsidianhq.studio</strong> — replies land within 24 hours. Or fill the 2-minute brief and we'll reply with a plan and a scoped quote — price agreed in writing."
  };

  var NEED_REPLY = {
    website: "A business website is the highest-ROI move most companies make — it's your salesperson that works 24/7.\n\nHere's how we'd do yours: a premium custom design (never a copied template), your products or services presented with the details buyers actually decide on, WhatsApp and call buttons that work on the first tap, and SEO structure baked in from day one.\n\nStarting prices: <strong>Standard $250</strong> (6 days, 3 revisions), <strong>Premium $450</strong> (10 days, 5 revisions, with AI chatbot), or the one-page <strong>Landing Pilot $80</strong> (3 days, 2 revisions) if you want to start small. Most businesses pick Standard — which fits you best?",
    store: "Smart move — a Facebook page rents you an audience; your own store <strong>owns</strong> the customer.\n\nOur <strong>Shopify Store package is $250</strong> (was $350): premium theme customised to your brand, <strong>up to 50 products</strong> uploaded with photos, prices and collections, payment + shipping setup, domain connection, WhatsApp button, basic SEO, and handover training so you can add products and run orders yourself. Your domain and Shopify monthly plan are separate, in your name — you own the store.\n\nYou can order it directly on the <strong>Order page</strong> (Shopify Store is pre-selectable there), or tell me what you sell and I'll point you right.",
    webapp: "A custom web app is where we really shine — when a template can't do what your business needs.\n\nCalculators, dashboards, booking tools, internal systems: we scope it to your exact workflow, show you a working preview at every stage, and ship tested, documented code deployed live. The concept demos on our Work page show the standard we design and build to.\n\nTell me what the tool needs to do, and I'll tell you honestly if it's a week of work or a bigger build.",
    seo: "SEO is the difference between a website and a website that <strong>pays for itself</strong>.\n\nOur approach: a technical audit with a fix-first priority order (we fix what moves the needle first), structured data so your products appear rich in search results, and Core Web Vitals tuned for real phones — most stores we audit are losing buyers to a 9-second load time they don't even know about.\n\nFor PAW PAW BD we SEO-fixed 221 of 223 products and rebuilt the store's search structure. We'd start yours with the same audit.",
    redesign: "A redesign is our favourite kind of project — because the before/after sells itself.\n\nWe audit what you have: design, speed, search visibility, and whether every button actually works (you'd be surprised). Then we rebuild what matters and keep what already earns its place. Our Mahi International rebuild took a basic supplier site to a premium deep-teal and amber design where enquiries land straight on WhatsApp.\n\nYour customers judge you in ten seconds. Let's make those ten seconds count."
  };

  function scrollDown(){ requestAnimationFrame(function(){ body.scrollTop = body.scrollHeight; setTimeout(function(){ body.scrollTop = body.scrollHeight; },60); }); }
  function addMsg(html, who){
    if (who === 'user') {
      var d = document.createElement('div');
      d.className = 'msg user';
      d.textContent = html;
      body.appendChild(d);
      scrollDown();
      return d;
    }
    /* Bot messages sit beside the mascot avatar. */
    var row = document.createElement('div');
    row.className = 'msg-row';
    row.innerHTML = mascotSpan('mascot-sm');
    var b = document.createElement('div');
    b.className = 'msg bot';
    b.innerHTML = html;
    row.appendChild(b);
    body.appendChild(row);
    scrollDown();
    return b;
  }
  function addCta(){
    var a = document.createElement('a');
    a.className = 'chat-cta';
    a.href = '/studio';
    a.innerHTML = 'Build my 2-minute brief <span aria-hidden="true">→</span>';
    a.addEventListener('click', function(){ closeChat(); });
    body.appendChild(a);
    scrollDown();
  }
  /* WhatsApp handoff — offered whenever intent is high. The message is
     prefilled with whatever the visitor has already told the assistant. */
  var WA_NUMBER = '8801581979780';
  function waLink(){
    var msg = 'Hi ObsidianHQ, I want a website for my business.';
    if (lead.business) {
      msg += ' My business: ' + lead.business + '.';
    } else if (lead.need) {
      var label = { website:'a business website', store:'an online store', webapp:'a custom web app', seo:'SEO help', redesign:'a website redesign' }[lead.need] || lead.need;
      msg += ' I am interested in ' + label + '.';
    }
    return 'https://wa.me/' + WA_NUMBER + '?text=' + encodeURIComponent(msg);
  }
  function addWaCta(){
    var a = document.createElement('a');
    a.className = 'chat-cta wa';
    a.href = waLink();
    a.target = '_blank';
    a.rel = 'noopener';
    a.innerHTML = '<svg width="17" height="17" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 0 1-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 0 1-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 0 1 2.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0 0 12.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 0 0 5.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 0 0-3.48-8.413Z"/></svg> Chat on WhatsApp';
    body.appendChild(a);
    scrollDown();
  }
  function setChips(list){
    chipsBox.innerHTML = '';
    list.slice(0,6).forEach(function(label){
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'chip';
      b.textContent = label;
      b.addEventListener('click', function(){ mascotBounce(); handleUser(label); });
      chipsBox.appendChild(b);
    });
  }
  function botSay(html, chips, cta, delay, wa){
    var t = document.createElement('div');
    t.className = 'msg-row';
    t.innerHTML = mascotSpan('mascot-sm') + '<div class="msg bot typing"><i></i><i></i><i></i></div>';
    body.appendChild(t); scrollDown();
    setTimeout(function(){
      t.remove();
      addMsg(html, 'bot');
      if (window.__obsSpeak) window.__obsSpeak(html);
      if (cta) addCta();
      if (wa) addWaCta();
      if (chips) setChips(chips); else setChips([]);
    }, delay || 750);
  }

  var MAIN_CHIPS = ['Free audit','What does it cost?','How long does it take?','How does it work?','Packages & care plans','I need a website','Online store','Web app / software','SEO help','See your work','Chat on WhatsApp'];

  function needFromText(text){
    var t = text.toLowerCase();
    if (/(store|shop|e-?commerce|sell online|daraz|facebook page)/.test(t)) return 'store';
    if (/(app|software|dashboard|tool|system|calculator|booking)/.test(t)) return 'webapp';
    if (/(seo|google|rank|speed|slow|traffic)/.test(t)) return 'seo';
    if (/(redesign|old site|existing|fix my|rebuild|upgrade)/.test(t)) return 'redesign';
    if (/(website|web site|site|page|landing)/.test(t)) return 'website';
    return '';
  }

  function afterNeed(){
    if (!askedBusiness) {
      askedBusiness = true;
      botSay("One quick question so I can point you exactly right: <strong>what does your business sell, and where are you based?</strong>\n\n(For example: \"Clothing boutique in Austin\" or \"SaaS startup in Berlin\" — one line is plenty.)", null, false, 600);
    } else {
      botSay("Ready when you are — the brief takes two minutes and gets you a written plan and a scoped quote — price agreed in writing. No commitment, no vague \"let's see\".", ['How long does it take?','What does it cost?','How does the process work?'], true, 600);
    }
  }

  function handleUser(text){
    window.__obsLastUser = text;
    addMsg(text, 'user');
    setChips([]);
    if (window.__obsNavHandle && window.__obsNavHandle(text)) return;
    var t = text.toLowerCase().trim();

    /* Bangla / Roman Bangla -> Bangla text answer (SAIF Dec 9 PC feedback).
       Voice summary already localised via tpl(); text now matches. */
    var __det = window.__obsDetectLang ? window.__obsDetectLang(text) : null;
    if (__det === 'bn-BD') {
      var BN_CHIPS = ['দাম কত?','সার্ভিস কী কী?','কতদিন লাগবে?','Free audit'];
      if (/(shopify|শপিফাই|online store|অনলাইন (স্টোর|দোকান)|dokan|store lagbe)/.test(t)) { botSay("<strong>Shopify Store — $250</strong> (আগে $350): আপনার নিজের অনলাইন স্টোর, <strong>৫০টি পর্যন্ত প্রোডাক্ট</strong> আপলোডসহ, প্রিমিয়াম থিম কাস্টমাইজ, পেমেন্ট + শিপিং সেটআপ, ডোমেইন কানেকশন, WhatsApp বাটন, বেসিক SEO আর হ্যান্ডওভার ট্রেনিং। ডোমেইন আর Shopify মাসিক প্ল্যান আলাদা, আপনার নামে থাকবে। Standard, Shopify, Premium-এ multi-language voice assistant <strong>free</strong>।", BN_CHIPS, true, 700, true); return; }
      if (/(seo|এসইও|google|গুগল)/.test(t)) { botSay("<strong>SEO Growth — এককালীন $99</strong>: পুরো অডিট, ১০টি পর্যন্ত পেজের অন-পেজ ফিক্স, টাইটেল ও মেটা ডেসক্রিপশন, Search Console + sitemap সেটআপ, ১টি Google Business Profile সেটআপ/ফিক্স, স্পিড কুইক উইন আর ৩০ দিনের র‍্যাংকিং চেক। কোনো মাসিক কন্ট্রাক্ট নেই।", BN_CHIPS, true, 700); return; }
      if (/(audit|অডিট|free|ফ্রি)/.test(t)) { botSay("<strong>Free Website &amp; Business Audit — $0</strong>: স্পিড, মোবাইল, SEO বেসিক, Google উপস্থিতি আর এনকোয়ারি ফ্লো চেক করে <strong>সেরা ৫টি ফিক্স</strong> ২৪–৪৮ ঘণ্টায় পাঠিয়ে দিই। কোনো বাধ্যবাধকতা নেই।", BN_CHIPS, true, 700, true); return; }
      if (/(book|বুক|call|কল|kotha bolte|কথা বলতে)/.test(t)) { botSay("অবশ্যই। <strong>Free discovery call</strong> বুক করতে পারেন — ১৫–৩০ মিনিট, কোনো চাপ নেই। Booking page-এ আপনার সুবিধামতো সময় দিন, আমরা ২৪ ঘণ্টার মধ্যে ব্যক্তিগতভাবে কনফার্ম করব। অথবা WhatsApp-এ সরাসরি Saif-এর সাথে কথা বলুন।", BN_CHIPS, true, 700, true); return; }
      if (/(order|অর্ডার|kinte|কিনতে|payment|পেমেন্ট|pay)/.test(t)) { botSay("অর্ডার সহজ: Order page-এ প্যাকেজ বেছে ছোট্ট brief পাঠান। <strong>Free discovery call</strong> আর <strong>২৪–৪৮ ঘণ্টায় লিখিত quote</strong> পাবেন। শুরুতে deposit, বাকি টাকা শুধু launch-এর পর। Direct deposit <strong>Payoneer</strong>-এ, invoiceসহ payment request পাঠাই।", BN_CHIPS, true, 700, true); return; }
      if (/(kotodin|কতদিন|somoy|সময়|kobe|কবে|timeline|din lagbe)/.test(t)) { botSay("সময় লাগে: <strong>Landing Pilot $80 — ৩ দিন</strong>, <strong>Standard $250 — ৬ দিন</strong>, <strong>Premium $450 — ১০ দিন</strong>, <strong>Elite $2,999 — ২১ দিন</strong>। Shopify Store-এর সময় প্রোডাক্ট ও কনটেন্ট অনুযায়ী শুরুর আগেই লিখিতভাবে ঠিক হয়।", BN_CHIPS, true, 700); return; }
      if (/(dam|দাম|koto|কত|price|cost|package|প্যাকেজ|taka|টাকা)/.test(t)) { botSay("আমাদের দাম পরিষ্কার: <strong>Landing Pilot — $80</strong> (এক পেজ, ৩ দিন), <strong>Standard — $250</strong> (৬ দিন, voice assistant free), <strong>Shopify Store — $250</strong> (আগে $350, ৫০টি পর্যন্ত প্রোডাক্ট), <strong>SEO Growth — এককালীন $99</strong>, <strong>Premium — $450</strong> (১০ দিন), <strong>Elite — $2,999</strong>। শুরুতে deposit, বাকি শুধু launch-এর পর। কোনটা আপনার ব্যবসার জন্য ঠিক মনে হয়?", BN_CHIPS, true, 700, true); return; }
      if (/(service|সার্ভিস|seba|সেবা|ki ki|কী কী|koren|করেন|banan|বানান)/.test(t)) { botSay("আমরা বানাই: <strong>Business Website</strong> — প্রিমিয়াম কোম্পানি সাইট, <strong>Shopify Store — $250</strong> — নিজের অনলাইন স্টোর, <strong>Web App ও Software</strong> — ক্যালকুলেটর, ড্যাশবোর্ড, বুকিং টুল, আর <strong>SEO ও Speed</strong> — যাতে Google থেকে ক্রেতা আসে। কোনটা আপনার দরকারের কাছাকাছি?", BN_CHIPS, true, 700); return; }
      if (/(website|ওয়েবসাইট|site|সাইট|lagbe|লাগবে|chai|চাই)/.test(t)) { botSay("খুব ভালো সিদ্ধান্ত। আপনার ব্যবসার জন্য প্রিমিয়াম কাস্টম ওয়েবসাইট বানিয়ে দেব — মোবাইল-ফার্স্ট, WhatsApp বাটন, SEO structureসহ। <strong>Standard $250</strong> (৬ দিন) বেশিরভাগ ব্যবসার পছন্দ, ছোট করে শুরু করতে চাইলে <strong>Landing Pilot $80</strong> (এক পেজ, ৩ দিন)। আপনার ব্যবসা কী বিক্রি করে, এক লাইনে বলুন তো?", BN_CHIPS, true, 700, true); return; }
      botSay("আমি Obsi, ObsidianHQ-এর voice assistant। <strong>ওয়েবসাইট, Shopify স্টোর, SEO, দাম বা সময়</strong> — কোনটা জানতে চান? বাংলায়ই বলুন, আমি বাংলায় উত্তর দেব।", BN_CHIPS, false, 650);
      return;
    }

    // If we're waiting for the business description, capture it
    if (askedBusiness && !lead.business && text !== 'Start my brief' && text !== 'Free audit' && !needFromText(text) && !/(cost|price|long|process|work|hi|hello|thanks|elite|flagship|3d|expensive|already|health|free|audit|whatsapp|human|bot|revision|hosting|domain|chatbot|payment|deposit|guarantee|industr|concept|sdlc|own)/.test(t) && text.length > 2) {
      lead.business = text;
      botSay("Perfect — <strong>" + escapeHtml(text) + "</strong>. Businesses like yours are exactly who we build for.\n\nHere's my honest recommendation: start with the two-minute brief. Package prices — <strong>Standard $250</strong> (6 days, 3 revisions), <strong>Shopify Store $250</strong> (was $350, up to 50 products) if you sell products, <strong>Premium $450</strong> (10 days, 5 revisions), the one-page <strong>Landing Pilot $80</strong> (3 days, 2 revisions), <strong>SEO Growth $99</strong> for an existing site, or <strong>Elite $2,999</strong> (21 days, 8 revisions) if you want the immersive 3D flagship. Most clients tell us seeing their own name and products in the design is what made the decision easy.", ['What does it cost?','How long does it take?','Start my brief'], true, 800, true);
      return;
    }

    if (text === 'Start my brief') {
      botSay("Excellent choice. The brief form is right below — pick what you need, add your business name, copy it, and send it to us. I'll close this chat and take you straight there.", null, true, 500);
      return;
    }
    if (/^(hi|hii+|hello|hey|assalamu|salam|aoa)\b/.test(t)) {
      botSay("Hello, and welcome to ObsidianHQ. Great timing — we're currently booking new projects for <strong>December 2026</strong>.\n\nI can help you figure out exactly what your business needs online. What are you thinking about?", MAIN_CHIPS, false, 600);
      return;
    }
    if (/(thank|shukria|dhonnobad)/.test(t)) {
      botSay("You're most welcome. If you'd like, the next step is the two-minute brief — it gets you a written plan and a scoped quote, with zero commitment. Either way, thanks for stopping by Obsidian.", ['Start my brief','See your work'], true, 600);
      return;
    }
    if (/(let'?s (start|do it|go)|sign me up|i'?m ready|book (a|the|my) (call|project|slot)|get started|ready to (start|go))/.test(t)) {
      botSay("Love it — let's get you moving. Two fast routes:\n\n<strong>The 2-minute brief</strong> — tap below, tell us what you need, and you'll get a free discovery call plus a written quote within 24–48 hours.\n<strong>WhatsApp</strong> — talk to Saif, the founder, right now; your first message is already written.\n\nNothing to pay up front beyond a deposit — the balance is due only when your site is live.", ['What does it cost?','How long does it take?'], true, 700, true);
      return;
    }
    if (/(are you (a |an )?(human|bot|robot|ai|real|person)|is (this|it) (a |an )?(bot|chatbot|robot|ai|human|real person)|am i talking to (a )?(bot|human|robot|person)|live (human|person|agent)|real person)/.test(t)) {
      botSay(KB.human, ['Start my brief','What does it cost?'], false, 600, true);
      return;
    }
    if (/(too expensive|expensive|pricey|too (much|high|dear)|cheaper|discount|can'?t afford|out of my budget|lower (the )?price|best price)/.test(t)) {
      botSay(KB.expensive, ['Start my brief','See your work'], true, 800, true);
      return;
    }
    if (/(already have (a |my )?(website|site|web site)|i have a (website|site|web site)|existing (website|site)|my current (website|site))/.test(t)) {
      botSay(KB.ownsite, ['Start my brief','What does it cost?'], true, 800, true);
      return;
    }
    if (text === 'Free audit' || /(free audit|free website audit|free business audit|free check|free review of my|do you (offer|do) a free)/.test(t)) {
      botSay(KB.freeaudit, ['Start my brief','What does it cost?'], true, 800, true);
      return;
    }
    if (/(health check|check my (site|website)|review my (site|website)|49)/.test(t)) {
      botSay(KB.healthcheck, ['Free audit','Start my brief','What does it cost?'], true, 800);
      return;
    }
    if (/\baudit\b/.test(t)) {
      botSay(KB.freeaudit, ['Start my brief','What does it cost?'], true, 800, true);
      return;
    }
    if (text === 'Packages & care plans') {
      botSay(KB.price, ['Care plans','How long does it take?','Start my brief'], true, 800, true);
      return;
    }
    if (/(elite|flagship|3d|three-d|immersive|interactive hero)/.test(t) || text === 'Elite 3D flagship') {
      botSay(KB.elite, ['What does it cost?','Start my brief'], true, 800);
      return;
    }
    if (/(cost|price|charge|budget|quote|koto|dam|taka|rate|দাম|কত)/.test(t)) {
      botSay(KB.price, ['How long does it take?','Care plans','Start my brief'], true, 800, true);
      return;
    }
    if (/(payment|deposit|balance|installment|instalment|escrow|paypal|pay you|how.*pay|when.*pay)/.test(t)) {
      botSay(KB.payment, ['What does it cost?','Start my brief'], true, 800, true);
      return;
    }
    if (/(guarantee|refund|money ?back|warranty|what if (it|something|the site) (breaks|fails|goes wrong))/.test(t)) {
      botSay(KB.guarantee, ['Start my brief','What does it cost?'], true, 800);
      return;
    }
    if (/(do i own|own (my|the) (site|website|content)|ownership|lock-?in|locked in|hostage|is the (site|website) mine)/.test(t)) {
      botSay(KB.own, ['Start my brief'], true, 700);
      return;
    }
    if (/(time ?zone|my country|your country|work in my|work with my)/.test(t)) {
      botSay(KB.global, ['Start my brief','What does it cost?'], true, 800);
      return;
    }
    if (/(how long|timeline|duration|time|deadline|fast|quick)/.test(t)) {
      botSay(KB.timeline, ['What does it cost?','Start my brief'], true, 800);
      return;
    }
    if (/(revision|revisions|how many (changes|edits)|rounds of (changes|edits)|change requests)/.test(t)) {
      botSay(KB.revisions, ['What does it cost?','Start my brief'], true, 800);
      return;
    }
    if (/(sdlc|life cycle|methodology|agile|waterfall|development (process|model|stages)|how do you build|testing process)/.test(t)) {
      botSay(KB.sdlc, ['How does it work?','Start my brief'], false, 800);
      return;
    }
    if (/(what do you need|need from me|what should i (send|give|provide|prepare)|what do i need to (give|send|provide))/.test(t)) {
      botSay(KB.startinfo, ['Start my brief'], true, 700);
      return;
    }
    if (/(process|how (does|do) (it|you) work|steps|start)/.test(t)) {
      botSay(KB.process, MAIN_CHIPS, false, 800);
      return;
    }
    if (/(care plan|retainer|contract|monthly|ongoing|subscription)/.test(t) || text === 'Care plan / contract work') {
      botSay(KB.contract, ['Start my brief','What does it cost?'], true, 800);
      return;
    }
    if (/(fiverr|direct|order|checkout|buy now|how (do|can) i (order|buy|start))/.test(t) || text === 'Order direct or Fiverr?') {
      botSay(KB.order, ['Start my brief','What does it cost?'], true, 800, true);
      return;
    }
    if (/(review|testimonial|rating|feedback|reference)/.test(t) || text === 'Reviews & proof') {
      botSay(KB.reviews, ['See your work','Start my brief'], true, 800);
      return;
    }
    if (/(work|portfolio|example|projects|clients|proof|previous)/.test(t) || text === 'See your work') {
      botSay(KB.work, MAIN_CHIPS, false, 800);
      return;
    }
    if (/(why|choose|different|better|trust|reliable)/.test(t)) {
      botSay(KB.why, ['Start my brief','See your work'], true, 800);
      return;
    }
    if (/(team|skill|talent|expert|founder|who (builds|makes|will)|qualified|experience)/.test(t)) {
      botSay(KB.team, ['Start my brief','See your work'], true, 800);
      return;
    }
    if (/(country|worldwide|remote|time ?zone|international|abroad|outside|location|where are you|based)/.test(t)) {
      botSay(KB.global, ['Start my brief','What does it cost?'], true, 800);
      return;
    }
    if (/(contact|phone|whatsapp|call|talk|number|email|reach (you|us))/.test(t)) {
      botSay(KB.contact, ['Start my brief','I need a website','Online store'], true, 700, true);
      return;
    }
    if (/(hosting|domain|ssl|server|where.*host)/.test(t)) {
      botSay(KB.hosting, ['Care plan / contract work','Start my brief'], true, 800);
      return;
    }
    if (/(support|maintain|maintenance|after|update|hosting|domain)/.test(t)) {
      botSay(KB.support, ['Care plan / contract work','Start my brief'], true, 800);
      return;
    }
    if (/(tech|technology|wordpress|react|stack|language|code)/.test(t)) {
      botSay(KB.tech, MAIN_CHIPS, false, 800);
      return;
    }
    if (/(seo|google|search engine|ranking|search visibility)/.test(t)) {
      botSay(KB.seo, ['Start my brief','See your work'], true, 800);
      return;
    }
    if (/(chat ?bot|chat widget|live chat)/.test(t)) {
      botSay(KB.chatbot, ['What does it cost?','Start my brief'], true, 800);
      return;
    }
    if (/(industr|sectors?|niches?|do you (build|make|work) (for|with)|law firms|restaurants|clinics|gyms|salons|boutiques|real estate|cafes|cafés)/.test(t)) {
      botSay(KB.industries, ['I need a website','See your work','Start my brief'], false, 800);
      return;
    }
    if (/(concept|demo|preview|see (it|the design|my site) (first|before)|before (i|you) (pay|commit|decide))/.test(t)) {
      botSay(KB.concept, ['Start my brief','See your work'], true, 800, true);
      return;
    }
    if (/(service|offer|do you do|what can)/.test(t)) {
      botSay(KB.services, MAIN_CHIPS, false, 800);
      return;
    }

    var need = needFromText(text);
    if (need) {
      lead.need = need;
      botSay(NEED_REPLY[need], null, false, 850);
      setTimeout(afterNeed, 1400);
      return;
    }

    botSay("I want to give you the right answer, not a generic one — so tell me a little more. Are you looking for a <strong>website</strong> for your business, an <strong>online store</strong>, a <strong>custom web app</strong>, or <strong>SEO help</strong> for a site you already have?\n\nPick one below, describe your business in a line or two — or tap the WhatsApp button and talk to Saif directly.", ['Chat on WhatsApp','What does it cost?','See your work','Start my brief'], false, 700, true);
  }

  function escapeHtml(s){
    return s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
  }

  function openChat(){
    panel.classList.add('open');
    document.body.classList.add('chat-open');
    panel.setAttribute('aria-hidden','false');
    fab.classList.add('hide');
    if (!started) {
      started = true;
      botSay("Welcome to <strong>ObsidianHQ</strong> — websites, stores and web apps for businesses worldwide, built remotely across time zones.\n\nQuick honesty note: I'm the studio's <strong>voice assistant</strong> — tap Start call and talk to me in your language, or type here. I answer instantly from our playbook (prices, timelines, process, all of it), and when you're ready for a human, I'll hand you straight to Saif, the founder, on WhatsApp.\n\nWe're now booking projects for <strong>December 2026</strong>. Already have a site? Start with a <strong>free Website &amp; Business Audit</strong> — top 5 fixes in 24–48 hours, no obligation. Most clients start with <strong>Standard $250</strong> (6 days, 3 revisions); selling from a Facebook page? <strong>Shopify Store is $250</strong> (was $350, up to 50 products). Standard, Shopify, Premium and Elite include our multi-language voice assistant free; Pilot add-on is +$50. Premium is $450, there's an $80 Landing Pilot and $99 SEO Growth — and Elite ($2,999) is our flagship immersive 3D build.\n\nSo — what are you thinking about?", MAIN_CHIPS, false, 500);
    }
    setTimeout(function(){ input.focus(); }, 350);
  }
  function closeChat(){
    panel.classList.remove('open');
    document.body.classList.remove('chat-open');
    panel.setAttribute('aria-hidden','true');
    fab.classList.remove('hide');
  }
  fab.addEventListener('click', openChat);
  document.getElementById('chatClose').addEventListener('click', closeChat);
  form.addEventListener('submit', function(e){
    e.preventDefault();
    var v = input.value.trim();
    if (!v) return;
    input.value = '';
    handleUser(v);
  });

  /* Voice assistant (honest scripted, multi-language): speech in + speech
     out using the browser's built-in engines. Replies still come from the
     scripted playbook above; voice reads a short summary in the selected
     language, full detail stays in the English text bubble. No robotic
     stream fallback — if the device has no good voice for a language we
     say so clearly instead of playing a cheap voice. */
  (function(){
    var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    var LANGS = [
      ['en-US','English'],['bn-BD','বাংলা'],['hi-IN','हिन्दी'],['ur-PK','اردو'],
      ['ar-SA','العربية'],['es-ES','Español'],['fr-FR','Français'],['de-DE','Deutsch'],
      ['pt-PT','Português'],['it-IT','Italiano'],['sq-AL','Shqip'],['el-GR','Ελληνικά'],
      ['nl-NL','Nederlands'],['ru-RU','Русский'],['tr-TR','Türkçe'],['id-ID','Bahasa Indonesia'],
      ['ms-MY','Bahasa Melayu'],['pl-PL','Polski'],['sv-SE','Svenska'],['zh-CN','中文'],
      ['ja-JP','日本語'],['ko-KR','한국어']
    ];
    /* Short spoken summaries per language (rule-based templates, prices
       plain). greet/price/services/shopify/seo/timeline/other */
    var T = {
      en:{greet:'Hello, I\'m Obsi, your ObsidianHQ voice assistant. I\'ll guide you on this journey. What do you need: a website, a Shopify store, SEO, or our prices?',price:'Our prices: Landing Pilot 80 dollars, Standard website 250, Shopify Store 250, Premium 450, SEO Growth 99 one-time, and Elite 2,999. Full detail is in the text above.',services:'We build premium business websites, Shopify stores and SEO growth. Detail is in the text above.',shopify:'Our Shopify Store is 250 dollars, up to 50 products, with payment, shipping, domain connection, WhatsApp button and handover training.',seo:'SEO Growth is 99 dollars one-time: technical fixes, on-page optimisation and Google Business Profile setup.',time:'Most websites take about a week from brief to launch. Detail is in the text above.',other:'I have answered in the text above. Ask me about services, prices, Shopify, SEO or timelines.',book:'You can book a free call with Saif, our founder. I can take you to the booking page now.',order:'Ordering is simple. Choose your package, tell us about your business, and we send a payment request with an invoice.',audit:'Our free audit gives you the top fixes for your website and business, within twenty-four to forty-eight hours, with no obligation.',still:'Are you still there? Ask me about services or prices, or tap End call.',bye:'Thank you for calling ObsidianHQ. Goodbye.'},
      bn:{greet:'হ্যালো, আমি Obsi, আপনার ObsidianHQ ভয়েস অ্যাসিস্ট্যান্ট। এই যাত্রায় আমি আপনাকে গাইড করব। আপনার কী দরকার: ওয়েবসাইট, Shopify স্টোর, SEO, নাকি আমাদের দাম?',price:'আমাদের দাম: ল্যান্ডিং পাইলট ৮০ ডলার, স্ট্যান্ডার্ড ওয়েবসাইট ২৫০, শপিফাই স্টোর ২৫০, প্রিমিয়াম ৪৫০, এসইও গ্রোথ এককালীন ৯৯, আর এলিট ২,৯৯৯ ডলার। বিস্তারিত উপরের লেখায় আছে।',services:'আমরা প্রিমিয়াম বিজনেস ওয়েবসাইট, শপিফাই স্টোর আর এসইও গ্রোথ বানাই। বিস্তারিত উপরের লেখায় আছে।',shopify:'শপিফাই স্টোর ২৫০ ডলার, ৫০টি পর্যন্ত প্রোডাক্ট, পেমেন্ট, শিপিং, ডোমেইন কানেকশন, হোয়াটসঅ্যাপ বাটন আর হ্যান্ডওভার ট্রেনিংসহ।',seo:'এসইও গ্রোথ এককালীন ৯৯ ডলার: টেকনিক্যাল ফিক্স, অন-পেজ অপ্টিমাইজেশন আর গুগল বিজনেস প্রোফাইল সেটআপ।',time:'বেশিরভাগ ওয়েবসাইট ব্রিফ থেকে লঞ্চ পর্যন্ত প্রায় এক সপ্তাহ লাগে।',other:'উত্তর উপরের লেখায় দিয়েছি। সার্ভিস, দাম, শপিফাই, এসইও বা সময় নিয়ে জিজ্ঞেস করুন।',book:'আপনি Saif-এর সাথে free call বুক করতে পারেন। আমি এখনই booking page-এ নিয়ে যেতে পারি।',order:'অর্ডার সহজ। প্যাকেজ বেছে ব্যবসার কথা বলুন, আমরা invoiceসহ payment request পাঠাব।',audit:'আমাদের free audit-এ ওয়েবসাইট ও ব্যবসার সেরা ফিক্সগুলো ২৪ থেকে ৪৮ ঘণ্টায় পাবেন, কোনো বাধ্যবাধকতা ছাড়াই।',still:'আপনি কি এখনো আছেন? সার্ভিস বা দাম নিয়ে জিজ্ঞেস করুন, অথবা কল শেষ করুন।',bye:'ObsidianHQ-তে কল করার জন্য ধন্যবাদ। বিদায়।'},
      hi:{greet:'नमस्ते, मैं Obsi हूँ, आपका ObsidianHQ वॉइस असिस्टेंट। इस सफ़र में मैं आपकी मदद करूँगा। आपको क्या चाहिए: वेबसाइट, Shopify स्टोर, SEO या हमारी कीमतें?',price:'हमारी कीमतें: लैंडिंग पायलट 80 डॉलर, स्टैंडर्ड वेबसाइट 250, Shopify स्टोर 250, प्रीमियम 450, SEO ग्रोथ एक बार 99, और एलीट 2,999 डॉलर।',services:'हम प्रीमियम बिज़नेस वेबसाइट, Shopify स्टोर और SEO बनाते हैं।',shopify:'Shopify स्टोर 250 डॉलर है, 50 प्रोडक्ट तक, पेमेंट, शिपिंग, डोमेन कनेक्शन और WhatsApp बटन के साथ।',seo:'SEO ग्रोथ एक बार 99 डॉलर है।',time:'ज़्यादातर वेबसाइट करीब एक हफ़्ते में तैयार होती हैं।',other:'जवाब ऊपर टेक्स्ट में दिया है।'},
      ur:{greet:'ہیلو، میں Obsi ہوں، آپ کا ObsidianHQ وائس اسسٹنٹ۔ اس سفر میں میں آپ کی رہنمائی کروں گا۔ آپ کو کیا چاہیے: ویب سائٹ، Shopify اسٹور، SEO یا ہماری قیمتیں؟',price:'ہماری قیمتیں: لینڈنگ پائلٹ 80 ڈالر، اسٹینڈرڈ ویب سائٹ 250، Shopify اسٹور 250، پریمیم 450، SEO گروتھ ایک بار 99، اور ایلیٹ 2,999 ڈالر۔',services:'ہم پریمیم بزنس ویب سائٹس، Shopify اسٹورز اور SEO بناتے ہیں۔',shopify:'Shopify اسٹور 250 ڈالر ہے، 50 پروڈکٹس تک۔',seo:'SEO گروتھ ایک بار 99 ڈالر ہے۔',time:'زیادہ تر ویب سائٹس تقریباً ایک ہفتے میں تیار ہوتی ہیں۔',other:'جواب اوپر متن میں دیا ہے۔'},
      ar:{greet:'مرحبًا، أنا Obsi، مساعد ObsidianHQ الصوتي. سأرشدك في هذه الرحلة. ماذا تحتاج: موقعًا إلكترونيًا، متجر Shopify، سيو، أم أسعارنا؟',price:'أسعارنا: لاندينغ بايلوت 80 دولارًا، الموقع القياسي 250، متجر شوبيفاي 250، بريميوم 450، نمو السيو 99 مرة واحدة، وإليت 2,999 دولارًا.',services:'نبني مواقع أعمال احترافية ومتاجر شوبيفاي ونمو سيو.',shopify:'متجر شوبيفاي 250 دولارًا، حتى 50 منتجًا، مع الدفع والشحن وربط النطاق وزر واتساب.',seo:'نمو السيو 99 دولارًا مرة واحدة.',time:'تستغرق معظم المواقع حوالي أسبوع.',other:'أجبت في النص أعلاه.'},
      es:{greet:'Hola, soy Obsi, tu asistente de voz de ObsidianHQ. Te guiaré en este viaje. ¿Qué necesitas: un sitio web, una tienda Shopify, SEO o nuestros precios?',price:'Nuestros precios: Landing Pilot 80 dólares, sitio Standard 250, tienda Shopify 250, Premium 450, SEO Growth 99 pago único y Elite 2.999 dólares.',services:'Creamos sitios web premium, tiendas Shopify y crecimiento SEO.',shopify:'La tienda Shopify cuesta 250 dólares, hasta 50 productos, con pagos, envíos, dominio y botón de WhatsApp.',seo:'SEO Growth cuesta 99 dólares, pago único.',time:'La mayoría de los sitios tardan una semana aproximadamente.',other:'He respondido en el texto de arriba.'},
      fr:{greet:'Bonjour, je suis Obsi, votre assistant vocal ObsidianHQ. Je vous guiderai dans ce parcours. Que vous faut-il : un site web, une boutique Shopify, du SEO ou nos prix ?',price:'Nos prix : Landing Pilot 80 dollars, site Standard 250, boutique Shopify 250, Premium 450, SEO Growth 99 en une fois, et Elite 2 999 dollars.',services:'Nous créons des sites premium, des boutiques Shopify et du SEO.',shopify:'La boutique Shopify coûte 250 dollars, jusqu’à 50 produits, paiements, livraison, domaine et bouton WhatsApp inclus.',seo:'SEO Growth coûte 99 dollars, paiement unique.',time:'La plupart des sites prennent environ une semaine.',other:'J’ai répondu dans le texte ci-dessus.'},
      de:{greet:'Hallo, ich bin Obsi, Ihr ObsidianHQ-Sprachassistent. Ich begleite Sie auf dieser Reise. Was brauchen Sie: eine Website, einen Shopify-Store, SEO oder unsere Preise?',price:'Unsere Preise: Landing Pilot 80 Dollar, Standard-Website 250, Shopify-Store 250, Premium 450, SEO Growth einmalig 99 und Elite 2.999 Dollar.',services:'Wir bauen Premium-Websites, Shopify-Stores und SEO-Wachstum.',shopify:'Der Shopify-Store kostet 250 Dollar, bis zu 50 Produkte, mit Zahlung, Versand, Domain und WhatsApp-Button.',seo:'SEO Growth kostet einmalig 99 Dollar.',time:'Die meisten Websites dauern etwa eine Woche.',other:'Die Antwort steht im Text oben.'},
      pt:{greet:'Olá, sou Obsi, o seu assistente de voz da ObsidianHQ. Vou guiá-lo nesta jornada. O que precisa: um site, uma loja Shopify, SEO ou os nossos preços?',price:'Os nossos preços: Landing Pilot 80 dólares, site Standard 250, loja Shopify 250, Premium 450, SEO Growth 99 pagamento único e Elite 2.999 dólares.',services:'Criamos sites premium, lojas Shopify e crescimento SEO.',shopify:'A loja Shopify custa 250 dólares, até 50 produtos, com pagamentos, envios, domínio e botão WhatsApp.',seo:'SEO Growth custa 99 dólares, pagamento único.',time:'A maioria dos sites demora cerca de uma semana.',other:'Respondi no texto acima.'},
      it:{greet:'Ciao, sono Obsi, il tuo assistente vocale ObsidianHQ. Ti guiderò in questo percorso. Cosa ti serve: un sito web, un negozio Shopify, SEO o i nostri prezzi?',price:'I nostri prezzi: Landing Pilot 80 dollari, sito Standard 250, negozio Shopify 250, Premium 450, SEO Growth 99 una tantum ed Elite 2.999 dollari.',services:'Creiamo siti premium, negozi Shopify e crescita SEO.',shopify:'Il negozio Shopify costa 250 dollari, fino a 50 prodotti, con pagamenti, spedizioni, dominio e pulsante WhatsApp.',seo:'SEO Growth costa 99 dollari una tantum.',time:'La maggior parte dei siti richiede circa una settimana.',other:'Ho risposto nel testo sopra.'},
      sq:{greet:'Përshëndetje, unë jam Obsi, asistenti juaj zanor i ObsidianHQ. Do t\'ju udhëzoj në këtë udhëtim. Çfarë ju nevojitet: faqe interneti, dyqan Shopify, SEO apo çmimet tona?',price:'Çmimet tona: Landing Pilot 80 dollarë, faqe Standard 250, dyqan Shopify 250, Premium 450, SEO Growth 99 një herë, dhe Elite 2.999 dollarë.',services:'Ndërtojmë faqe premium për biznese, dyqane Shopify dhe SEO.',shopify:'Dyqani Shopify kushton 250 dollarë, deri në 50 produkte, me pagesa, dërgesa, domain dhe buton WhatsApp.',seo:'SEO Growth kushton 99 dollarë, një herë.',time:'Shumica e faqeve zgjasin rreth një javë.',other:'U përgjigja në tekstin më sipër.'},
      el:{greet:'Γεια σας, είμαι ο Obsi, ο φωνητικός βοηθός της ObsidianHQ. Θα σας καθοδηγήσω σε αυτό το ταξίδι. Τι χρειάζεστε: ιστοσελίδα, κατάστημα Shopify, SEO ή τις τιμές μας;',price:'Οι τιμές μας: Landing Pilot 80 δολάρια, Standard ιστοσελίδα 250, κατάστημα Shopify 250, Premium 450, SEO Growth 99 εφάπαξ και Elite 2.999 δολάρια.',services:'Φτιάχνουμε premium ιστοσελίδες, καταστήματα Shopify και SEO.',shopify:'Το κατάστημα Shopify κοστίζει 250 δολάρια, έως 50 προϊόντα.',seo:'Το SEO Growth κοστίζει 99 δολάρια εφάπαξ.',time:'Οι περισσότερες ιστοσελίδες χρειάζονται περίπου μία εβδομάδα.',other:'Απάντησα στο κείμενο παραπάνω.'},
      nl:{greet:'Hallo, ik ben Obsi, uw ObsidianHQ-spraakassistent. Ik begeleid u op deze reis. Wat heeft u nodig: een website, een Shopify-winkel, SEO of onze prijzen?',price:'Onze prijzen: Landing Pilot 80 dollar, Standard-website 250, Shopify-winkel 250, Premium 450, SEO Growth eenmalig 99 en Elite 2.999 dollar.',services:'Wij bouwen premium websites, Shopify-winkels en SEO-groei.',shopify:'De Shopify-winkel kost 250 dollar, tot 50 producten, met betaling, verzending, domein en WhatsApp-knop.',seo:'SEO Growth kost eenmalig 99 dollar.',time:'De meeste websites duren ongeveer een week.',other:'Ik heb in de tekst hierboven geantwoord.'},
      ru:{greet:'Здравствуйте, я Obsi, ваш голосовой помощник ObsidianHQ. Я проведу вас по этому пути. Что вам нужно: сайт, магазин Shopify, SEO или наши цены?',price:'Наши цены: Landing Pilot 80 долларов, стандартный сайт 250, магазин Shopify 250, Premium 450, SEO Growth 99 один раз и Elite 2 999 долларов.',services:'Мы делаем премиальные сайты, магазины Shopify и SEO.',shopify:'Магазин Shopify стоит 250 долларов, до 50 товаров, с оплатой, доставкой, доменом и кнопкой WhatsApp.',seo:'SEO Growth стоит 99 долларов один раз.',time:'Большинство сайтов занимает около недели.',other:'Я ответил в тексте выше.'},
      tr:{greet:'Merhaba, ben Obsi, ObsidianHQ sesli asistanınız. Bu yolculukta size rehberlik edeceğim. Neye ihtiyacınız var: web sitesi, Shopify mağazası, SEO veya fiyatlarımız?',price:'Fiyatlarımız: Landing Pilot 80 dolar, Standart web sitesi 250, Shopify mağazası 250, Premium 450, SEO Growth tek seferlik 99 ve Elite 2.999 dolar.',services:'Premium web siteleri, Shopify mağazaları ve SEO yapıyoruz.',shopify:'Shopify mağazası 250 dolar, 50 ürüne kadar, ödeme, kargo, alan adı ve WhatsApp butonu ile.',seo:'SEO Growth tek seferlik 99 dolar.',time:'Çoğu web sitesi yaklaşık bir hafta sürer.',other:'Yukarıdaki metinde cevapladım.'},
      id:{greet:'Halo, saya Obsi, asisten suara ObsidianHQ Anda. Saya akan memandu Anda dalam perjalanan ini. Apa yang Anda butuhkan: website, toko Shopify, SEO, atau harga kami?',price:'Harga kami: Landing Pilot 80 dolar, website Standard 250, toko Shopify 250, Premium 450, SEO Growth 99 sekali bayar, dan Elite 2.999 dolar.',services:'Kami membuat website premium, toko Shopify, dan pertumbuhan SEO.',shopify:'Toko Shopify 250 dolar, hingga 50 produk, dengan pembayaran, pengiriman, domain, dan tombol WhatsApp.',seo:'SEO Growth 99 dolar, sekali bayar.',time:'Kebanyakan website selesai sekitar satu minggu.',other:'Saya sudah menjawab di teks di atas.'},
      ms:{greet:'Helo, saya Obsi, pembantu suara ObsidianHQ anda. Saya akan membimbing anda dalam perjalanan ini. Apa yang anda perlukan: laman web, kedai Shopify, SEO atau harga kami?',price:'Harga kami: Landing Pilot 80 dolar, laman Standard 250, kedai Shopify 250, Premium 450, SEO Growth 99 sekali bayar, dan Elite 2,999 dolar.',services:'Kami membina laman web premium, kedai Shopify dan pertumbuhan SEO.',shopify:'Kedai Shopify 250 dolar, sehingga 50 produk.',seo:'SEO Growth 99 dolar, sekali bayar.',time:'Kebanyakan laman web mengambil masa kira-kira seminggu.',other:'Saya telah menjawab dalam teks di atas.'},
      pl:{greet:'Cześć, jestem Obsi, Twój asystent głosowy ObsidianHQ. Poprowadzę Cię w tej podróży. Czego potrzebujesz: strony internetowej, sklepu Shopify, SEO czy naszych cen?',price:'Nasze ceny: Landing Pilot 80 dolarów, strona Standard 250, sklep Shopify 250, Premium 450, SEO Growth 99 jednorazowo i Elite 2 999 dolarów.',services:'Tworzymy strony premium, sklepy Shopify i SEO.',shopify:'Sklep Shopify kosztuje 250 dolarów, do 50 produktów.',seo:'SEO Growth kosztuje 99 dolarów jednorazowo.',time:'Większość stron zajmuje około tygodnia.',other:'Odpowiedziałem w tekście powyżej.'},
      sv:{greet:'Hej, jag är Obsi, din ObsidianHQ-röstassistent. Jag guidar dig på den här resan. Vad behöver du: en webbplats, en Shopify-butik, SEO eller våra priser?',price:'Våra priser: Landing Pilot 80 dollar, Standard-webbplats 250, Shopify-butik 250, Premium 450, SEO Growth 99 engångs och Elite 2 999 dollar.',services:'Vi bygger premiumwebbplatser, Shopify-butiker och SEO.',shopify:'Shopify-butiken kostar 250 dollar, upp till 50 produkter.',seo:'SEO Growth kostar 99 dollar engångs.',time:'De flesta webbplatser tar cirka en vecka.',other:'Jag har svarat i texten ovan.'},
      zh:{greet:'你好，我是 Obsi，您的 ObsidianHQ 语音助手。我会陪伴您走完这段旅程。您需要什么：网站、Shopify 店铺、SEO，还是我们的价格？',price:'我们的价格：Landing Pilot 80 美元，标准网站 250，Shopify 店铺 250，Premium 450，SEO Growth 一次性 99，Elite 2,999 美元。',services:'我们制作高端企业网站、Shopify 店铺和 SEO 增长。',shopify:'Shopify 店铺 250 美元，最多 50 个产品，含支付、物流、域名连接和 WhatsApp 按钮。',seo:'SEO Growth 一次性 99 美元。',time:'大多数网站大约需要一周。',other:'我已在上方文字中回复。'},
      ja:{greet:'こんにちは、私は Obsi、ObsidianHQ の音声アシスタントです。この旅をガイドします。何が必要ですか。ウェブサイト、Shopify ストア、SEO、それとも料金ですか？',price:'料金：Landing Pilot 80ドル、Standardサイト250ドル、Shopifyストア250ドル、Premium 450ドル、SEO Growth一回99ドル、Elite 2,999ドルです。',services:'プレミアムなウェブサイト、Shopifyストア、SEOを制作します。',shopify:'Shopifyストアは250ドル、最大50商品、決済・配送・ドメイン・WhatsAppボタン込みです。',seo:'SEO Growthは一回99ドルです。',time:'ほとんどのサイトは約1週間で完成します。',other:'上のテキストで回答しました。'},
      ko:{greet:'안녕하세요, 저는 Obsi, ObsidianHQ 음성 비서입니다. 이 여정을 안내해 드리겠습니다. 무엇이 필요하신가요? 웹사이트, Shopify 스토어, SEO, 아니면 가격인가요?',price:'가격: Landing Pilot 80달러, Standard 웹사이트 250달러, Shopify 스토어 250달러, Premium 450달러, SEO Growth 일회성 99달러, Elite 2,999달러입니다.',services:'프리미엄 웹사이트, Shopify 스토어, SEO를 만듭니다.',shopify:'Shopify 스토어는 250달러, 최대 50개 상품, 결제·배송·도메인·WhatsApp 버튼 포함입니다.',seo:'SEO Growth는 일회성 99달러입니다.',time:'대부분의 웹사이트는 약 1주일 걸립니다.',other:'위 텍스트에 답변했습니다.'}
    };
    function tpl(){ return T[voiceLang.slice(0,2)] || T.en; }
    var saved = null;
    try { saved = localStorage.getItem('obsVoiceLangManual'); } catch(e){}
    var nav = (navigator.language || 'en-US');
    var autoLang = !saved;
    var voiceLang = (saved && LANGS.some(function(l){ return l[0] === saved; })) ? saved
      : (LANGS.filter(function(l){ return l[0].slice(0,2) === nav.slice(0,2); })[0] || LANGS[0])[0];
    /* AUTO language: detect from transcript script + stopwords, then
       switch TTS + next recognition. Honest limit: first utterance is
       heard in browser language, so a very different language may be
       misheard once; detection fixes it from the first clear words,
       and a tiny manual override stays in the corner. */
    function detectLang(text){
      var t = ' ' + String(text||'').toLowerCase().replace(/[?!.,;:()"]/g,' ') + ' ';
      if (/[\u0980-\u09FF]/.test(t)) return 'bn-BD';
      if (/[\u0900-\u097F]/.test(t)) return 'hi-IN';
      if (/[\u0600-\u06FF]/.test(t)) return /(\u06BE|\u06D2|\u0679|\u0688|\u0691)/.test(t) ? 'ur-PK' : 'ar-SA';
      if (/[\u3040-\u30FF]/.test(t)) return 'ja-JP';
      if (/[\uAC00-\uD7AF]/.test(t)) return 'ko-KR';
      if (/[\u4E00-\u9FFF]/.test(t)) return 'zh-CN';
      if (/[\u0400-\u04FF]/.test(t)) return 'ru-RU';
      if (/[\u0370-\u03FF]/.test(t)) return 'el-GR';
      /* Weighted: strong intent phrases 3, distinctive words 2,
         common stopwords 1. Roman transliteration included so
         "dam koto / website lagbe / kivabe hobe" detects Bangla. */
      var LEX = {
        'bn-BD':{s:'dam koto|koto dam|website lagbe|site lagbe|store lagbe|kivabe hobe|kivabe korbo|amar business|apnar service|service ki|ki ki service|kotodin lagbe|order korte|book korte|kotha bolte chai|niye jao|dekhao amake|page e niye|dokan er jonno',w:'dam koto lagbe kivabe amar apnar chai bolen janaben ache hobe korbo koren banan dokan somoy kotodin dhonnobad assalamu',c:'na to ar ekta ami apni ki'},
        'hi-IN':{s:'kitna hai|mujhe chahiye|website chahiye|kaise hoga|daam kya|price kya hai|meri dukaan|order karna',w:'kitna mujhe chahiye kaise daam dukaan namaste dhanyavaad mera meri aap',c:'hai ka ki mein'},
        'ur-PK':{s:'kitni hai|mujhe chahiye|website chahiye|kaise hoga|qeemat kya|meri dukaan',w:'qeemat kitni shukriya mera meri aap dukaan',c:'hai ka ki mein'},
        'ar-SA':{s:'kam as-sir|uridu mawqi|kaifa yumkin',w:'kam uridu shukran marhaban',c:''},
        'es-ES':{s:'cuánto cuesta|cuanto cuesta|quiero un sitio|necesito una tienda|precio de',w:'quiero necesito cuánto cuesta hola gracias precio tienda negocio',c:'el la los las una para mi'},
        'fr-FR':{s:'combien coûte|combien coute|je veux un site|prix de',w:'veux combien coûte bonjour merci prix boutique entreprise',c:'le la les une des pour mon'},
        'de-DE':{s:'wie viel kostet|ich möchte eine website|preis für',w:'möchte preis kostet hallo danke unternehmen website',c:'der die das ein eine ich für mein'},
        'pt-PT':{s:'quanto custa|quero um site|preciso de uma loja|preço de',w:'quero quanto custa olá obrigado preço loja negócio',c:'o a os as um uma para meu'},
        'it-IT':{s:'quanto costa|voglio un sito|prezzo di',w:'voglio quanto costa ciao grazie prezzo negozio attività',c:'il lo la gli una per mia'},
        'sq-AL':{s:'sa kushton|dua një faqe|çmimi i|faqe interneti',w:'dua kushton përshëndetje faleminderit çmim dyqan biznesin',c:'unë për tim'},
        'el-GR':{s:'poso kostizei|thelo istoselida',w:'thelo poso efharisto kalimera',c:''},
        'nl-NL':{s:'hoeveel kost|ik wil een website|prijs van',w:'wil prijs kost hallo bedankt bedrijf winkel',c:'de het een ik voor mijn'},
        'ru-RU':{s:'skolko stoit|mne nuzhen sait',w:'skolko spasibo zdravstvuyte',c:''},
        'tr-TR':{s:'ne kadar|web sitesi istiyorum|fiyatı ne',w:'istiyorum fiyat kadar merhaba teşekkürler işletmem mağaza',c:'bir ben için'},
        'id-ID':{s:'berapa harga|harga berapa|saya ingin website|toko online',w:'saya ingin harga berapa halo terima kasih bisnis toko',c:'untuk'},
        'ms-MY':{s:'harga berapa|saya mahu laman|kedai online',w:'saya mahu harga berapa hai terima kasih perniagaan kedai',c:'untuk'},
        'pl-PL':{s:'ile kosztuje|chcę stronę|cena za',w:'chcę cena kosztuje cześć dziękuję firmy sklep',c:'ja dla mojej'},
        'sv-SE':{s:'hur mycket kostar|jag vill ha en webbplats|pris för',w:'vill pris kostar hej tack företag butik',c:'jag för mitt'},
        'en-US':{s:'how much|what does it cost|i need a website|show me|take me to|book a call',w:'price cost hello thanks business website store services packages',c:'the a an i want for my'}
      };
      var scores={};
      Object.keys(LEX).forEach(function(code){
        var sc=0, L=LEX[code];
        (L.s?L.s.split('|'):[]).forEach(function(p){ if(t.indexOf(p)>-1) sc+=3; });
        (L.w?L.w.split(' '):[]).forEach(function(w){ if(w && t.indexOf(' '+w+' ')>-1) sc+=2; });
        (L.c?L.c.split(' '):[]).forEach(function(w){ if(w && t.indexOf(' '+w+' ')>-1) sc+=1; });
        scores[code]=sc;
      });
      /* Diacritic hints */
      if(/[ñ¿¡]/.test(t)) scores['es-ES']+=3;
      if(/[çãõ]/.test(t)) scores['pt-PT']+=2;
      if(/[ë]/.test(t)) scores['sq-AL']+=3;
      if(/[ğşıİ]/.test(t)) scores['tr-TR']+=3;
      if(/[ąćęłńśźż]/.test(t)) scores['pl-PL']+=3;
      if(/[åäö]/.test(t)) scores['sv-SE']+=2;
      var best=null,bestScore=0,second=0;
      Object.keys(scores).forEach(function(code){
        if(scores[code]>bestScore){ second=bestScore; bestScore=scores[code]; best=code; }
        else if(scores[code]>second){ second=scores[code]; }
      });
      /* Confidence: clear winner, or strong score. English needs a
         real margin so neutral terms never override another language. */
      if(bestScore>=4 && bestScore>second) return best;
      if(bestScore>=3 && bestScore>=second+2) return best;
      if(bestScore>=2 && second===0 && best!=='en-US') return best;
      return null;
    }
    window.__obsDetectLang = detectLang;
    function applyDetectedLang(text){
      if(!autoLang) return null;
      var code = detectLang(text);
      if(code && code!==voiceLang){
        voiceLang = code;
        var name=(LANGS.filter(function(l){return l[0]===code;})[0]||[code,code])[1];
        callStatus('🌐 Language detected: '+name+' — answering in '+name); vlog('lang-detected:'+code);
        return code;
      }
      return null;
    }
    var voiceOn = false, speaking = false, speakToken = 0, lastTtsEndAt = 0;
    window.__obsUtterances = [];
    function statusEl(){ return panel.querySelector('.chat-status'); }
    function setStatus(m){ var s = statusEl(); if (s) s.textContent = m; }
    var IDLE = 'Voice assistant · 22 languages · call mode';
    function pickVoice(lang){
      var voices = ('speechSynthesis' in window) ? (speechSynthesis.getVoices() || []) : [];
      var pre = lang.slice(0,2).toLowerCase();
      var cands = voices.filter(function(v){ return v.lang && v.lang.toLowerCase().indexOf(pre) === 0; });
      if (!cands.length) return null;
      var score = function(v){ var n = (v.name||'').toLowerCase(), sc = 0;
        if (/natural|neural|premium|enhanced/.test(n)) sc += 60;
        if (/aria|jenny|samantha|zira|sonia|libby|emma|ava|allison|susan/.test(n)) sc += 45;
        if (/google/.test(n)) sc += 38;
        if (/female|woman/.test(n)) sc += 20;
        if (v.localService === false) sc += 10;
        if (v.lang.toLowerCase() === lang.toLowerCase()) sc += 15;
        if (/compact|espeak|robot|novelty/.test(n)) sc -= 90;
        return sc; };
      cands.sort(function(a,b){ return score(b) - score(a); });
      return score(cands[0]) < -40 ? null : cands[0]; /* never cheap/robotic */
    }
    function pickVoiceFallback(lang){
      var v = pickVoice(lang); if(v) return v;
      var voices = ('speechSynthesis' in window) ? (speechSynthesis.getVoices()||[]) : [];
      if(!voices.length) return null;
      /* exact language unavailable: default voice, else any English,
         else first non-robotic. Speaking beats silent failure. */
      return voices.filter(function(x){return x.default;})[0]
        || pickVoice('en-US')
        || voices.filter(function(x){return !/compact|espeak|robot|novelty/i.test(x.name||'');})[0]
        || voices[0];
    }
    if ('speechSynthesis' in window) { speechSynthesis.getVoices(); speechSynthesis.onvoiceschanged = function(){ speechSynthesis.getVoices(); }; }
    /* Pre-generated audio fallback (Dec 9): SAIF's Android Chrome has
       ZERO speechSynthesis voices (voices=0, no onstart), so browser
       TTS can never speak there. Premium Kokoro clips hosted on-site,
       no runtime API cost. Browser TTS stays primary when voices exist. */
    var obsAudio=null, obsVoicesZero=false;
    function playClip(name, onDone){
      var done=function(){ if(onDone){var f=onDone;onDone=null;f();} };
      var token=++speakToken; speaking=true;
      if(callOn) callStatus('🔊 Obsi is speaking…');
      setStatus(callOn ? '🔊 Obsi is speaking… tap call bar to interrupt' : '🔊 Speaking…');
      try{ if(obsAudio){ obsAudio.pause(); } }catch(e){}
      var a=new Audio('/assets/voice/'+name+'.mp3'); obsAudio=a; a.preload='auto';
      vlog('audio-clip:'+name);
      var fin=function(err){
        if(token!==speakToken) return;
        speaking=false; lastTtsEndAt=Date.now(); obsAudio=null;
        vlog('audio-clip-end:'+name+(err?' err='+err:''));
        if(err) setStatus('🔊 Speaker could not play — text reply is shown above'+(callOn?', listening next':''));
        else if(!callOn) setStatus(IDLE);
        done();
      };
      a.onended=function(){ fin(null); };
      a.onerror=function(){ fin('audio load failed'); };
      var pr=a.play();
      if(pr && pr.catch) pr.catch(function(e){ vlog('audio-play-blocked:'+(e&&e.name)); fin('playback blocked — tap Start call again'); });
    }
    function stopAllSpeech(){
      speakToken++; speaking = false;
      try{ if(obsAudio){ obsAudio.pause(); obsAudio=null; } }catch(e){}
      if ('speechSynthesis' in window) speechSynthesis.cancel();
      window.__obsUtterances = [];
    }
    window.__obsStopSpeak = stopAllSpeech;
    function speakText(text, onDone, retried, clip){
      var done=function(){ if(onDone){var f=onDone;onDone=null;f();} };
      /* Android Chrome often has an empty voice list on first tap:
         wait for voiceschanged once instead of failing silently. */
      if (clip && /^en/i.test(voiceLang||'en') && (obsVoicesZero || ('speechSynthesis' in window && retried && !(speechSynthesis.getVoices()||[]).length))) {
        obsVoicesZero=true; playClip(clip, onDone); return;
      }
      if ('speechSynthesis' in window && !retried && !obsVoicesZero && !(speechSynthesis.getVoices()||[]).length) {
        setStatus('🔊 Loading speaker voice…');
        var waited=false;
        var go=function(){ if(waited) return; waited=true; speakText(text, onDone, true, clip); };
        speechSynthesis.onvoiceschanged=function(){ speechSynthesis.getVoices(); go(); };
        setTimeout(go, 1500);
        return;
      }
      if (!voiceOn || !text) { done(); return; }
      if (obsVoicesZero && !/^en/i.test(voiceLang||'en')) {
        /* No browser voices + no clip for this language: answer is in
           text; do not hang the call in a dead TTS queue. */
        vlog('tts-skip-voices0-non-en'); speaking=false; lastTtsEndAt=Date.now();
        if(callOn) callStatus('💬 Answer is in the text above — listening…');
        done(); return;
      }
      if (!('speechSynthesis' in window)) { setStatus('Voice output is not supported in this browser — text replies still work'); done(); return; }
      var voice = pickVoiceFallback(voiceLang); /* null only if voice list empty: speak with browser default, no voice set */
      /* Never start TTS over an active mic: Android aborts recognition
         when audio focus flips. Stop mic intentionally first; its
         'aborted' is ignored and listening resumes after speech. */
      /* Strict sequencing (Dec 9 deep fix): NEVER stop/abort the mic to
         speak, and never speak over it. If mic is active, defer TTS
         until recognition ends naturally (continuous=false ends on
         final result / silence), then speak. Only End call stops mic. */
      if(callOn && callRecActive){
        vlog('tts-deferred-mic-active');
        var deferTries=0;
        var defer=function(){
          if(!callOn){ return; }
          if(callRecActive && ++deferTries<40){ setTimeout(defer,250); return; }
          speakText(text, onDone, true, clip);
        };
        setTimeout(defer,250); return;
      }
      var synthWasBusy = speechSynthesis.speaking || speechSynthesis.pending;
      var token = ++speakToken; speaking = true; if(callOn) callStatus('🔊 Obsi is speaking…'); vlog('tts-start busy='+synthWasBusy);
      var chunks = [];
      (text.match(/[^.!?।。！？]+[.!?।。！？]+|[^.!?।。！？]+$/g) || [text]).forEach(function(part){
        part = part.trim();
        while (part.length > 170) { var cut = part.lastIndexOf(' ', 170); if (cut < 40) cut = 170; chunks.push(part.slice(0, cut)); part = part.slice(cut).trim(); }
        if (part) chunks.push(part);
      });
      var wasSpeaking = synthWasBusy;
      if (wasSpeaking) { vlog('tts-cancel-prev'); speechSynthesis.cancel(); }
      window.__obsUtterances = [];
      chunks.forEach(function(chunk, idx){
        var u = new SpeechSynthesisUtterance(chunk);
        if(voice){ u.voice = voice; u.lang = voice.lang; } else { u.lang = voiceLang || 'en-US'; } u.rate = 1.02; u.pitch = 1; u.volume = 1;
        window.__obsUtterances.push(u);
        var uStarted=false, uFinished=false;
        var finishU=function(err){
          if(uFinished) return; uFinished=true;
          var ix = window.__obsUtterances.indexOf(u); if (ix > -1) window.__obsUtterances.splice(ix, 1);
          if (token !== speakToken) return;
          if (err && err!=='interrupted' && err!=='canceled')
            setStatus('🔊 Speaker could not play ('+err+') — text reply is shown above'+(callOn?', listening next':''));
          if (!window.__obsUtterances.length) { speaking = false; lastTtsEndAt = Date.now(); vlog('tts-end'); if(!callOn && !err) setStatus(IDLE); done(); }
        };
        u.onstart = function(){ uStarted=true; vlog('tts-onstart'); if (token === speakToken) { speaking = true; setStatus(callOn ? '🔊 Obsi is speaking… tap call bar to interrupt' : '🔊 Speaking…'); if(callOn) callStatus('🔊 Obsi is speaking…'); } };
        u.onend = function(){ finishU(null); };
        u.onerror = function(e){ finishU((e && e.error) || 'error'); };
        /* Speaker watchdog: if Android never starts the utterance,
           say so clearly and continue the call instead of hanging/ending. */
        /* Watchdog: only for a truly stuck FIRST utterance. A queued
           chunk legitimately waits while earlier chunks speak; the old
           watchdog cancelled the whole queue at 3.5s, flipping audio
           focus and aborting the mic that started next. Re-arm while
           synthesis is speaking/pending instead of cancelling. */
        var wdTries=0;
        var watchdog=function(){
          if(uStarted || uFinished || token!==speakToken) return;
          if(speechSynthesis.speaking || speechSynthesis.pending){
            if(++wdTries<12){ setTimeout(watchdog,3500); return; }
          }
          vlog('tts-watchdog-cancel');
          try{ speechSynthesis.cancel(); }catch(e){}
          finishU('did not start — check phone volume / silent mode');
        };
        setTimeout(watchdog, 3500);
        /* After a cancel, Android drops an utterance queued in the same
           tick; a short delay only in that case. Fresh tap = immediate,
           inside the gesture, which also unlocks audio. */
        if (wasSpeaking && idx === 0) setTimeout(function(){ if (token === speakToken && voiceOn) speechSynthesis.speak(u); }, 70);
        else speechSynthesis.speak(u);
      });
      try{ speechSynthesis.resume(); }catch(e){}
    }
    /* INTRO TTS (Dec 9, SAIF: intro bolei na): ONE short utterance,
       spoken synchronously inside the Start-call tap gesture. No
       voices-wait (loses gesture), NO cancel() before speak (Android
       drops the utterance), resume() for paused state, fallback
       voice chain, retry once with browser-default voice if onstart
       does not fire in 1.5s. Mic only after end/confirmed failure. */
    function speakIntro(text, onDone){
      var done=function(){ if(onDone){var f=onDone;onDone=null;f();} };
      if(!('speechSynthesis' in window) || !(speechSynthesis.getVoices()||[]).length){
        obsVoicesZero=true; vlog('tts-intro-voices0-audio-clip');
        playClip('intro', done); return; /* synchronous play() inside Start-call tap */
      }
      var attempt=0, token=++speakToken;
      var trySpeak=function(){
        attempt++;
        var voices=speechSynthesis.getVoices()||[];
        var voice = attempt===1 ? pickVoiceFallback(voiceLang) : null; /* retry: browser default */
        var u=new SpeechSynthesisUtterance(text);
        if(voice){ u.voice=voice; u.lang=voice.lang; } else { u.lang=voiceLang||'en-US'; }
        u.rate=1.0; u.pitch=1; u.volume=1;
        window.__obsUtterances=[u]; speaking=true;
        callStatus('🔊 Obsi is speaking…');
        vlog('tts-intro-speak try='+attempt+' voices='+voices.length+' voice='+(voice?(voice.name+'/'+voice.lang):'default')+' paused='+speechSynthesis.paused);
        var started=false, finished=false;
        var finish=function(err){
          if(finished) return; finished=true;
          if(token!==speakToken) return;
          speaking=false; lastTtsEndAt=Date.now(); window.__obsUtterances=[];
          vlog('tts-intro-end'+(err?' err='+err:''));
          if(err) callStatus('🔊 Speaker could not play ('+err+') — intro is in the text, listening next');
          done();
        };
        u.onstart=function(){ started=true; vlog('tts-intro-onstart'); callStatus('🔊 Obsi is speaking…'); };
        u.onend=function(){ finish(null); };
        u.onerror=function(e){
          var err=(e&&e.error)||'error'; vlog('tts-intro-onerror:'+err);
          if(!started && attempt<2 && err!=='interrupted' && err!=='canceled'){ finished=true; setTimeout(trySpeak,300); return; }
          finish(err);
        };
        try{ speechSynthesis.resume(); }catch(e){}
        speechSynthesis.speak(u); /* synchronous, inside tap gesture on try 1 */
        try{ speechSynthesis.resume(); }catch(e){}
        setTimeout(function(){
          if(started || finished || token!==speakToken) return;
          vlog('tts-intro-no-onstart-1.5s speaking='+speechSynthesis.speaking+' pending='+speechSynthesis.pending+' paused='+speechSynthesis.paused);
          if(speechSynthesis.speaking || speechSynthesis.pending){ started=true; return; } /* actually playing, onstart just missed */
          finished=true; try{ speechSynthesis.cancel(); }catch(e){}
          obsVoicesZero=true; vlog('tts-intro-no-onstart-audio-clip');
          playClip('intro', done);
        },1500);
      };
      trySpeak();
    }
    window.__obsSpeakIntro = speakIntro;
    window.__obsSpeak = function(html){
      if (window.__obsSuppressSpeak) { window.__obsSuppressSpeak=false;
        if (callOn) scheduleListen(400); return; }
      if (!voiceOn) return;
      var tmp = document.createElement('div'); tmp.innerHTML = html;
      var text = (tmp.textContent || '').toLowerCase();
      var u = String(window.__obsLastUser||'').toLowerCase();
      var t = tpl(), summary, clip='other';
      /* Summary follows the USER's intent (SAIF Dec 9): booking line
         only when they actually asked to book — never because the
         answer text happened to contain the word "call". */
      if (/(book|schedule|appointment|বুক|কল বুক|book korte|call korte|reservar|réserver|termin|rezervo|agendar|prenotare|afspraak|randevu)/.test(u)) { summary = t.book || T.en.book || t.other; clip='book'; }
      else if (/(shopify|শপিফাই|online store|অনলাইন|store lagbe|dokan|tienda|boutique|dyqan|loja|negozio|webwinkel|mağaza|toko|kedai)/.test(u)) { summary = t.shopify; clip='shopify'; }
      else if (/(seo|এসইও|google business|গুগল|ranking)/.test(u)) { summary = t.seo; clip='seo'; }
      else if (/(audit|অডিট|free check|health check)/.test(u)) { summary = t.audit || T.en.audit || t.services; clip='audit'; }
      else if (/(order|অর্ডার|checkout|buy|kinte|কিনতে|payment|pay|pedido|commande|bestellen|porosi|encomenda|ordine|sipariş)/.test(u)) { summary = t.order || T.en.order || t.other; clip='order'; }
      else if (/(price|cost|dam|koto|দাম|কত|package|প্যাকেজ|precio|prix|preis|çmim|preço|prezzo|prijs|fiyat|harga|cena|pris|kitna|qeemat)/.test(u)) { summary = t.price; clip='price'; }
      else if (/(how long|timeline|kotodin|কতদিন|somoy|সময়|days|week|din lagbe|cuánto tarda|combien de temps|wie lange|sa zgjat)/.test(u)) { summary = t.time; clip='time'; }
      else if (/(service|সার্ভিস|সেবা|ki ki|কী কী|what do you|servicios|leistungen|shërbime|serviços|servizi|diensten|hizmet|layanan)/.test(u)) { summary = t.services; clip='services'; }
      else if (/(website|ওয়েবসাইট|site|সাইট|lagbe|লাগবে|store|shop)/.test(u)) { summary = t.services; clip='services'; }
      else summary = t.other;
      if (window.__obsPendingNav && callOn && !obsVoicesZero) summary += ' ' + window.__obsPendingNav.offer;
      speakText(summary, callOn ? function(){ scheduleListen(400); } : null, false, clip);
    };
    var callOn=false, callRec=null, callTimer=null, callStart=0, silentCycles=0, callRestarts=0;
    var callPaused=false, callErrStreak=0, callRecActive=false, callLastErr='', callGen=0;
    /* Aborted fix (Dec 9): single reusable recognizer, intentional-stop
       flag, one auto-retry on system abort, single pending-listen timer,
       transition log for diagnosis. No recognition.abort() anywhere:
       only stop() on End call / barge-in / before TTS speaks. */
    var callRecObj=null, intentionalStop=false, abortRetries=0, listenTimer=null, recAudioStarted=false, recEverAudio=false;
    window.__obsVoiceLog=[];
    function vlog(ev){ try{
      var d=new Date(), ts=('0'+d.getHours()).slice(-2)+':'+('0'+d.getMinutes()).slice(-2)+':'+('0'+d.getSeconds()).slice(-2);
      window.__obsVoiceLog.push(ts+' '+ev); if(window.__obsVoiceLog.length>80) window.__obsVoiceLog.shift();
      var el=document.getElementById('obsVoiceMiniLog');
      if(el && /[?&]voicedebug=1/.test(location.search)){ el.style.display='block'; el.textContent=window.__obsVoiceLog.slice(-3).join('  ·  '); }
    }catch(e){} }
    /* Pure end-of-recognition decision, unit-tested in node. */
    function micDecision(o){
      if(!o.callOn || o.sent || o.paused) return 'ignore';
      if(o.err==='aborted' && o.intentional) return 'ignore-intentional';
      if(o.err==='aborted' && o.abortRetries<5) return 'retry-abort';
      if(o.err==='aborted' && o.abortRetries>=5) return 'pause';
      var streak = (o.instant && !o.got) ? o.streak+1 : (o.got ? 0 : o.streak);
      if(streak>=2) return 'pause';
      if(!o.got && !o.err){
        if(o.silent+1===2) return 'silence-prompt';
        if(o.silent+1>=3) return 'silence-wait';
      }
      return 'restart';
    }
    window.__obsMicDecision=micDecision;
    /* STRICT SEQUENCING: mic starts ONLY after speechSynthesis is
       fully idle (speaking=false AND pending=false AND our speaking
       flag false), polled every 250ms, plus a 1500ms quiet delay
       after TTS end for Android audio focus to settle. Intro is
       ~8-10s; starting mic at 6s aborted it (SAIF screenshot). */
    function ttsBusy(){
      return speaking || ('speechSynthesis' in window && (speechSynthesis.speaking || speechSynthesis.pending));
    }
    var ttsWaitStart=0;
    function waitTtsIdleThenListen(){
      if(!callOn || callPaused) return;
      if(ttsBusy()){
        if(!ttsWaitStart) ttsWaitStart=Date.now();
        if(Date.now()-ttsWaitStart>20000){ vlog('tts-idle-cap'); speaking=false; ttsWaitStart=0; listenCall(); return; }
        callStatus('🔊 Obsi is speaking…');
        listenTimer=setTimeout(function(){ listenTimer=null; waitTtsIdleThenListen(); }, 250);
        return;
      }
      var quietLeft = (lastTtsEndAt + 1500) - Date.now();
      if(lastTtsEndAt && quietLeft > 0){
        listenTimer=setTimeout(function(){ listenTimer=null; waitTtsIdleThenListen(); }, Math.min(quietLeft, 400));
        return;
      }
      ttsWaitStart=0; vlog('tts-idle-quiet-ok');
      listenCall();
    }
    function scheduleListen(ms){
      if(listenTimer){ clearTimeout(listenTimer); listenTimer=null; }
      listenTimer=setTimeout(function(){ listenTimer=null; waitTtsIdleThenListen(); }, ms);
    }
    function stopRecIntentional(why){
      /* Deep fix: stop() ONLY on End call. Barge-in / before-TTS no
         longer touch the mic (that was feeding 'aborted'). */
      if(why!=='end-call'){ vlog('stop-skipped:'+why); return; }
      if(callRec && callRecActive){ intentionalStop=true; vlog('stop-intentional:'+why); try{callRec.stop();}catch(e){} }
    }
    function callStatus(m){ var el=document.getElementById('obsCallStatus'); if(el) el.textContent=m; setStatus(m); }
    var langSel = document.createElement('select');
    langSel.title = 'Voice language'; langSel.setAttribute('aria-label', 'Voice language');
    langSel.style.cssText = 'flex:0 1 72px;width:72px;max-width:72px;min-width:0;height:44px;opacity:.85;border-radius:12px;background:rgba(255,255,255,.06);color:inherit;border:1px solid rgba(220,178,110,.35);font-size:13px;padding:0 6px;cursor:pointer';
    var autoOpt=document.createElement('option'); autoOpt.value='auto'; autoOpt.textContent='🌐 Auto';
    if(autoLang) autoOpt.selected=true;
    langSel.appendChild(autoOpt);
    LANGS.forEach(function(l){
      var o = document.createElement('option'); o.value = l[0]; o.textContent = l[1];
      if (!autoLang && l[0] === voiceLang) o.selected = true;
      langSel.appendChild(o);
    });
    langSel.title='Language: Auto detects from your voice. Pick one to override.';
    langSel.addEventListener('change', function(){
      if(langSel.value==='auto'){
        autoLang=true;
        try { localStorage.removeItem('obsVoiceLangManual'); } catch(e){}
        setStatus('🌐 Auto language — just start talking');
        return;
      }
      autoLang=false; voiceLang = langSel.value;
      try { localStorage.setItem('obsVoiceLangManual', voiceLang); } catch(e){}
      setStatus(IDLE);
      if (voiceOn) speakText(tpl().greet);
    });
    form.addEventListener('submit', function(){ applyDetectedLang(input.value); });
    /* CALL MODE: continuous conversation loop (SAIF Dec 9). Start call ->
       greeting -> listen -> answer by voice -> listen again, until End.
       Tap call bar while speaking = barge-in. Silence: gentle prompt once,
       then end. Restart caps everywhere, no endless loops. */
    var callBar = document.createElement('div');
    callBar.style.cssText = 'display:flex;align-items:center;gap:10px;padding:10px 12px 2px;flex:none';
    var callBtn = document.createElement('button');
    callBtn.type='button'; callBtn.textContent='📞 Start call';
    callBtn.setAttribute('aria-label','Start voice call with assistant');
    callBtn.style.cssText='flex:0 0 auto;min-height:44px;padding:0 18px;border-radius:999px;border:1px solid rgba(220,178,110,.7);background:linear-gradient(160deg,rgba(220,178,110,.32),rgba(220,178,110,.16));color:inherit;font-size:14px;font-weight:700;cursor:pointer;white-space:nowrap';
    var callStat = document.createElement('span');
    callStat.id='obsCallStatus';
    callStat.style.cssText='flex:1 1 auto;font-size:12px;opacity:.85;min-width:0';
    callStat.textContent='Talk like a call, any language — or type below';
    var callTime = document.createElement('span');
    callTime.style.cssText='flex:0 0 auto;font-size:12px;opacity:.7;font-variant-numeric:tabular-nums';
    callBar.appendChild(callBtn); callBar.appendChild(callStat); callBar.appendChild(callTime);
    form.parentNode.insertBefore(callBar, form);
    var miniLog=document.createElement('div');
    miniLog.id='obsVoiceMiniLog';
    miniLog.style.cssText='display:none;padding:0 12px 4px;font-size:10px;line-height:1.5;opacity:.55;font-family:ui-monospace,Menlo,Consolas,monospace;word-break:break-word;flex:none';
    form.parentNode.insertBefore(miniLog, form);

    /* Premium animated orb (SAIF Dec 9): obsidian core, gold ring,
       pulse rings while listening, equalizer while speaking, slow
       breathe idle, orbit dot thinking. Light CSS only, reduced-motion
       respected. State inferred from status so every path animates. */
    var orbStyle=document.createElement('style');
    orbStyle.textContent=
    '.obs-orb-stage{display:flex;flex-direction:row;align-items:center;justify-content:center;gap:12px;padding:6px 12px 2px;flex:none}'+
    '.obs-orb{position:relative;width:44px;height:44px;flex:none;border-radius:50%;background:#0b0b0f;border:1.5px solid rgba(220,178,110,.85);box-shadow:0 0 22px rgba(220,178,110,.28),inset 0 0 18px rgba(0,0,0,.9);display:grid;place-items:center;transition:box-shadow .45s ease,transform .45s ease}'+
    '.obs-orb-core{width:14px;height:14px;border-radius:50%;background:#dcb26e;box-shadow:0 0 14px rgba(220,178,110,.9);transition:transform .4s ease}'+
    '.obs-orb-ring{position:absolute;inset:-1px;border-radius:50%;border:1px solid rgba(220,178,110,.55);opacity:0;pointer-events:none}'+
    '.obs-eq{display:flex;align-items:flex-end;gap:3px;height:12px}'+
    '.obs-eq i{width:3px;height:5px;border-radius:2px;background:#dcb26e;opacity:.55;transform-origin:bottom}'+
    '.obs-orb-label{font-size:11px;letter-spacing:.16em;text-transform:uppercase;color:rgba(240,232,216,.72)}'+
    '@keyframes obsBreathe{0%,100%{transform:scale(1)}50%{transform:scale(1.045)}}'+
    '@keyframes obsPulse{0%{transform:scale(1);opacity:.65}100%{transform:scale(1.65);opacity:0}}'+
    '@keyframes obsEq{0%,100%{transform:scaleY(.5)}50%{transform:scaleY(2.6)}}'+
    '@keyframes obsOrbit{from{transform:rotate(0deg) translateX(38px)}to{transform:rotate(360deg) translateX(38px)}}'+
    '.obs-orb-stage[data-state="idle"] .obs-orb{animation:obsBreathe 3.6s ease-in-out infinite}'+
    '.obs-orb-stage[data-state="listening"] .obs-orb{box-shadow:0 0 34px rgba(220,178,110,.5),inset 0 0 18px rgba(0,0,0,.9)}'+
    '.obs-orb-stage[data-state="listening"] .obs-orb-ring{animation:obsPulse 1.8s ease-out infinite}'+
    '.obs-orb-stage[data-state="listening"] .obs-orb-ring.r2{animation-delay:.9s}'+
    '.obs-orb-stage[data-state="speaking"] .obs-eq i{animation:obsEq .7s ease-in-out infinite;opacity:1}'+
    '.obs-orb-stage[data-state="speaking"] .obs-eq i:nth-child(2){animation-delay:.12s}'+
    '.obs-orb-stage[data-state="speaking"] .obs-eq i:nth-child(3){animation-delay:.24s}'+
    '.obs-orb-stage[data-state="speaking"] .obs-eq i:nth-child(4){animation-delay:.36s}'+
    '.obs-orb-stage[data-state="speaking"] .obs-eq i:nth-child(5){animation-delay:.48s}'+
    '.obs-orb-stage[data-state="speaking"] .obs-orb-core{transform:scale(1.35)}'+
    '.obs-orb-orbit{position:absolute;top:50%;left:50%;width:6px;height:6px;margin:-3px;border-radius:50%;background:#dcb26e;opacity:0}'+
    '.obs-orb-stage[data-state="thinking"] .obs-orb-orbit{opacity:1;animation:obsOrbit 1.4s linear infinite}'+
    '.obs-orb-stage[data-state="paused"] .obs-orb{border-color:rgba(220,178,110,.55);box-shadow:0 0 26px rgba(220,178,110,.38),inset 0 0 18px rgba(0,0,0,.9);animation:obsBreathe 2.2s ease-in-out infinite}'+
    '.obs-orb-stage[data-state="paused"] .obs-orb-ring{animation:obsPulse 2.4s ease-out infinite}'+
    '.obs-orb-stage[data-state="paused"] .obs-orb-core{opacity:.75}'+
    '@media (prefers-reduced-motion: reduce){.obs-orb,.obs-orb-ring,.obs-eq i,.obs-orb-orbit{animation:none !important}}';
    document.head.appendChild(orbStyle);
    var orbStage=document.createElement('div');
    orbStage.className='obs-orb-stage'; orbStage.setAttribute('data-state','idle');
    orbStage.setAttribute('aria-hidden','true');
    orbStage.innerHTML='<div class="obs-orb"><span class="obs-orb-ring"></span><span class="obs-orb-ring r2"></span><span class="obs-orb-orbit"></span><span class="obs-orb-core"></span></div><div class="obs-eq"><i></i><i></i><i></i><i></i><i></i></div><div class="obs-orb-label">Obsidian voice</div>';
    form.parentNode.insertBefore(orbStage, callBar);
    var orbLabel=orbStage.querySelector('.obs-orb-label');
    function setOrb(state,label){
      orbStage.setAttribute('data-state',state);
      if(label) orbLabel.textContent=label;
    }
    var _callStatus=callStatus;
    callStatus=function(m){
      _callStatus(m);
      var t=String(m||'');
      if(/Listening/.test(t)) setOrb('listening','Listening');
      else if(/speaking/i.test(t)) setOrb('speaking','Speaking');
      else if(/Calling|Loading|detected/.test(t)) setOrb('thinking','One moment');
      else if(/blocked|stopped|error|paused|keeps|No speech|No microphone|not supported/i.test(t)) setOrb('paused','Tap call bar to talk');
      else if(t===IDLE) setOrb('idle','Obsidian voice');
    };

    function fmtTime(){ var s=Math.floor((Date.now()-callStart)/1000); return Math.floor(s/60)+':'+('0'+(s%60)).slice(-2); }
    function endCall(bye){
      if(!callOn) return; callOn=false; callPaused=false; callRecActive=false;
      if(callTimer){clearInterval(callTimer);callTimer=null;}
      if(listenTimer){clearTimeout(listenTimer);listenTimer=null;}
      stopRecIntentional('end-call'); callRec=null;
      callBtn.textContent='📞 Start call'; callBtn.style.background='rgba(220,178,110,.14)';
      callTime.textContent='';
      if(bye){ voiceOn=true; speakText((tpl().bye||T.en.bye), function(){ voiceOn=false; callStatus(IDLE); }, false, 'bye'); }
      else { voiceOn=false; stopAllSpeech(); callStatus(IDLE); }
    }
    function listenCall(fromTap){
      if(!callOn || callPaused || callRecActive) return;
      if(fromTap){ /* synchronous in tap gesture: no async delay.
           Permission preflight via Permissions API only (no mic stream:
           getUserMedia open/stop makes Android recognition abort). */
        try{ if(navigator.permissions && navigator.permissions.query){
          navigator.permissions.query({name:'microphone'}).then(function(p){ vlog('mic-permission:'+p.state); }).catch(function(){ vlog('mic-permission:unknown'); });
        } else vlog('mic-permission:unsupported'); }catch(e){ vlog('mic-permission:unknown'); }
        if(listenTimer){clearTimeout(listenTimer);listenTimer=null;}
      }
      /* TTS may still hold Android audio focus right after speaking;
         starting recognition then aborts instantly. Wait it out. */
      if(!fromTap && (ttsBusy() || (lastTtsEndAt && Date.now() < lastTtsEndAt + 1500))){
        vlog('listen-deferred-tts'); scheduleListen(250); return;
      }
      if(!SR){ callPaused=true; callStatus('🎙 Voice call needs Chrome — call paused, type your message instead'); return; }
      callStatus('🎙 Listening… speak now');
      /* Fresh recognizer per listen/retry: dispose old handlers so a
         stale instance can never abort the new one. */
      if(callRecObj){ try{ callRecObj.onstart=callRecObj.onresult=callRecObj.onend=callRecObj.onerror=null; }catch(e){} }
      var r=new SR(); callRecObj=r;
      callRec=r; callRecActive=true; intentionalStop=false; recAudioStarted=false;
      var recLangs=[voiceLang,'en-US','en',(navigator.language||'en-US')].filter(function(v,i,a){return v&&a.indexOf(v)===i;});
      var recLang=window.__obsRecLangFallback ? 'en-US' : voiceLang;
      vlog('rec-start:'+recLang+(fromTap?' tap':' auto'));
      var recStartedAt=Date.now();
      r.lang=recLang; r.interimResults=true; r.continuous=false; r.maxAlternatives=1;
      var sent=false, got=false, errSeen=null, recStarted=false, gen=++callGen;
      r.onstart=function(){ recStarted=true; vlog('rec-onstart'); callStatus('🎙 Listening ('+recLang+')… speak now'); };
      r.onaudiostart=function(){ recAudioStarted=true; recEverAudio=true; vlog('rec-onaudiostart'); };
      r.onsoundstart=function(){ vlog('rec-onsoundstart'); };
      r.onspeechstart=function(){ vlog('rec-onspeechstart'); };
      r.onresult=function(e){
        got=true; vlog('rec-result');
        var t=''; for(var i=0;i<e.results.length;i++) t+=e.results[i][0].transcript;
        input.value=t;
        if(!sent && e.results[e.results.length-1].isFinal && t.trim()){
          sent=true; silentCycles=0; callErrStreak=0; abortRetries=0; input.value=''; applyDetectedLang(t.trim()); callStatus('💬 '+t.trim());
          handleUser(t.trim()); /* botSay -> __obsSpeak -> listenCall loop */
          setTimeout(function(){ if(callOn && !speaking && !callPaused && callRec===r) listenCall(); }, 8000);
        }
      };
      r.onend=function(){
        if(gen!==callGen) return; /* stale recognizer, ignore */
        callRecActive=false; vlog('rec-onend err='+(errSeen||'none')+' got='+got+' intentional='+intentionalStop);
        var instant = Date.now()-recStartedAt < 1500;
        var act = micDecision({callOn:callOn, sent:sent, paused:callPaused, err:errSeen,
          intentional:intentionalStop, abortRetries:abortRetries, instant:instant,
          got:got, streak:callErrStreak, silent:silentCycles});
        vlog('rec-decision:'+act);
        if(act==='ignore' || act==='ignore-intentional') return;
        if(act==='retry-abort'){
          /* System aborted us: auto-retry up to 5, backoff 1s/2s/3s.
             Pause only after the 5th abort. */
          abortRetries++; callLastErr='';
          var backoff=[1000,2000,3000,3000,3000][abortRetries-1]||3000;
          vlog('abort-retry:'+abortRetries+'/5 in '+backoff+'ms');
          callStatus('🎙 Mic restarting ('+abortRetries+'/5)…');
          scheduleListen(backoff); return;
        }
        if(instant && !got) callErrStreak++; else if(got) callErrStreak=0;
        if(act==='pause'){
          callPaused=true;
          callStatus(recEverAudio
            ? '🎙 Mic stopped'+(callLastErr?' ('+callLastErr+')':'')+' after retries — call is still on. Tap call bar and speak, or type below'
            : '🎙 Mic stopped'+(callLastErr?' ('+callLastErr+')':'')+' after retries, no audio started — device speech service may be unavailable. Tap call bar and speak, check Chrome / Google voice typing, or type below. Call is still on');
          return;
        }
        if(act==='silence-prompt' || act==='silence-wait'){
          silentCycles++;
          if(act==='silence-prompt'){ callStatus('🔊 '+(tpl().still||T.en.still)); speakText(tpl().still||T.en.still, function(){ if(callOn && !callPaused) scheduleListen(400); }, false, 'still'); return; }
          silentCycles=0;
          callStatus('🎙 No speech heard — call is still on. Speak now, or Tap call bar and speak');
          scheduleListen(2500); return;
        }
        if(!got && !errSeen) silentCycles++;
        callRestarts++;
        scheduleListen(instant ? Math.min(600*callErrStreak,2400) : 500);
      };
      r.onerror=function(e){
        errSeen=e.error; callLastErr=e.error; vlog('rec-onerror:'+e.error+' intentional='+intentionalStop);
        if(e.error==='no-speech'){ errSeen=null; return; } /* silence: onend handles */
        if(e.error==='aborted'){ return; } /* onend decides: ignore intentional / retry x5 backoff / pause */
        /* Hard errors: pause now, show exact code, retry only on tap.
           No getUserMedia preflight: on Android Chrome opening+stopping
           a mic stream makes recognition abort (learned Dec 8). */
        callPaused=true;
        if(e.error==='not-allowed'||e.error==='service-not-allowed'){
          callStatus('🎙 Mic blocked ('+e.error+') — tap the lock icon in Chrome address bar, allow Microphone, then Tap call bar and speak. Call is still on');
        } else if(e.error==='language-not-supported'){ window.__obsRecLangFallback=true;
          callStatus('🎙 Mic language not supported ('+e.error+') — pick English, then Tap call bar and speak. Call is still on');
        } else if(e.error==='network'){
          callStatus('🎙 Mic network error (network) — Android voice service could not connect. Check internet / Google voice typing, then Tap call bar and speak, or type below. Call is still on');
        } else if(e.error==='audio-capture'){
          callStatus('🎙 No microphone found (audio-capture) — check Android mic permission for Chrome, then Tap call bar and speak, or type below. Call is still on');
        } else {
          callStatus('🎙 Mic stopped ('+e.error+') — Tap call bar and speak again, or type below. Call is still on');
        }
      };
      try{ r.start(); }catch(e){
        vlog('rec-start-throw:'+(e&&e.name||'error'));
        if(e && e.name==='InvalidStateError'){ callRecActive=true; return; } /* already listening */
        callRecActive=false; callErrStreak++;
        callPaused=true; callStatus('🎙 Mic could not start ('+(e&&e.name||'error')+') — Tap call bar and speak again, or type below. Call is still on');
      }
    }
    callBtn.addEventListener('click', function(){
      if(callOn){ endCall(true); return; }
      if(!SR){ callStatus('Voice call needs Chrome — type your message instead'); return; }
      callOn=true; callPaused=false; callErrStreak=0; silentCycles=0; callRestarts=0; callLastErr=''; abortRetries=0; intentionalStop=false; callStart=Date.now(); vlog('call-start');
      voiceOn=true;
      callBtn.textContent='⏹ End call'; callBtn.style.background='rgba(220,80,80,.22)';
      callTime.textContent='0:00';
      callTimer=setInterval(function(){ if(callOn) callTime.textContent=fmtTime(); },1000);
      callStatus('📞 Calling ObsidianHQ assistant…');
      addMsg(tpl().greet, 'bot'); scrollDown(); /* Obsi intro: voice + text bubble */
      speakIntro(tpl().greet, function(){ if(callOn && !callPaused) scheduleListen(0); }); /* synchronous in tap; mic only after TTS end/failure + strict idle/quiet */
    });
    callBar.addEventListener('click', function(e){
      if(!callOn || e.target===callBtn) return;
      if(Date.now()-callStart < 900) return; /* Start tap bubble guard */
      if(callPaused){ /* tap-to-talk resume, inside user gesture */
        callPaused=false; callErrStreak=0; silentCycles=0; callLastErr=''; abortRetries=0; recEverAudio=false;
        callStatus('🎙 Listening… speak now');
        listenCall(true); return; /* synchronous recognition start in tap */
      }
      if(speaking || ttsBusy()){ /* barge-in: stop TTS only, never mic */
        vlog('barge-in'); stopAllSpeech(); lastTtsEndAt=Date.now()-1200; setTimeout(function(){ if(callOn&&!callPaused) listenCall(true); },300);
      }
    });
    document.getElementById('chatClose').addEventListener('click', function(){ if(callOn) endCall(false); });

    /* VOICE-GUIDED NAVIGATION (SAIF Dec 9): explicit "show / take me to X"
       -> voice confirms, navigates, auto-scrolls + highlight ring.
       Mere mention -> answer first, offer in voice, navigate only on yes.
       Call state survives navigation via sessionStorage; auto-resume
       listening, else clear tap-to-continue. */
    var NAV_TOPICS = [
      {id:'audit', url:'/studio#briefForm', find:'brief', label:'the free audit brief',
       kw:/(free audit|audit page|website audit|অডিট|audit korte|audit dekhao)/},
      {id:'shopify', url:'/order?pkg=shopify', find:'shopify', label:'our Shopify Store package',
       kw:/(shopify|shopify page|online store|e-?commerce|sell online|facebook page|store page|dokan|শপিফাই|অনলাইন (স্টোর|দোকান)|tienda|boutique en ligne|online-shop|dyqan online|κατάστημα|متجر|दुकान|loja online|negozio online|webwinkel|магазин|mağaza|toko online)/},
      {id:'seo', url:'/packages', find:'seo', label:'our SEO Growth package',
       kw:/(\bseo\b|seo page|google business|search ranking|এসইও|গুগল বিজনেস|posicionamiento|référencement|suchmaschinen|optimizim|βελτιστοποίηση|تحسين محركات|एसईओ|otimização|ottimizzazione|zoekmachine|продвижение|arama motoru)/},
      {id:'order', url:'/order', find:'order', label:'the order page',
       kw:/(order page|order korte|place an order|checkout|buy now|অর্ডার|pedido|commande|bestellen|porosi|παραγγελία|طلب|ऑर्डर|encomenda|ordine|bestelling|заказ|sipariş|pesan)/},
      {id:'book', url:'/book', find:'book', label:'the booking page for a free call',
       kw:/(book a call|booking page|book page|schedule a call|free call|call book|book korte|কল বুক|বুকিং|reservar|réserver|termin|rezervo|κλείσω|حجز|बुक|agendar|prenotare|afspraak|записаться|randevu|jadwal)/},
      {id:'work', url:'/work', find:'work', label:'our work and concept designs',
       kw:/(portfolio|work page|your work|see (your|the) work|examples|previous projects|kaj dekhao|kaj er page|কাজ দেখ|পোর্টফোলিও|portafolio|réalisations|arbeiten|punët|έργα|أعمال|काम|trabalhos|lavori|werk|работы|çalışmalar|portofolio)/},
      {id:'brief', url:'/studio#briefForm', find:'brief', label:'the two-minute brief form',
       kw:/(brief form|start (my|the) brief|project brief|ব্রিফ|formulario|formulaire|formular|formulari|φόρμα|نموذج|फ़ॉर्म|formulário|modulo|formulier|форма|form)/},
      {id:'contact', url:'/contact', find:'contact', label:'our contact page',
       kw:/(contact page|contact (you|us)|jogajog|যোগাযোগ|contacto|kontakt|kontakti|επικοινωνία|تواصل|संपर्क|contato|contatto|contact|контакт|iletişim|kontak)/},
      {id:'price', url:'/packages', find:'standard', label:'our packages and prices',
       kw:/(packages?|package page|prices?|pricing|cost|how much|dam koto|damer page|দাম|প্যাকেজ|খরচ|precio|paquete|prix|forfait|preis|paket|çmim|paketa|τιμή|πακέτο|سعر|باقة|कीमत|पैकेज|preço|pacote|prezzo|pacchetto|prijs|pakket|цена|пакет|fiyat|harga)/},
      {id:'services', url:'/services', find:'service', label:'our services page',
       kw:/(services?|service page|what do you (do|offer)|service ki|সার্ভিস|সেবা|servicios|services|leistungen|shërbime|υπηρεσίες|خدمات|सेवाएं|serviços|servizi|diensten|услуги|hizmetler|layanan)/}
    ];
    var NAV_VERB = /(show me|take me|open|go to|visit|bring me|navigate|see the|see your|dekhao|dekhte chai|niye jao|kholo|page e jao|page ta dekhao|page dekhao|page e niye|e niye jao|দেখাও|দেখতে চাই|নিয়ে যাও|খোলো|muéstrame|llévame|abrir|montre|ouvre|aller|zeig|öffnen|geh|shfaq|hap|më ç|δείξε|άνοιξε|اعرض|افتح|दिखाओ|खोलो|mostra|abre|apri|mostrami|laat zien|openen|покажи|открой|göster|aç|tampilkan|buka)/;
    var YES_RE = /^(yes|yeah|yep|ok|okay|sure|please|hae|ha|হ্যাঁ|হা|ঠিক আছে|sí|si|oui|ja|po|ναι|نعم|हाँ|sim|certo|gracias sí|evet|ya|baik)(?:\b|(?=\s|$))/;
    var NO_RE = /^(no|nope|not now|na|না|লাগবে না|no gracias|non|nein|jo|όχι|لا|नहीं|não|nee|нет|hayır|tidak)(?:\b|(?=\s|$))/;
    var pendingNav = null;
    function navText(id, kind){
      var bn = voiceLang.slice(0,2)==='bn';
      var t = NAV_TOPICS.filter(function(x){return x.id===id;})[0];
      if (kind==='go') return bn ? 'ঠিক আছে, আপনাকে নিয়ে যাচ্ছি।' : 'Taking you to ' + t.label + '.';
      if (kind==='offer') return bn ? 'আমি কি আপনাকে সেই পেজে নিয়ে যাব?' : 'Shall I take you to ' + t.label + '?';
      return bn ? 'এই যে, পৌঁছে গেছি। আর কিছু জানতে চান?' : 'Here it is. What else would you like to know?';
    }
    function goNav(topic){
      pendingNav = null; window.__obsPendingNav = null;
      var confirm = navText(topic.id,'go');
      window.__obsSuppressSpeak = true;
      botSay('<strong>' + confirm + '</strong>', null, false, 300);
      try { sessionStorage.setItem('obsNavResume', JSON.stringify(
        {find:topic.find, label:topic.label, id:topic.id, call:!!callOn, lang:voiceLang, ts:Date.now()})); } catch(e){}
      var done=false;
      var nav=function(){ if(done) return; done=true; window.location.href = topic.url; };
      if (voiceOn) { speakText(confirm, nav); setTimeout(nav, 4000); }
      else setTimeout(nav, 900);
    }
    window.__obsNavHandle = function(text){
      var t = text.toLowerCase().trim();
      if (pendingNav && YES_RE.test(t)) { goNav(pendingNav); return true; }
      if (pendingNav && NO_RE.test(t)) {
        pendingNav=null; window.__obsPendingNav=null;
        botSay('No problem — ask me anything else, or say "show me" and the page name any time.', MAIN_CHIPS, false, 500);
        return true;
      }
      var topic = null;
      for (var i=0;i<NAV_TOPICS.length;i++) if (NAV_TOPICS[i].kw.test(t)) { topic=NAV_TOPICS[i]; break; }
      if (!topic) { pendingNav=null; window.__obsPendingNav=null; return false; }
      if (NAV_VERB.test(t) || /(page|পেজ)/.test(t)) { goNav(topic); return true; }
      /* mere mention: answer normally, offer navigation by voice */
      pendingNav = topic;
      window.__obsPendingNav = {offer: navText(topic.id,'offer')};
      return false;
    };
    /* After navigation: auto-scroll to section, highlight, resume call */
    (function(){
      var raw=null; try{ raw=sessionStorage.getItem('obsNavResume'); sessionStorage.removeItem('obsNavResume'); }catch(e){}
      if(!raw) return;
      var st; try{ st=JSON.parse(raw); }catch(e){ return; }
      if(!st || Date.now()-st.ts > 120000) return;
      setTimeout(function(){
        var els = document.querySelectorAll('h1,h2,h3,section,article,form,[id]');
        var target=null;
        for(var i=0;i<els.length;i++){
          var el=els[i];
          if(el.closest && el.closest('#chatPanel')) continue;
          var txt=((el.id||'')+' '+(el.textContent||'').slice(0,200)).toLowerCase();
          if(txt.indexOf(st.find)>-1){ target=el; break; }
        }
        if(target){
          target.scrollIntoView({behavior:'smooth', block:'center'});
          var old=target.style.cssText;
          target.style.outline='3px solid rgba(220,178,110,.95)';
          target.style.outlineOffset='6px'; target.style.borderRadius='12px';
          target.style.transition='outline-color .6s';
          setTimeout(function(){ target.style.outlineColor='transparent';
            setTimeout(function(){ target.style.cssText=old; },700); },3200);
        }
        if(st.call){
          openChat(); voiceOn=true;
          callOn=true; callPaused=false; callErrStreak=0; silentCycles=0; callRestarts=0; callStart=Date.now();
          callBtn.textContent='⏹ End call'; callBtn.style.background='rgba(220,80,80,.22)';
          callTime.textContent='0:00';
          callTimer=setInterval(function(){ if(callOn) callTime.textContent=fmtTime(); },1000);
          callStatus('📞 Call resumed — listening…');
          speakText(navText(st.id,'here'), function(){ if(callOn) listenCall(); });
          /* if mic auto-resume is blocked, listenCall error handler shows
             lock-icon instruction and resets button to Start call */
          setTimeout(function(){ if(callOn && !speaking && !callPaused && !callRecActive) listenCall(); }, 5000);
        }
      }, 650);
    })();
    /* SAIF Dec 9: only call + text. No separate mic/speaker buttons —
       voice lives in Start call; typing stays as the text option. */
    form.style.gap='8px';
    input.style.minWidth='0'; input.style.flex='1 1 auto';
    input.placeholder='Type a message…';
    form.insertBefore(langSel, form.firstChild);
    setStatus(IDLE);
  })();
})();

;

(function(){
  var TITLES = {
    home: 'ObsidianHQ — Web Design Agency for Business',
    work: 'Website Design Portfolio — Our Work | ObsidianHQ',
    services: 'Website Design Services & Process | ObsidianHQ',
    packages: 'Website Design Prices & Packages | ObsidianHQ',
    care: 'Website Care Plans & Contracts | ObsidianHQ',
    order: 'Order Website Design Services | ObsidianHQ',
    reviews: 'Reviews & Case Studies | ObsidianHQ',
    studio: 'About the Studio — Web Design Agency | ObsidianHQ',
    contact: 'Contact ObsidianHQ — Web Design Agency',
    portal: 'Client Portal Demo — Track Your Website Project | ObsidianHQ',
    blog: 'Blog & Insights — Business Website Guides | ObsidianHQ',
    'blog-cost': 'How Much Does a Business Website Cost in 2026? | ObsidianHQ',
    'blog-instagram': 'Why Your Café or Salon Needs a Website (Even With Instagram) | ObsidianHQ',
    'blog-facebook': 'Website vs Facebook Page: What Actually Brings Customers | ObsidianHQ',
    'blog-direct-bookings': 'How Guesthouses and Hotels Can Earn More Direct Bookings | ObsidianHQ',
    'blog-google-profile': 'Google Business Profile Checklist for Local Businesses | ObsidianHQ',
    'case-obsidian': 'Case Study: Rebuilding ObsidianHQ’s Website for Speed & Search | ObsidianHQ',
    book: 'Book a Free Discovery Call | ObsidianHQ'
  };
  var DESCRIPTIONS = {
    home: 'Web design agency for businesses — ObsidianHQ builds custom websites, online stores and web apps that turn visitors into enquiries. Website design services delivered worldwide, prices from $80.',
    work: 'See real website design projects by ObsidianHQ — business websites, online stores and SEO work, live on the internet, plus concept demos you can open and click through.',
    services: 'Website design services from ObsidianHQ: custom business websites, Shopify stores ($250, up to 50 products), web apps and SEO & speed — plus the four-step process from first call to live site.',
    packages: 'Transparent website design prices from ObsidianHQ — Landing Pilot $80, Standard $250, Shopify Store $250, Premium $450 and the Elite flagship at $2,999. Business website packages, readable before the call.',
    care: 'Website care plans from ObsidianHQ — hosting, updates, backups, security and small edits in one monthly line from $79/mo, plus studio retainers for ongoing website work.',
    order: 'Order website design services from ObsidianHQ, direct or on Fiverr — send the 2-minute brief, take a free discovery call, and get a quote in writing within 24–48 hours.',
    reviews: 'Reviews and proof from ObsidianHQ — website design case studies with results you can check, and verified client reviews on Fiverr.',
    studio: 'Meet ObsidianHQ, a founder-led web design agency — founder Saif Siam, the specialist bench of expert builders behind every segment, our build process, FAQ and the 2-minute brief builder.',
    contact: 'Contact ObsidianHQ for website design services — WhatsApp is fastest, or email hello@obsidianhq.studio for a reply within 24 hours and a quote in 24–48 hours.',
    portal: 'Client portal demo from ObsidianHQ — see how clients track website project progress, milestones and deliverables. Demo preview with sample data.',
    blog: 'Honest guides for business owners from ObsidianHQ — what a website costs in 2026, why cafés and salons need a website alongside Instagram, and website vs Facebook page compared.',
    'blog-cost': 'How much does a business website cost in 2026? Transparent starting prices from ObsidianHQ — $80 Landing Pilot, $250 Standard, $450 Premium, $2,999 Elite — plus the five factors that move any website quote.',
    'blog-instagram': 'You have Instagram — so why does your café or salon still need a website? Google search, a current menu and price list, one-tap booking, and trust a social profile cannot give you.',
    'blog-facebook': 'Website vs Facebook page — an honest comparison of what actually brings customers: ownership, Google search, trust, selling, community and cost, and why most businesses run both.',
    'blog-direct-bookings': 'A practical direct-booking checklist for guesthouses and hotels: prices, availability, one-tap WhatsApp booking, reviews, languages and Google — without booking promises.',
    'blog-google-profile': 'A practical Google Business Profile checklist: categories, hours, services, photos, honest reviews, consistent details and measuring calls, directions and website clicks.',
    'case-obsidian': 'Measured case study: ObsidianHQ rebuilt its own website from 2.97 MB pages with duplicate meta to pre-rendered pages at 8.7–13.4 KB compressed — with honest limits.',
    book: 'Book a free 15–30 minute discovery call with ObsidianHQ. Send a booking request with your preferred time and time zone; we confirm personally within 24 hours.'
  };
  /* Real per-page paths — home is the root, every other page is /<name>. */
  var PATHS = {
    home: '/',
    work: '/work',
    services: '/services',
    packages: '/packages',
    care: '/care',
    order: '/order',
    reviews: '/reviews',
    studio: '/studio',
    contact: '/contact',
    portal: '/portal',
    blog: '/blog',
    'blog-cost': '/blog/website-cost-2026',
    'blog-instagram': '/blog/cafe-salon-website-vs-instagram',
    'blog-facebook': '/blog/website-vs-facebook-page',
    'blog-direct-bookings': '/blog/direct-bookings-guesthouse-hotel',
    'blog-google-profile': '/blog/google-business-profile-checklist',
    'case-obsidian': '/case-studies/obsidianhq-website',
    book: '/book'
  };
  var SITE = 'https://obsidianhq.studio';
  var PAGE_ORDER = ['home','work','services','packages','care','order','reviews','blog','blog-cost','blog-instagram','blog-facebook','blog-direct-bookings','blog-google-profile','case-obsidian','studio','contact','book','portal'];
  var lastPage = null;
  var firstRender = true;
  /* The page currently on screen. This — not the URL — is the source of
     truth for what is shown. Inside the sandboxed viewer this page runs
     in, history.pushState throws and URL writes can be swallowed by the
     host shell, so any router that re-reads the URL after a tap renders
     the home page again and every bar button looks dead. */
  var shown = null;
  /* Resolve a page name from a real URL path ('/work', '/work/', '/').
     Returns null when the path is not one of ours — e.g. the gateway
     path of the sandboxed viewer this page is previewed in — so callers
     can fall back instead of guessing. */
  function pageFromPath(path){
    if (typeof path !== 'string') return null;
    var p = path.split(/[?#]/)[0].replace(/\/+$/, '');
    if (p === '') return 'home';
    for (var k in PATHS) { if (PATHS[k] === p) return k; }
    return null;
  }
  /* Legacy '#/page' links from before the move to real paths. */
  function pageFromHash(){
    var h = '';
    try { h = (location.hash || ''); } catch (e) {}
    if (h.charAt(1) !== '/') return null;
    h = h.replace(/^#\/?/, '').split(/[?#]/)[0];
    return TITLES.hasOwnProperty(h) ? h : null;
  }
  function setMeta(id, attr, value){
    var el = document.getElementById(id);
    if (el) el.setAttribute(attr, value);
  }
  var AUTHOR = { '@type': 'Person', 'name': 'Saif Siam', 'jobTitle': 'Founder, ObsidianHQ' };
  var PUBLISHER = { '@type': 'Organization', 'name': 'ObsidianHQ', 'url': 'https://obsidianhq.studio/', 'logo': 'https://obsidianhq.studio/assets/img-eded8111de.png' };
  var SCHEMAS = {
    blog: { '@context': 'https://schema.org', '@type': 'Blog', '@id': 'https://obsidianhq.studio/blog#blog', 'url': 'https://obsidianhq.studio/blog', 'name': 'ObsidianHQ — Blog / Insights', 'description': 'Honest guides for business owners: website costs, direct bookings, Google Business Profiles, Instagram vs website, and website vs Facebook page.', 'publisher': PUBLISHER, 'inLanguage': 'en', 'blogPost': [
      { '@type': 'BlogPosting', 'headline': 'How much does a business website cost in 2026?', 'url': 'https://obsidianhq.studio/blog/website-cost-2026', 'datePublished': '2026-12-06', 'author': AUTHOR },
      { '@type': 'BlogPosting', 'headline': 'Why your café or salon needs a website when you already have Instagram', 'url': 'https://obsidianhq.studio/blog/cafe-salon-website-vs-instagram', 'datePublished': '2026-12-06', 'author': AUTHOR },
      { '@type': 'BlogPosting', 'headline': 'Website vs Facebook page: what actually brings customers', 'url': 'https://obsidianhq.studio/blog/website-vs-facebook-page', 'datePublished': '2026-12-06', 'author': AUTHOR },
      { '@type': 'BlogPosting', 'headline': 'How guesthouses and hotels can earn more direct bookings', 'url': 'https://obsidianhq.studio/blog/direct-bookings-guesthouse-hotel', 'datePublished': '2026-12-08', 'author': AUTHOR },
      { '@type': 'BlogPosting', 'headline': 'Google Business Profile checklist for local businesses', 'url': 'https://obsidianhq.studio/blog/google-business-profile-checklist', 'datePublished': '2026-12-08', 'author': AUTHOR }
    ] },
    'blog-cost': { '@context': 'https://schema.org', '@type': 'Article', 'headline': 'How much does a business website cost in 2026?', 'description': 'Transparent starting website prices — $80 Landing Pilot, $250 Standard, $450 Premium, $2,999 Elite — and the five factors that move any website quote.', 'url': 'https://obsidianhq.studio/blog/website-cost-2026', 'mainEntityOfPage': 'https://obsidianhq.studio/blog/website-cost-2026', 'datePublished': '2026-12-06', 'dateModified': '2026-12-06', 'author': AUTHOR, 'publisher': PUBLISHER, 'image': 'https://obsidianhq.studio/assets/img-b8acf09691.webp', 'inLanguage': 'en' },
    'blog-instagram': { '@context': 'https://schema.org', '@type': 'Article', 'headline': 'Why your café or salon needs a website when you already have Instagram', 'description': 'Google search, a current menu and price list, one-tap booking, and trust a social profile cannot give you.', 'url': 'https://obsidianhq.studio/blog/cafe-salon-website-vs-instagram', 'mainEntityOfPage': 'https://obsidianhq.studio/blog/cafe-salon-website-vs-instagram', 'datePublished': '2026-12-06', 'dateModified': '2026-12-06', 'author': AUTHOR, 'publisher': PUBLISHER, 'image': 'https://obsidianhq.studio/assets/img-b8acf09691.webp', 'inLanguage': 'en' },
    'blog-facebook': { '@context': 'https://schema.org', '@type': 'Article', 'headline': 'Website vs Facebook page: what actually brings customers', 'description': 'An honest comparison of website vs Facebook page — ownership, Google search, trust, selling, community and cost — and why most businesses run both.', 'url': 'https://obsidianhq.studio/blog/website-vs-facebook-page', 'mainEntityOfPage': 'https://obsidianhq.studio/blog/website-vs-facebook-page', 'datePublished': '2026-12-06', 'dateModified': '2026-12-06', 'author': AUTHOR, 'publisher': PUBLISHER, 'image': 'https://obsidianhq.studio/assets/img-b8acf09691.webp', 'inLanguage': 'en' },
    'blog-direct-bookings': { '@context': 'https://schema.org', '@type': 'Article', 'headline': 'How guesthouses and hotels can earn more direct bookings', 'description': 'Prices, availability, WhatsApp booking, reviews, languages and Google — a practical direct-booking checklist.', 'url': 'https://obsidianhq.studio/blog/direct-bookings-guesthouse-hotel', 'mainEntityOfPage': 'https://obsidianhq.studio/blog/direct-bookings-guesthouse-hotel', 'datePublished': '2026-12-08', 'dateModified': '2026-12-08', 'author': AUTHOR, 'publisher': PUBLISHER, 'image': 'https://obsidianhq.studio/assets/img-b8acf09691.webp', 'inLanguage': 'en' },
    'blog-google-profile': { '@context': 'https://schema.org', '@type': 'Article', 'headline': 'Google Business Profile checklist for local businesses', 'description': 'Categories, hours, services, photos, honest reviews and measuring real customer actions.', 'url': 'https://obsidianhq.studio/blog/google-business-profile-checklist', 'mainEntityOfPage': 'https://obsidianhq.studio/blog/google-business-profile-checklist', 'datePublished': '2026-12-08', 'dateModified': '2026-12-08', 'author': AUTHOR, 'publisher': PUBLISHER, 'image': 'https://obsidianhq.studio/assets/img-b8acf09691.webp', 'inLanguage': 'en' },
    'case-obsidian': { '@context': 'https://schema.org', '@type': 'Article', 'headline': 'Rebuilding ObsidianHQ’s website for speed and search', 'description': 'Measured before-and-after: page weight, unique meta, structured data, analytics and booking — and what is not claimed yet.', 'url': 'https://obsidianhq.studio/case-studies/obsidianhq-website', 'mainEntityOfPage': 'https://obsidianhq.studio/case-studies/obsidianhq-website', 'datePublished': '2026-12-08', 'dateModified': '2026-12-08', 'author': AUTHOR, 'publisher': PUBLISHER, 'image': 'https://obsidianhq.studio/assets/img-b8acf09691.webp', 'inLanguage': 'en' }
  };
  function updateMeta(cur){
    var url = SITE + PATHS[cur];
    var schemaEl = document.getElementById('pageSchema');
    if (schemaEl) schemaEl.textContent = SCHEMAS[cur] ? JSON.stringify(SCHEMAS[cur]) : '';
    setMeta('metaDescription', 'content', DESCRIPTIONS[cur]);
    setMeta('canonicalLink', 'href', url);
    setMeta('ogTitle', 'content', TITLES[cur]);
    setMeta('ogDescription', 'content', DESCRIPTIONS[cur]);
    setMeta('ogUrl', 'content', url);
    setMeta('twTitle', 'content', TITLES[cur]);
    setMeta('twDescription', 'content', DESCRIPTIONS[cur]);
  }
  function render(cur){
    var dirClass = 'page-enter-next';
    if (lastPage && PAGE_ORDER.indexOf(cur) < PAGE_ORDER.indexOf(lastPage)) dirClass = 'page-enter-prev';
    var animate = !firstRender && lastPage !== null && lastPage !== cur && !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    document.querySelectorAll('.page').forEach(function(pg){
      var on = pg.getAttribute('data-page') === cur;
      pg.classList.remove('page-enter-next','page-enter-prev');
      pg.classList.toggle('active', on);
      if (on) {
        pg.querySelectorAll('.reveal').forEach(function(el){ el.classList.add('in'); });
        /* Images: pages sit at display:none until active, and lazy images
           inside a hidden page never start fetching in several in-app
           webviews (Facebook/Instagram browsers) — they stay broken even
           after the page is shown. The moment a page becomes visible,
           promote every image in it to eager loading, and re-request any
           image that already errored while hidden. */
        pg.querySelectorAll('img').forEach(function(im){
          if (im.complete && im.naturalWidth === 0 && !im.dataset.obsRetried) {
            im.dataset.obsRetried = '1';
            var s = im.getAttribute('src');
            if (s) im.src = s + (s.indexOf('?') === -1 ? '?' : '&') + 'r=1';
          }
        });
        if (animate) {
          void pg.offsetWidth;
          pg.classList.add(dirClass);
          setTimeout(function(){ pg.classList.remove('page-enter-next','page-enter-prev'); }, 260);
        }
      }
    });
    lastPage = cur;
    firstRender = false;
    var navKey = cur.indexOf('blog') === 0 ? 'blog' : (cur === 'case-obsidian' ? 'reviews' : (cur === 'book' ? 'contact' : cur));
    document.querySelectorAll('[data-nav]').forEach(function(a){
      a.classList.toggle('active', a.getAttribute('data-nav') === navKey);
    });
    document.title = TITLES[cur];
    updateMeta(cur);
    window.scrollTo(0,0);
    var mm = document.getElementById('mobileMenu');
    var mb = document.getElementById('menuBtn');
    if (mm) { mm.classList.remove('open'); }
    if (mb) { mb.setAttribute('aria-expanded','false'); }
  }
  /* Any image that fails mid-load (a dropped request on a slow mobile
     connection is the usual cause) gets exactly one automatic retry with
     a cache-busting query, so a transient failure never leaves a broken
     picture on the page. Capture phase: img error events do not bubble. */
  document.addEventListener('error', function(e){
    var t = e.target;
    if (!t || t.tagName !== 'IMG' || t.dataset.obsRetried) return;
    t.dataset.obsRetried = '1';
    var s = t.getAttribute('src');
    if (s) t.src = s + (s.indexOf('?') === -1 ? '?' : '&') + 'r=1';
  }, true);
  /* Switch the page from the tap itself, using internal state. The URL is
     updated afterwards, best-effort only, purely so deep links and the
     back button keep working where the host allows it — if every URL
     write is refused, the page has already switched and nothing breaks. */
  function go(page, skipUrl){
    if (!TITLES.hasOwnProperty(page)) page = 'home';
    shown = page;
    render(page);
    if (!skipUrl) {
      try { history.pushState(null, '', PATHS[page]); }
      catch (e1) {
        try { history.replaceState(null, '', PATHS[page]); }
        catch (e2) {
          try { location.hash = '#/' + page; } catch (e3) {}
        }
      }
    }
  }
  function onRouteClick(e){
    if (e.__obsidianRouted) return;
    var a = e.target;
    while (a && a !== document && !(a.tagName === 'A' && a.getAttribute && a.getAttribute('href'))) a = a.parentNode;
    if (!a || a === document || !a.getAttribute) return;
    var href = a.getAttribute('href') || '';
    var page = null;
    if (href.charAt(0) === '#') {
      /* Legacy '#/page' link — still resolves to the right page. */
      if (href.charAt(1) !== '/') return;
      page = href.replace(/^#\/?/, '').split(/[?#]/)[0];
    } else if (href.charAt(0) === '/') {
      page = pageFromPath(href);
      if (page === null) return;
    } else {
      return;
    }
    if (!TITLES.hasOwnProperty(page)) return;
    if (!document.querySelector('.page[data-page="' + page + '"]')) return;
    e.__obsidianRouted = true;
    e.preventDefault();
    go(page);
  }
  /* Registered twice — capture on window and bubble on document — so the
     tap is handled even if an in-app webview interferes with one path;
     the __obsidianRouted flag keeps a single tap from navigating twice. */
  window.addEventListener('click', onRouteClick, true);
  document.addEventListener('click', onRouteClick, false);
  /* Back/forward and address-bar changes: trust the real path first,
     then a legacy hash. If neither resolves (sandbox gateway path),
     keep showing the current page rather than snapping back home. */
  function onUrlChange(){
    var p = null;
    try { p = pageFromPath(location.pathname); } catch (e) {}
    if (p === null) p = pageFromHash();
    if (p !== null && p !== shown) { shown = p; render(p); }
  }
  window.addEventListener('hashchange', onUrlChange);
  window.addEventListener('popstate', onUrlChange);
  /* Initial route, in order: a data-initial-route attribute on <html>
     (prerendered copies), the real path the page was loaded at, then a
     legacy '#/page' hash, then home. */
  var initial = null;
  var attr = document.documentElement.getAttribute('data-initial-route');
  if (attr && TITLES.hasOwnProperty(attr)) initial = attr;
  if (initial === null) { try { initial = pageFromPath(location.pathname); } catch (e) {} }
  var legacy = pageFromHash();
  if (initial === null) initial = legacy;
  if (initial === null) initial = 'home';
  shown = initial;
  render(shown);
  /* A legacy hash link landed here — move the address bar to the real
     path (best-effort; in the sandbox this write may be refused). */
  if (legacy !== null && legacy === initial) {
    try { history.replaceState(null, '', PATHS[initial]); } catch (e) {}
  }
})();

;

(function(){
  var stage = document.getElementById('cfStage');
  if (!stage) return;
  var cards = Array.prototype.slice.call(stage.querySelectorAll('[data-cf]'));
  var dotsBox = document.getElementById('cfDots');
  var nowEl = document.getElementById('cfNow');
  var prevBtn = document.getElementById('cfPrev');
  var nextBtn = document.getElementById('cfNext');
  var total = cards.length;
  var idx = 0;
  var dragX = 0;
  var stepXCached = 0;
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var mobileMQ = window.matchMedia('(max-width: 760px)');

  var dots = cards.map(function(_, i){
    var d = document.createElement('button');
    d.type = 'button';
    d.className = 'cf-dot';
    d.setAttribute('aria-label', 'Go to card ' + (i + 1) + ' of ' + total);
    d.addEventListener('click', function(){ goTo(i); });
    dotsBox.appendChild(d);
    return d;
  });

  function render(){
    var mobile = mobileMQ.matches;
    /* On phones a neighbour sits one full card width (+ gap) away, so it is
       completely off-screen until the slide brings it in. Measure that step
       from a currently displayed card, not from cards[idx]: cards more
       than one step away are display:none, so the target card's own width
       reads as 0 and a far dot tap would abort the render entirely. */
    var stepX = 0;
    if (mobile) {
      var refCard = null;
      for (var k = 0; k < cards.length; k++) {
        if (cards[k].style.display !== 'none' && cards[k].offsetWidth > 0) { refCard = cards[k]; break; }
      }
      /* Home page hidden behind another route: every width reads as 0, so
         keep the last good layout — the hashchange re-render below fixes
         it on return. */
      if (!refCard) return;
      stepX = refCard.offsetWidth + 28;
      stepXCached = stepX;
    }
    cards.forEach(function(card, i){
      var off = i - idx;
      var abs = Math.abs(off);
      if (mobile) {
        /* One full card at a time: plain 2D slide that follows the finger
           1:1 — no rotation, scale, depth or fade, so no card's text can
           run over another's and the compositor does almost no work. */
        card.style.transform = 'translate(-50%,-50%) translateX(' + (off * stepX + dragX) + 'px)';
        card.style.opacity = '1';
      } else {
        var x = off * 96;
        var z = -abs * 130;
        var s = abs === 0 ? 1 : (abs === 1 ? 0.86 : 0.72);
        var ry = off === 0 ? 0 : (off > 0 ? -16 : 16);
        var op = abs === 0 ? 1 : (abs === 1 ? 0.78 : (abs === 2 ? 0.34 : 0));
        var dragShift = dragX ? (dragX / 3.2) : 0;
        card.style.transform = 'translate(-50%,-50%) translateX(calc(' + x + '% + ' + dragShift + 'px)) translateZ(' + z + 'px) rotateY(' + ry + 'deg) scale(' + s + ')';
        card.style.opacity = String(op);
      }
      card.style.zIndex = String(20 - abs);
      /* Only the centre card and its immediate neighbours are rendered;
         farther cards are removed from layout entirely until slid to,
         so no off-screen or invisible controls sit in the page. */
      card.style.display = abs > 1 ? 'none' : '';
      card.style.pointerEvents = abs > 1 ? 'none' : 'auto';
      card.setAttribute('aria-hidden', off === 0 ? 'false' : 'true');
      card.classList.toggle('is-active', off === 0);
      var link = card.querySelector('a');
      if (link) {
        link.tabIndex = off === 0 ? 0 : -1;
        /* A side card's button would sit half off-screen; it appears
           when the card slides to the centre. */
        link.style.display = off === 0 ? '' : 'none';
      }
      var inner = card.querySelector('.cf-card-inner');
      if (inner && off !== 0) inner.style.transform = '';
    });
    dots.forEach(function(d, i){ d.classList.toggle('active', i === idx); });
    if (nowEl) nowEl.textContent = String(idx + 1);
  }
  function goTo(n){ idx = (n + total) % total; dragX = 0; render(); }
  function next(){ goTo(idx + 1); }
  function prev(){ goTo(idx - 1); }
  prevBtn.addEventListener('click', prev);
  nextBtn.addEventListener('click', next);
  /* Clicking a visible side card brings it to the front — but only a
     real click: the tail of a drag that actually travelled is ignored
     (endDrag records how far the last drag went). */
  var lastDragDist = 0, lastDragEnd = 0;
  cards.forEach(function(card, i){
    card.addEventListener('click', function(){
      if (i === idx) return;
      if (performance.now() - lastDragEnd < 400 && lastDragDist > 8) return;
      goTo(i);
    });
  });
  stage.addEventListener('keydown', function(e){
    if (e.key === 'ArrowRight') { e.preventDefault(); next(); }
    if (e.key === 'ArrowLeft') { e.preventDefault(); prev(); }
  });

  /* Drag / swipe */
  var startX = null, startY = null, dragging = false;
  var lastMX = null, lastMT = 0, velX = 0, momentumRaf = null;
  stage.addEventListener('pointerdown', function(e){
    if (e.target.closest('a,button')) return;
    if (momentumRaf !== null) { cancelAnimationFrame(momentumRaf); momentumRaf = null; }
    startX = e.clientX; startY = e.clientY; dragging = true;
    velX = 0; lastMX = null; lastMT = 0;
    stage.classList.add('dragging');
    cards.forEach(function(card){ card.style.transition = 'none'; });
    try { stage.setPointerCapture(e.pointerId); } catch(err){}
  });
  /* Drag frames use a transform-only render: no layout reads, no attribute
     or class churn — just the compositor moving the two visible cards.
     Full render() still runs for navigation, dots and aria state. */
  function renderDrag(){
    if (!mobileMQ.matches || !stepXCached) { render(); return; }
    for (var j = 0; j < cards.length; j++) {
      var off = j - idx;
      if (Math.abs(off) > 1) continue;
      cards[j].style.transform = 'translate(-50%,-50%) translateX(' + (off * stepXCached + dragX) + 'px)';
    }
  }
  /* Drag updates are applied at most once per animation frame — the old
     handler re-rendered every card on every raw pointermove event, which
     is what made swiping feel laggy. */
  var rafQueued = false;
  function queueRender(){
    if (rafQueued) return;
    rafQueued = true;
    requestAnimationFrame(function(){ rafQueued = false; renderDrag(); });
  }
  stage.addEventListener('pointermove', function(e){
    if (!dragging || startX === null) return;
    var dx = e.clientX - startX;
    var dy = e.clientY - startY;
    if (Math.abs(dy) > Math.abs(dx) * 1.4 && Math.abs(dx) < 24) return;
    /* Smoothed finger velocity (px/ms) for the release glide. */
    var now = performance.now();
    if (lastMX !== null && now > lastMT) {
      velX = velX * 0.65 + ((e.clientX - lastMX) / (now - lastMT)) * 0.35;
    }
    lastMX = e.clientX; lastMT = now;
    dragX = dx;
    queueRender();
  });
  /* Ease into the target card with a duration matched to the distance
     left to travel, so a short settle feels snappy and a full slide
     keeps the same buttery curve. */
  function snapTo(target, fromDragX){
    target = Math.max(0, Math.min(total - 1, target));
    var remaining = stepXCached ? Math.abs((target - idx) * stepXCached + fromDragX) : 0;
    var dur = Math.round(Math.max(240, Math.min(560, remaining * 1.15)));
    cards.forEach(function(card){
      card.style.transition = 'transform ' + dur + 'ms cubic-bezier(.16,1,.3,1), opacity ' + Math.round(dur * 0.8) + 'ms cubic-bezier(.16,1,.3,1)';
    });
    goTo(target);
    setTimeout(function(){
      cards.forEach(function(card){ card.style.transition = ''; });
    }, dur + 60);
  }
  function endDrag(e){
    if (!dragging) return;
    dragging = false;
    stage.classList.remove('dragging');
    var dx = dragX;
    lastDragDist = Math.abs(dx);
    lastDragEnd = performance.now();
    var v = velX;
    velX = 0; lastMX = null;
    startX = null; startY = null;
    if (mobileMQ.matches && !reduceMotion && stepXCached && Math.abs(v) > 0.28) {
      /* Momentum: the flick keeps gliding with decaying velocity —
         transform-only frames — then eases into the nearest card. */
      var lastT = performance.now();
      var glide = function(now){
        var dt = Math.min(48, now - lastT); lastT = now;
        dragX += v * dt;
        v *= Math.pow(0.90, dt / 16.7);
        var maxDrag = stepXCached * 1.3;
        if (dragX > maxDrag) dragX = maxDrag;
        if (dragX < -maxDrag) dragX = -maxDrag;
        renderDrag();
        if (Math.abs(v) > 0.04 && Math.abs(dragX) < maxDrag) {
          momentumRaf = requestAnimationFrame(glide);
        } else {
          momentumRaf = null;
          var target = idx - Math.round(dragX / stepXCached);
          var restX = dragX;
          dragX = 0;
          snapTo(target, restX);
        }
      };
      momentumRaf = requestAnimationFrame(glide);
      return;
    }
    cards.forEach(function(card){ card.style.transition = ''; });
    dragX = 0;
    if (dx <= -52) next();
    else if (dx >= 52) prev();
    else render();
  }
  stage.addEventListener('pointerup', endDrag);
  stage.addEventListener('pointercancel', endDrag);

  /* Crossing the phone breakpoint (or rotating a phone) re-lays the cards
     out in the other mode so positions never go stale. */
  if (mobileMQ.addEventListener) mobileMQ.addEventListener('change', function(){ dragX = 0; render(); });
  window.addEventListener('resize', function(){ if (mobileMQ.matches) render(); });
  window.addEventListener('hashchange', function(){ setTimeout(render, 60); });
  window.addEventListener('popstate', function(){ setTimeout(render, 60); });

  /* 3D tilt on the middle (active) card — rAF-throttled so the tilt is
     applied at most once per frame and eased by the inner card's own
     .55s cubic-bezier transition, never jittering on raw mousemove. */
  if (!reduceMotion && window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
    cards.forEach(function(card){
      var inner = card.querySelector('.cf-card-inner');
      var tiltRaf = null, tiltEvt = null;
      card.addEventListener('mousemove', function(e){
        if (!card.classList.contains('is-active') || dragging) return;
        tiltEvt = e;
        if (tiltRaf !== null) return;
        tiltRaf = requestAnimationFrame(function(){
          tiltRaf = null;
          if (!tiltEvt || !card.classList.contains('is-active') || dragging) return;
          var r = card.getBoundingClientRect();
          var px = (tiltEvt.clientX - r.left) / r.width - 0.5;
          var py = (tiltEvt.clientY - r.top) / r.height - 0.5;
          inner.style.transform = 'rotateY(' + (px * 12).toFixed(2) + 'deg) rotateX(' + (-py * 9).toFixed(2) + 'deg) translateZ(6px)';
          tiltEvt = null;
        });
      });
      card.addEventListener('mouseleave', function(){
        tiltEvt = null;
        if (tiltRaf !== null) { cancelAnimationFrame(tiltRaf); tiltRaf = null; }
        inner.style.transform = '';
      });
    });
  }
  render();
})();

;

(function(){
  var gate = document.getElementById('portalGate');
  var app = document.getElementById('portalApp');
  if (!gate || !app) return;
  var STAGES = ['Order confirmed','Design','Development','Your review','Launch & handover'];
  var ORDERS = {
    'OBS-2026-014': {project:'Trading House Website', client:'Mahi International', pkg:'Premium · $450', progress:62, stage:2, eta:'Delivery Fri 12 Dec 2026', next:'We are in Development. Next step: your preview link arrives Wed 10 Dec — nothing is needed from you until then.'},
    'OBS-2026-021': {project:'Restaurant Website', client:'Spice Route Restaurant', pkg:'Standard · $250', progress:38, stage:1, eta:'Delivery Thu 18 Dec 2026', next:'We are in Design. Next step: your first design preview arrives this week — approve it or send changes to the studio.'},
    'OBS-2026-027': {project:'Dental Clinic Website', client:'BrightSmile Dental Clinic', pkg:'Landing Pilot · $80', progress:100, stage:5, eta:'Delivered Mon 1 Dec 2026', next:'Delivered and live. Your support window runs until Mon 8 Dec 2026 — contact the studio any time before then for free fixes.'}
  };
  var projectsBox = document.getElementById('portalProjects');
  Object.keys(ORDERS).forEach(function(id){
    var o = ORDERS[id];
    var div = document.createElement('div');
    div.className = 'portal-proj';
    div.innerHTML = '<h3></h3><p></p><div class="portal-bar"><i></i></div><p style="margin:0;font-size:13.5px;color:var(--muted)"></p>';
    div.querySelector('h3').textContent = o.project + ' — ' + id;
    div.querySelectorAll('p')[0].textContent = o.client + ' · ' + o.pkg + ' · ' + (o.stage >= 5 ? 'Launched' : 'Stage: ' + STAGES[o.stage]) + ' · ' + o.eta;
    div.querySelector('.portal-bar i').style.width = o.progress + '%';
    div.querySelectorAll('p')[1].textContent = 'Overall progress · ' + o.progress + '%';
    var btn = document.createElement('button');
    btn.type = 'button'; btn.className = 'btn btn-ghost btn-sm'; btn.textContent = 'View tracking';
    btn.style.marginTop = '14px';
    btn.addEventListener('click', function(){ track(id); });
    div.appendChild(btn);
    projectsBox.appendChild(div);
  });
  function enterApp(){
    gate.style.display = 'none';
    app.hidden = false;
  }
  function track(raw){
    var id = (raw || '').trim().toUpperCase();
    var err = document.getElementById('portalTrackErr');
    var res = document.getElementById('portalTrackResult');
    var o = ORDERS[id];
    if (!o) {
      res.innerHTML = '';
      err.textContent = id ? ('We could not find order "' + id + '". Check the ID on your invoice — it looks like OBS-2026-014.') : 'Enter an order ID first — or tap a sample order below.';
      err.classList.add('show');
      return;
    }
    err.classList.remove('show');
    document.getElementById('portalTrackInput').value = id;
    var items = STAGES.map(function(s, i){
      var state = o.stage >= 5 || i < o.stage ? 'Done' : (i === o.stage ? 'In progress' : 'Upcoming');
      return '<li><strong>' + s + '</strong> — ' + state + '</li>';
    }).join('');
    res.innerHTML = '<h3></h3><p></p><ol>' + items + '</ol><p><strong>What happens next:</strong> <span></span></p>';
    res.querySelector('h3').textContent = o.project + ' — ' + id;
    res.querySelectorAll('p')[0].textContent = o.client + ' · ' + o.pkg + ' · ' + o.progress + '% complete · ' + o.eta;
    res.querySelector('span').textContent = o.next;
    res.scrollIntoView({behavior:'smooth', block:'nearest'});
  }
  document.getElementById('portalSigninForm').addEventListener('submit', function(e){
    e.preventDefault();
    var email = document.getElementById('portalEmail').value.trim();
    var oid = document.getElementById('portalOrder').value.trim().toUpperCase();
    var err = document.getElementById('portalErr');
    if (!email || !oid) { err.textContent = 'Please enter your email and order ID.'; err.classList.add('show'); return; }
    err.classList.remove('show');
    enterApp();
    if (ORDERS[oid]) track(oid);
    app.scrollIntoView({behavior:'smooth', block:'start'});
  });
  document.getElementById('portalDemoBtn').addEventListener('click', function(){
    enterApp();
    app.scrollIntoView({behavior:'smooth', block:'start'});
  });
  document.getElementById('portalTrackBtn').addEventListener('click', function(){
    enterApp();
    track('OBS-2026-014');
  });
  document.getElementById('portalSignOut').addEventListener('click', function(){
    app.hidden = true;
    gate.style.display = '';
    window.scrollTo(0,0);
  });
  document.getElementById('portalTrackForm').addEventListener('submit', function(e){
    e.preventDefault();
    track(document.getElementById('portalTrackInput').value);
  });
  document.querySelectorAll('[data-portal-track]').forEach(function(b){
    b.addEventListener('click', function(){ track(b.getAttribute('data-portal-track')); });
  });
})();

;

(function(){
  /* Contact-page forms: feedback + "get contacted by us".
     The message always leaves this page through a real channel —
     WhatsApp first, email as the fallback, copy as the last resort.
     The studio's real email address is published on the Contact page,
     so email buttons and the enquiry form address straight to it.
     The studio's WhatsApp number (+880 1581-979780)
     is published too, so WhatsApp links open a chat with the studio
     directly, with the message prefilled. */
  var AGENCY_WA = '8801581979780';
  var AGENCY_EMAIL = 'hello@obsidianhq.studio';
  function waUrl(text){
    if (AGENCY_WA) return 'https://wa.me/' + AGENCY_WA + '?text=' + encodeURIComponent(text);
    return 'https://api.whatsapp.com/send?text=' + encodeURIComponent(text);
  }
  function mailUrl(subject, text){
    return 'mailto:' + AGENCY_EMAIL + '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(text);
  }
  function openExternal(url){
    var a = document.createElement('a');
    a.href = url; a.target = '_blank'; a.rel = 'noopener';
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
  }
  function copyText(text, doneEl){
    function done(){ if (doneEl) doneEl.classList.add('show'); }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done, function(){ fallback(); });
    } else { fallback(); }
    function fallback(){
      var ta = document.createElement('textarea');
      ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy'); done(); } catch(e){}
      document.body.removeChild(ta);
    }
  }

  var waCh = document.getElementById('waChannel');
  if (waCh) waCh.href = waUrl('Hi ObsidianHQ, I want a website for my business.');
  var mailCh = document.getElementById('mailChannel');
  if (mailCh) mailCh.href = mailUrl('Enquiry for ObsidianHQ', 'Hello ObsidianHQ,\n\n');

  function wire(opts){
    var form = document.getElementById(opts.form);
    if (!form) return;
    var last = null;
    form.addEventListener('submit', function(e){
      e.preventDefault();
      var err = document.getElementById(opts.err);
      var built = opts.build();
      if (!built) {
        err.textContent = opts.error;
        err.classList.add('show');
        var f = document.getElementById(opts.focus);
        if (f) f.focus();
        return;
      }
      err.classList.remove('show');
      last = built;
      var okEl=document.getElementById(opts.ok);
      if(okEl){okEl.textContent='Saving your request…';}
      if (window.__obsSave) window.__obsSave(opts.form, built.subject, built.text).then(function(res){
        if(okEl) okEl.textContent=(res&&res.ok)?'Your request is saved to our inbox. WhatsApp should now open with it filled in — just press send there too. We confirm the exact time within 24 hours. If WhatsApp did not open, use one of these instead:':'We could not save it to our inbox just now — please press send on WhatsApp (it should be open, filled in) or use one of these instead, so nothing is lost:';
      });
      var waBtn = document.getElementById(opts.wa);
      if (waBtn) waBtn.href = waUrl(built.text);
      var mailBtn = document.getElementById(opts.mail);
      if (mailBtn) mailBtn.href = mailUrl(built.subject, built.text);
      document.getElementById(opts.ok).classList.add('show');
      document.getElementById(opts.alt).classList.add('show');
      openExternal(waUrl(built.text));
    });
    var copyBtn = document.getElementById(opts.copy);
    if (copyBtn) copyBtn.addEventListener('click', function(){
      if (last) copyText(last.text, document.getElementById(opts.copied));
    });
  }

  wire({
    form:'feedbackForm', err:'fbErr', ok:'fbOk', alt:'fbAlt', wa:'fbWa', mail:'fbMail',
    copy:'fbCopy', copied:'fbCopied', focus:'fbMsg',
    error:'Please write your feedback first — the feedback box is empty, so there is nothing to send yet.',
    build:function(){
      var name = document.getElementById('fbName').value.trim();
      var msg = document.getElementById('fbMsg').value.trim();
      if (!msg) return null;
      return {
        subject:'Feedback for ObsidianHQ',
        text:'FEEDBACK — for ObsidianHQ\n\n' + msg + (name ? '\n\n— ' + name : '')
      };
    }
  });

  var enqForm = document.getElementById('enquiryForm');
  if (enqForm) enqForm.addEventListener('submit', function(e){
    e.preventDefault();
    var name = document.getElementById('enqName').value.trim();
    var biz = document.getElementById('enqBiz').value.trim();
    var msg = document.getElementById('enqMsg').value.trim();
    var err = document.getElementById('enqErr');
    if (!name || !msg) {
      err.textContent = 'Please add your name and a short message — those two are what I reply to.';
      err.classList.add('show');
      (name ? document.getElementById('enqMsg') : document.getElementById('enqName')).focus();
      return;
    }
    err.classList.remove('show');
    var subject = 'Website enquiry' + (biz ? ' — ' + biz : '');
    var text = 'WEBSITE ENQUIRY — for ObsidianHQ\n\nName: ' + name + (biz ? '\nBusiness: ' + biz : '') + '\n\n' + msg;
    if (window.__obsSave) window.__obsSave('enquiryForm', subject, text);
    document.getElementById('enqOk').classList.add('show');
    openExternal(mailUrl(subject, text));
  });


  // Booking request: prefill timezone + earliest date, then reuse wire()
  var tzField = document.getElementById('bookTz');
  if (tzField && !tzField.value) {
    try { tzField.value = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch(e) {}
  }
  var dateField = document.getElementById('bookDate');
  if (dateField) {
    var tomorrow = new Date(Date.now() + 86400000);
    dateField.min = tomorrow.toISOString().slice(0,10);
  }
  wire({
    form:'bookingForm', err:'bookErr', ok:'bookOk', alt:'bookAlt', wa:'bookWa', mail:'bookMail',
    copy:'bookCopy', copied:'bookCopied', focus:'bookName',
    error:'Please add your name, preferred date and time, and an email or WhatsApp number — those are what we need to confirm your call.',
    build:function(){
      var type = document.getElementById('bookType').value;
      var name = document.getElementById('bookName').value.trim();
      var biz = document.getElementById('bookBiz').value.trim();
      var date = document.getElementById('bookDate').value;
      var time = document.getElementById('bookTime').value;
      var tz = document.getElementById('bookTz').value.trim();
      var contact = document.getElementById('bookContact').value.trim();
      var note = document.getElementById('bookNote').value.trim();
      if (!name || !date || !time || !contact) return null;
      var lines = ['BOOKING REQUEST — ObsidianHQ','',
        'Call type: ' + type,
        'Name: ' + name];
      if (biz) lines.push('Business: ' + biz);
      lines.push('Preferred time: ' + date + ' at ' + time + (tz ? ' (' + tz + ')' : ''));
      lines.push('Confirm on: ' + contact);
      if (note) lines.push('Please look at: ' + note);
      lines.push('','Please confirm the exact time. I understand this is a request until you confirm.');
      return { subject:'Booking request — ' + type, text:lines.join('\n') };
    }
  });

  wire({
    form:'callbackForm', err:'cbErr', ok:'cbOk', alt:'cbAlt', wa:'cbWa', mail:'cbMail',
    copy:'cbCopy', copied:'cbCopied', focus:'cbContact',
    error:'Please add your email address or WhatsApp number first — we need at least one way to reach you, and that field is empty.',
    build:function(){
      var detail = document.getElementById('cbContact').value.trim();
      var note = document.getElementById('cbNote').value.trim();
      if (!detail) return null;
      return {
        subject:'Please contact me — ObsidianHQ',
        text:'PLEASE CONTACT ME — from the ObsidianHQ website\n\nContact me on: ' + detail + (note ? '\nWhat I need: ' + note : '') + '\n\nPlease get in touch when you can.'
      };
    }
  });
})();

;

(function(){
  /* Premium hero 3D — the Obsidian logo as a luxury product piece:
     a chunky bevelled hexagonal ring + centre pillar in polished
     black obsidian (metallic, clearcoat, studio softbox reflections),
     with SOLID gold piping modelled as real tube geometry along the
     front and back rims — no 1px wireframe lines — encircled by two
     thin gold orbit rings like the official artwork, standing over a
     glossy black floor with a real cast shadow and a gold plinth
     ring. A travelling warm light sweeps the bevels as it turns on
     its turntable (drag to turn it by hand). Performance-safe:
     lazy start near the viewport, capped pixel ratio (lower on
     phones), pauses off-screen / hidden tab / on request. Static
     photo fallback for reduced-motion, no WebGL, or lib failure. */
  var frame = document.getElementById('heroFrame');
  var canvas = document.getElementById('heroCanvas');
  if (!frame || !canvas) return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  var isSmallScreen = window.matchMedia('(max-width: 760px)').matches;

  var booted = false;
  function boot(){
    if (booted) return;
    booted = true;
    start();
  }
  function waitForLib(){
    var tries = 0;
    var timer = setInterval(function(){
      tries++;
      if (window.THREE) {
        clearInterval(timer);
        if ('IntersectionObserver' in window) {
          var io = new IntersectionObserver(function(entries){
            entries.forEach(function(e){ if (e.isIntersecting) { boot(); io.disconnect(); } });
          }, { rootMargin: '300px' });
          io.observe(frame);
        } else { boot(); }
      } else if (tries > 80) { clearInterval(timer); }
    }, 100);
  }
  if (!window.THREE) {
    var libScript = document.createElement('script');
    libScript.src = 'https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js';
    libScript.async = true;
    document.head.appendChild(libScript);
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', waitForLib);
  } else { waitForLib(); }

  function start(){
    var renderer;
    try {
      renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
    } catch (e) { return; }
    if (!renderer) return;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isSmallScreen ? 1.25 : 1.5)); /* smoothness: soft 3D reads the same, far fewer pixels to shade */
    renderer.outputEncoding = THREE.sRGBEncoding;
    if (THREE.ACESFilmicToneMapping) {
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.15;
    }
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    var scene = new THREE.Scene();
    scene.background = new THREE.Color(0x000000);
    scene.fog = new THREE.Fog(0x000000, 11, 19);

    var camera = new THREE.PerspectiveCamera(42, 1, 0.1, 60);
    camera.position.set(0, 0.3, 9.4);

    /* ---- Studio lighting: warm key with real shadows, gold rims
       behind, one clean white strip for crisp metal streaks, and a
       travelling point light that sweeps highlights over the bevels
       like a product film. ---- */
    scene.add(new THREE.AmbientLight(0x2a1f0e, 0.35));
    var key = new THREE.DirectionalLight(0xffe6b3, 1.1);
    key.position.set(4.5, 6, 5);
    key.castShadow = true;
    key.shadow.mapSize.set(512, 512); /* smoothness: soft shadow, half the shadow-pass cost */
    key.shadow.camera.left = -4.5; key.shadow.camera.right = 4.5;
    key.shadow.camera.top = 4.5; key.shadow.camera.bottom = -4.5;
    key.shadow.camera.near = 1; key.shadow.camera.far = 22;
    key.shadow.bias = -0.0005;
    scene.add(key);
    var rim = new THREE.DirectionalLight(0xdcb26e, 1.5); rim.position.set(-6, 3, -5); scene.add(rim);
    var rimLow = new THREE.DirectionalLight(0xb98d3e, 0.7); rimLow.position.set(5, -3, -4); scene.add(rimLow);
    var strip = new THREE.DirectionalLight(0xffffff, 0.5); strip.position.set(-5, 1, 6); scene.add(strip);
    var heroLight = new THREE.PointLight(0xffd98f, 0.5, 18); heroLight.position.set(0.3, 0.9, 3.4); scene.add(heroLight);
    var innerLight = new THREE.PointLight(0xffbe6e, 0.5, 5); innerLight.position.set(0, 0, 1.5); scene.add(innerLight);

    var group = new THREE.Group();
    scene.add(group);

    /* ---- Studio environment, rendered once into a cube texture at
       256px: a big warm softbox overhead, tall white-gold strip
       lights left and right, warm floor bounce. Polished metal only
       reads as premium when it has long studio streaks to mirror —
       this is what replaces the old dim 128px room. ---- */
    function makeEnvTexture(){
      var faces = [];
      for (var f = 0; f < 6; f++) {
        var c = document.createElement('canvas');
        c.width = c.height = 256;
        var x = c.getContext('2d');
        x.fillStyle = '#030303';
        x.fillRect(0, 0, 256, 256);
        var soft = function(cx, cy, r, col, a){
          var g = x.createRadialGradient(cx, cy, 2, cx, cy, r);
          g.addColorStop(0, col);
          g.addColorStop(1, 'rgba(0,0,0,0)');
          x.globalAlpha = a; x.fillStyle = g;
          x.fillRect(cx - r, cy - r, r * 2, r * 2);
          x.globalAlpha = 1;
        };
        var box = function(bx, by, w, h, col, a){
          var g = x.createLinearGradient(bx, by, bx, by + h);
          g.addColorStop(0, col); g.addColorStop(1, 'rgba(0,0,0,0)');
          x.globalAlpha = a; x.fillStyle = g;
          x.fillRect(bx, by, w, h); x.globalAlpha = 1;
        };
        /* overhead softbox on every face — the main sheen source */
        box(48, 0, 160, 120, 'rgba(255,240,205,0.95)', 0.85);
        soft(128, 42, 120, 'rgba(255,226,160,0.9)', 0.55);
        /* tall strip lights, position varies per face so reflections differ per facet */
        box(18 + (f % 3) * 26, 30, 20, 190, 'rgba(255,250,235,0.95)', 0.8);
        box(214 - (f % 2) * 30, 44, 15, 160, 'rgba(240,196,106,0.9)', 0.65);
        /* low warm bounce */
        box(60, 216, 136, 40, 'rgba(150,108,44,0.5)', 0.4);
        faces.push(c);
      }
      var tex = new THREE.CubeTexture(faces);
      tex.needsUpdate = true;
      return tex;
    }
    var envTex = makeEnvTexture();

    /* ---- Materials: polished obsidian = dark metal + clearcoat ---- */
    var obsidianMat = new THREE.MeshPhysicalMaterial({
      color: 0x0b0b0d, metalness: 0.92, roughness: 0.3,
      clearcoat: 1, clearcoatRoughness: 0.14,
      envMap: envTex, envMapIntensity: 1.25, reflectivity: 0.8
    });
    var gunmetalMat = new THREE.MeshPhysicalMaterial({
      color: 0x17171b, metalness: 1, roughness: 0.24,
      clearcoat: 0.8, clearcoatRoughness: 0.16,
      envMap: envTex, envMapIntensity: 1.45, reflectivity: 0.85
    });
    var goldMat = new THREE.MeshStandardMaterial({
      color: 0xd9a84e, metalness: 1, roughness: 0.25,
      envMap: envTex, envMapIntensity: 1.7
    });
    var goldSoftMat = new THREE.MeshStandardMaterial({
      color: 0xc79a45, metalness: 1, roughness: 0.34,
      envMap: envTex, envMapIntensity: 1.4
    });
    var shardMat = new THREE.MeshPhysicalMaterial({
      color: 0x08080a, metalness: 0.88, roughness: 0.36,
      clearcoat: 1, clearcoatRoughness: 0.2, flatShading: true,
      envMap: envTex, envMapIntensity: 1.05, reflectivity: 0.7
    });
    var shardGoldMat = new THREE.MeshStandardMaterial({
      color: 0xc79a45, metalness: 1, roughness: 0.38, side: THREE.BackSide,
      envMap: envTex, envMapIntensity: 1.2
    });

    /* ---- Solid gold piping: cylinders + joint spheres along a
       polygon, or a swept tube along a curve. Real geometry with
       real reflections — this replaces the old 1px line edges that
       made the model read cheap. ---- */
    function trimPolygon(pts, z, radius, mat){
      var g = new THREE.Group();
      var sphereGeo = new THREE.SphereGeometry(radius * 1.02, 10, 8);
      var up = new THREE.Vector3(0, 1, 0);
      for (var i = 0; i < pts.length; i++) {
        var a = new THREE.Vector3(pts[i].x, pts[i].y, z);
        var b = new THREE.Vector3(pts[(i + 1) % pts.length].x, pts[(i + 1) % pts.length].y, z);
        var dir = new THREE.Vector3().subVectors(b, a);
        var len = dir.length();
        var cyl = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, len, 10), mat);
        cyl.position.copy(a).addScaledVector(dir, 0.5);
        cyl.quaternion.setFromUnitVectors(up, dir.normalize());
        g.add(cyl);
        var s = new THREE.Mesh(sphereGeo, mat);
        s.position.copy(a);
        g.add(s);
      }
      return g;
    }
    function trimCurve(pts2, z, radius, mat){
      var pts = pts2.map(function(p){ return new THREE.Vector3(p.x, p.y, z); });
      var curve = new THREE.CatmullRomCurve3(pts, true, 'catmullrom', 0.08);
      return new THREE.Mesh(new THREE.TubeGeometry(curve, 96, radius, 10, true), mat);
    }

    function hexPoints(radius, rot){
      var pts = [];
      for (var i = 0; i < 6; i++) {
        var a = rot + i * Math.PI / 3;
        pts.push(new THREE.Vector2(Math.cos(a) * radius, Math.sin(a) * radius));
      }
      return pts;
    }
    function capsulePoints(w, h, seg){
      var pts = [];
      var r = w / 2, straight = Math.max(h / 2 - r, 0.01), i, a;
      for (i = 0; i <= seg; i++) { a = Math.PI - (i / seg) * Math.PI; pts.push(new THREE.Vector2(Math.cos(a) * r, straight + Math.sin(a) * r)); }
      for (i = 0; i <= seg; i++) { a = -(i / seg) * Math.PI; pts.push(new THREE.Vector2(Math.cos(a) * r, -straight + Math.sin(a) * r)); }
      return pts;
    }

    /* ---- Background shards: smaller, dimmer, pushed back so the
       logo owns the frame. Each carries a gold BackSide hull — a
       solid metallic rim at its silhouette, not a wireframe. ---- */
    function shardGeo(r, seed){
      var kinds = [THREE.IcosahedronGeometry, THREE.OctahedronGeometry, THREE.TetrahedronGeometry];
      var G = kinds[Math.floor(Math.random() * kinds.length)];
      var geo = new G(r, 0);
      var pos = geo.attributes.position;
      var v = new THREE.Vector3();
      for (var i = 0; i < pos.count; i++) {
        v.fromBufferAttribute(pos, i);
        var s = 1 + 0.15 * Math.sin(v.x * 4.7 + seed) * Math.cos(v.y * 3.9 + seed * 1.7)
                  + 0.08 * Math.sin(v.z * 6.3 + seed * 2.3);
        v.multiplyScalar(s);
        pos.setXYZ(i, v.x, v.y, v.z);
      }
      geo.computeVertexNormals();
      return geo;
    }
    var layout = [
      { x: -2.6, y: 1.25, z: -1.1, r: 0.8,  sy: 1.35 },
      { x: 2.8,  y: 1.35, z: -1.5, r: 0.68, sy: 1.5 },
      { x: -3.3, y: -1.25, z: -0.4, r: 0.58, sy: 1.3 },
      { x: 3.35, y: -1.35, z: -0.8, r: 0.52, sy: 1.45 },
      { x: -1.7, y: -1.9, z: -1.7, r: 0.44, sy: 1.25 },
      { x: 2.0,  y: -2.05, z: -1.4, r: 0.4,  sy: 1.4 },
      { x: -0.9, y: 2.1,  z: -2.1, r: 0.4,  sy: 1.3 },
      { x: 1.4,  y: 2.0,  z: -2.4, r: 0.36, sy: 1.35 }
    ];
    var shards = [];
    layout.forEach(function(L, i){
      var geo = shardGeo(L.r, i * 1.37 + 0.6);
      var m = new THREE.Mesh(geo, shardMat);
      var hull = new THREE.Mesh(geo, shardGoldMat);
      hull.scale.setScalar(1.045);
      m.add(hull);
      m.scale.set(1, L.sy, 0.82);
      m.position.set(L.x, L.y, L.z);
      m.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
      m.userData = {
        baseY: L.y,
        phase: Math.random() * 6.28,
        spin: (Math.random() * 0.05 + 0.018) * (i % 2 ? -1 : 1),
        bob: 0.04 + Math.random() * 0.035
      };
      group.add(m);
      shards.push(m);
    });

    /* ---- The logo, modelled for real ------------------------------
       Faceted hexagonal ring with a tall pillar in its opening —
       same mark as the official logo. Chunky polished bevels
       (5 segments), deep extrusion, solid gold piping on both rims,
       a warm gold glow in the gap behind the pillar, and two thin
       gold orbit rings around it, as in the official artwork. ---- */
    var logoWrap = new THREE.Group();
    logoWrap.position.set(0.1, 0.1, 0.9);
    group.add(logoWrap);
    var logoGroup = new THREE.Group();
    logoGroup.rotation.set(0.05, -0.5, 0.02);
    logoWrap.add(logoGroup);

    var ringShape = new THREE.Shape(hexPoints(1.38, Math.PI / 2));
    ringShape.holes.push(new THREE.Path(capsulePoints(1.02, 1.34, 20)));
    var ringGeo = new THREE.ExtrudeGeometry(ringShape, {
      depth: 0.62, bevelEnabled: true, bevelThickness: 0.16,
      bevelSize: 0.11, bevelSegments: 5, steps: 1, curveSegments: 24
    });
    ringGeo.translate(0, 0, -0.31);
    var ring = new THREE.Mesh(ringGeo, obsidianMat);
    ring.castShadow = true;
    logoGroup.add(ring);
    /* gold piping: outer hexagon + inner capsule, front and back */
    var hexTrim = hexPoints(1.345, Math.PI / 2);
    var innerTrim = capsulePoints(0.985, 1.305, 20);
    logoGroup.add(trimPolygon(hexTrim, 0.4, 0.03, goldMat));
    logoGroup.add(trimPolygon(hexTrim, -0.4, 0.03, goldSoftMat));
    logoGroup.add(trimCurve(innerTrim, 0.4, 0.024, goldMat));
    logoGroup.add(trimCurve(innerTrim, -0.4, 0.024, goldSoftMat));

    /* warm glow seated in the opening, behind the pillar */
    var glowShapeGeo = new THREE.ShapeGeometry(new THREE.Shape(capsulePoints(1.0, 1.32, 20)));
    var glowPlane = new THREE.Mesh(glowShapeGeo, new THREE.MeshBasicMaterial({
      color: 0xffb84d, transparent: true, opacity: 0.15,
      blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide
    }));
    glowPlane.position.z = -0.3;
    logoGroup.add(glowPlane);

    var pillarShape = new THREE.Shape(capsulePoints(0.46, 1.22, 20));
    var pillarGeo = new THREE.ExtrudeGeometry(pillarShape, {
      depth: 0.74, bevelEnabled: true, bevelThickness: 0.11,
      bevelSize: 0.07, bevelSegments: 4, steps: 1, curveSegments: 24
    });
    pillarGeo.translate(0, 0, -0.37);
    var pillar = new THREE.Mesh(pillarGeo, gunmetalMat);
    pillar.castShadow = true;
    logoGroup.add(pillar);
    var pillarTrim = capsulePoints(0.435, 1.195, 20);
    logoGroup.add(trimCurve(pillarTrim, 0.44, 0.026, goldMat));
    logoGroup.add(trimCurve(pillarTrim, -0.44, 0.026, goldSoftMat));
    logoGroup.scale.set(1.1, 1, 1);

    /* gold orbit rings, tilted like the official artwork */
    var orbitGroup = new THREE.Group();
    orbitGroup.rotation.set(1.22, 0, 0.35);
    logoWrap.add(orbitGroup);
    var orbit1 = new THREE.Mesh(new THREE.TorusGeometry(2.02, 0.018, 12, 140), goldMat);
    var orbit2 = new THREE.Mesh(new THREE.TorusGeometry(2.24, 0.009, 10, 140), goldSoftMat);
    orbitGroup.add(orbit1); orbitGroup.add(orbit2);

    /* ---- Glossy floor, real cast shadow, gold plinth ring ---- */
    var floor = new THREE.Mesh(
      new THREE.CircleGeometry(3.8, 48),
      new THREE.MeshStandardMaterial({
        color: 0x070708, metalness: 0.9, roughness: 0.3,
        envMap: envTex, envMapIntensity: 0.7
      })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -2.05;
    floor.receiveShadow = true;
    scene.add(floor);
    var plinth = new THREE.Mesh(new THREE.TorusGeometry(2.35, 0.022, 10, 120), goldSoftMat);
    plinth.rotation.x = Math.PI / 2;
    plinth.position.y = -2.03;
    scene.add(plinth);

    /* Drag the logo to turn it by hand — the turntable spin continues
       underneath; vertical touch drags still scroll the page. */
    var heroShard = logoGroup;
    var dragging = false, lastX = 0, lastY = 0;
    frame.addEventListener('pointerdown', function(e){
      if (e.target.closest && e.target.closest('.hero-pause')) return;
      dragging = true; lastX = e.clientX; lastY = e.clientY;
    });
    window.addEventListener('pointermove', function(e){
      if (!dragging || !heroShard) return;
      heroShard.rotation.y += (e.clientX - lastX) * 0.012;
      heroShard.rotation.x += (e.clientY - lastY) * 0.005;
      heroShard.rotation.x = Math.max(-0.6, Math.min(0.6, heroShard.rotation.x));
      lastX = e.clientX; lastY = e.clientY;
    });
    window.addEventListener('pointerup', function(){ dragging = false; });
    window.addEventListener('pointercancel', function(){ dragging = false; });

    /* Soft round sprite: dust, backdrop glow, twinkles */
    function dotTexture(){
      var c = document.createElement('canvas');
      c.width = c.height = 64;
      var ctx = c.getContext('2d');
      var g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
      g.addColorStop(0, 'rgba(255,240,200,1)');
      g.addColorStop(0.4, 'rgba(230,200,131,0.55)');
      g.addColorStop(1, 'rgba(230,200,131,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 64, 64);
      return new THREE.CanvasTexture(c);
    }
    var sprite = dotTexture();

    var glowSprite = new THREE.Sprite(new THREE.SpriteMaterial({
      map: sprite, color: 0x6b4a10, transparent: true, opacity: 0.1,
      blending: THREE.AdditiveBlending, depthWrite: false
    }));
    glowSprite.scale.set(12.5, 8.5, 1);
    glowSprite.position.set(0.2, 0.3, -3.4);
    scene.add(glowSprite);

    /* tiny gold twinkles drifting near the mark */
    var twinkles = [];
    for (var ti = 0; ti < (isSmallScreen ? 8 : 14); ti++) {
      var tm = new THREE.SpriteMaterial({
        map: sprite, color: 0xffe2a0, transparent: true, opacity: 0,
        blending: THREE.AdditiveBlending, depthWrite: false
      });
      var ts = new THREE.Sprite(tm);
      var ta = Math.random() * Math.PI * 2, tr = 1.7 + Math.random() * 0.9;
      ts.position.set(Math.cos(ta) * tr, (Math.random() - 0.5) * 2.6, 0.6 + Math.random() * 0.8);
      ts.scale.setScalar(0.14 + Math.random() * 0.12);
      ts.userData.phase = Math.random() * 6.28;
      scene.add(ts);
      twinkles.push(ts);
    }

    var dustCount = isSmallScreen ? 120 : 260;
    var dPos = new Float32Array(dustCount * 3);
    var dSeed = [];
    for (var i = 0; i < dustCount; i++) {
      dPos[i * 3] = (Math.random() - 0.5) * 11;
      dPos[i * 3 + 1] = (Math.random() - 0.5) * 6.4;
      dPos[i * 3 + 2] = -2 + Math.random() * 4;
      dSeed.push(Math.random() * 6.28);
    }
    var dustGeo = new THREE.BufferGeometry();
    dustGeo.setAttribute('position', new THREE.BufferAttribute(dPos, 3));
    var dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({
      size: 0.075, map: sprite, transparent: true, opacity: 0.45, color: 0xe6c883,
      blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true
    }));
    scene.add(dust);

    function resize(){
      var w = frame.clientWidth, h = frame.clientHeight;
      if (!w || !h) return;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    }
    resize();
    if ('ResizeObserver' in window) new ResizeObserver(resize).observe(frame);
    window.addEventListener('resize', resize);

    /* Mouse parallax — the whole cluster leans gently toward the cursor */
    var tx = 0, ty = 0, cx = 0, cy = 0;
    var hero = frame.closest('.hero') || frame;
    hero.addEventListener('mousemove', function(e){
      var r = hero.getBoundingClientRect();
      tx = ((e.clientX - r.left) / r.width - 0.5) * 2;
      ty = ((e.clientY - r.top) / r.height - 0.5) * 2;
    });
    hero.addEventListener('mouseleave', function(){ tx = 0; ty = 0; });

    var running = true, inView = true, scrolling = false, raf = null, last = performance.now(), shown = false;
    var born = performance.now();
    function loop(now){
      raf = requestAnimationFrame(loop);
      var dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      var t = now / 1000;
      /* opening dolly: camera glides in, logo rises a touch — a
         product reveal, not a pop-in */
      var el = Math.min((now - born) / 2200, 1);
      var ease = 1 - Math.pow(1 - el, 3);
      camera.position.z = 9.4 - 1.1 * ease;
      cx += (tx - cx) * 0.026;
      cy += (ty - cy) * 0.026;
      group.rotation.y = cx * 0.24 + Math.sin(t * 0.09) * 0.04;
      group.rotation.x = cy * 0.12;
      shards.forEach(function(m){
        m.rotation.y += m.userData.spin * dt;
        m.rotation.x += m.userData.spin * 0.55 * dt;
        m.position.y = m.userData.baseY + Math.sin(t * 0.3 + m.userData.phase) * m.userData.bob;
      });
      /* the logo: slow weighty turntable + a gentle display sway */
      logoGroup.rotation.y += 0.3 * dt;
      logoWrap.rotation.z = Math.sin(t * 0.4) * 0.02;
      logoWrap.rotation.x = Math.sin(t * 0.3) * 0.03;
      logoWrap.position.y = 0.1 + Math.sin(t * 0.5) * 0.045 + (1 - ease) * -0.22;
      orbit1.rotation.z += 0.05 * dt;
      orbit2.rotation.z -= 0.035 * dt;
      /* travelling highlight + breathing inner glow */
      heroLight.position.x = Math.sin(t * 0.35) * 2.3;
      heroLight.position.y = 0.9 + Math.sin(t * 0.23) * 0.5;
      heroLight.intensity = 0.5 + Math.sin(t * 0.45) * 0.1;
      innerLight.intensity = 0.5 + Math.sin(t * 0.8) * 0.14;
      glowPlane.material.opacity = 0.13 + Math.sin(t * 0.8) * 0.045;
      twinkles.forEach(function(ts){
        ts.material.opacity = Math.max(0, Math.sin(t * 0.9 + ts.userData.phase)) * 0.55;
      });
      var p = dust.geometry.attributes.position;
      for (var i = 0; i < dustCount; i++) {
        var y = p.getY(i) + dt * 0.035;
        if (y > 3.3) y = -3.3;
        p.setY(i, y);
        p.setX(i, p.getX(i) + Math.sin(t * 0.5 + dSeed[i]) * 0.0009);
      }
      p.needsUpdate = true;
      renderer.render(scene, camera);
      if (!shown) { shown = true; frame.classList.add('webgl-on'); }
    }
    function sync(){
      if (running && inView && !scrolling && !document.hidden) {
        if (raf === null) { last = performance.now(); raf = requestAnimationFrame(loop); }
      } else if (raf !== null) {
        cancelAnimationFrame(raf);
        raf = null;
      }
    }
    var pauseBtn = document.getElementById('heroPause');
    if (pauseBtn) pauseBtn.addEventListener('click', function(){
      running = !running;
      pauseBtn.setAttribute('aria-pressed', running ? 'false' : 'true');
      pauseBtn.setAttribute('aria-label', running ? 'Pause the 3D logo animation' : 'Play the 3D logo animation');
      pauseBtn.querySelector('span').textContent = running ? 'Pause' : 'Play';
      pauseBtn.querySelector('.ic-pause').style.display = running ? '' : 'none';
      pauseBtn.querySelector('.ic-play').style.display = running ? 'none' : '';
      sync();
    });
    document.addEventListener('visibilitychange', sync);
    /* Smoothness: while the page is scrolling, hand the GPU to the
       scroll itself; the slow turntable resumes right after. */
    var scrollTimer = null;
    window.addEventListener('scroll', function(){
      if (!scrolling) { scrolling = true; sync(); }
      clearTimeout(scrollTimer);
      scrollTimer = setTimeout(function(){ scrolling = false; sync(); }, 140);
    }, { passive: true });
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function(entries){
        entries.forEach(function(e){ inView = e.isIntersecting; });
        sync();
      }, { threshold: 0.04 }).observe(frame);
    }
    sync();
  }
})();

/* Smoothness: pause looping CSS animations while off-screen so they
   never compete with scrolling. */
(function(){
  if (!('IntersectionObserver' in window)) return;
  var els = document.querySelectorAll('.marquee-track,.hero-chip,.brand-mark,.mascot-bob,.mascot .eyes,.mascot .spark');
  if (!els.length) return;
  var io = new IntersectionObserver(function(entries){
    entries.forEach(function(e){
      e.target.style.animationPlayState = e.isIntersecting ? '' : 'paused';
    });
  }, { rootMargin: '80px' });
  els.forEach(function(el){ io.observe(el); });
})();
