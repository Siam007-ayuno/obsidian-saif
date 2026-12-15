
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
      if (a.getAttribute('data-pkg')) cur.pkg = ({'Business Website (Launch)':'New business website','Online Store (Sell)':'Online store','Custom Web App (Build)':'Custom web app / software','Elite — Immersive 3D Website ($2,399)':'Elite — Immersive 3D Website ($2,399)','SEO Growth ($79)':'SEO & speed improvement','Shopify Store ($200)':'Online store'})[a.getAttribute('data-pkg')] || cur.pkg;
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
        'Elite — Immersive 3D Website ($2,399)': 'Elite — Immersive 3D Website ($2,399)',
        'SEO Growth ($79)': 'SEO & speed improvement'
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

  // Flagship package buttons also pre-select the budget chip (Elite — $2,399)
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
})();

;

(function(){
  var TITLES = {
    home: 'ObsidianHQ — Web Design Agency for Business Websites',
    work: 'Website Design Portfolio — Our Work | ObsidianHQ',
    services: 'Website Design Services & Process | ObsidianHQ',
    packages: 'Website Design Prices & Packages | ObsidianHQ',
    care: 'Website Care Plans & Contracts | ObsidianHQ',
    order: 'Order Website Design Services | ObsidianHQ',
    reviews: 'Reviews & Case Studies | ObsidianHQ',
    studio: 'About ObsidianHQ — Web Design Agency',
    contact: 'Contact ObsidianHQ — Web Design Agency',
    portal: 'Client Portal Demo — Track Your Website Project | ObsidianHQ',
    blog: 'Blog & Insights — Business Website Guides | ObsidianHQ',
    'blog-cost': 'How Much Does a Business Website Cost in 2026? | ObsidianHQ',
    'blog-instagram': 'Café or Salon Website vs Instagram: What Works Better',
    'blog-facebook': 'Website vs Facebook Page: Which Brings Customers?',
    'blog-direct-bookings': 'Direct Bookings for Guesthouses & Hotels | ObsidianHQ',
    'blog-google-profile': 'Google Business Profile Checklist for Local Business',
    'case-obsidian': 'Case Study: ObsidianHQ Website Rebuild for Speed',
    book: 'Book a Free Discovery Call | ObsidianHQ'
  };
  var DESCRIPTIONS = {
    home: 'Web design agency for businesses — custom websites, online stores and web apps that turn visitors into enquiries. Prices from $64.',
    work: 'Real ObsidianHQ website projects — business websites, online stores and SEO work, live online, plus concept demos you can open and click through.',
    services: 'Website design services: custom business websites, online stores, web apps and SEO — with a fixed four-step process from first call to live site.',
    packages: 'Transparent website design prices: Landing Pilot $64, Standard $200, Shopify Store $200, Premium $360, Directory Engine $1,199–$3,999, Elite $2,399.',
    care: 'Website care plans — hosting, updates, backups, security and small edits in one monthly line from $79/mo, plus studio retainers for ongoing work.',
    order: 'Order direct from ObsidianHQ: pick your package, send a short brief, pay the deposit through Payoneer against an invoice. Balance only on launch.',
    reviews: 'Reviews and proof from ObsidianHQ — website design case studies with results you can check, and verified client reviews on Fiverr.',
    studio: 'Meet ObsidianHQ, a founder-led web design agency — founder Saif Siam, the specialist builders behind every segment, our process and the 2-minute brief.',
    contact: 'Contact ObsidianHQ for website design — WhatsApp is fastest, or email hello@obsidianhq.studio for a reply within 24 hours and a quote in 24–48 hours.',
    portal: 'Client portal demo from ObsidianHQ — see how clients track website project progress, milestones and deliverables. Demo preview with sample data.',
    blog: 'Honest guides for business owners: website costs, direct bookings, Google Business Profile, Instagram vs website, and website vs Facebook page.',
    'blog-cost': 'How much does a business website cost in 2026? Prices — $64 Pilot, $200 Standard, $360 Premium, $2,399 Elite — plus five factors that move any quote.',
    'blog-instagram': 'You have Instagram — so why does your café or salon still need a website? Google search, a current menu and prices, one-tap booking, and real trust.',
    'blog-facebook': 'Book a free 15–30 minute discovery call with ObsidianHQ. Send your preferred time and time zone; we confirm personally within 24 hours.',
    'blog-direct-bookings': 'A direct-booking checklist for guesthouses and hotels: prices, availability, one-tap WhatsApp booking, reviews, languages and Google.',
    'blog-google-profile': 'A Google Business Profile checklist: categories, hours, services, photos, honest reviews, consistent details — and how to measure calls and clicks.',
    'case-obsidian': 'Case study: ObsidianHQ rebuilt its own website from 2.97 MB pages with duplicate meta to pre-rendered pages at 8.7–13.4 KB compressed.',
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
    'blog-cost': { '@context': 'https://schema.org', '@type': 'Article', 'headline': 'How much does a business website cost in 2026?', 'description': 'How much does a business website cost in 2026? Prices — $64 Pilot, $200 Standard, $360 Premium, $2,399 Elite — plus five factors that move any quote.', 'url': 'https://obsidianhq.studio/blog/website-cost-2026', 'mainEntityOfPage': 'https://obsidianhq.studio/blog/website-cost-2026', 'datePublished': '2026-12-06', 'dateModified': '2026-12-06', 'author': AUTHOR, 'publisher': PUBLISHER, 'image': 'https://obsidianhq.studio/assets/img-b8acf09691.webp', 'inLanguage': 'en' },
    'blog-instagram': { '@context': 'https://schema.org', '@type': 'Article', 'headline': 'Café or Salon Website vs Instagram: What Works Better', 'description': 'You have Instagram — so why does your café or salon still need a website? Google search, a current menu and prices, one-tap booking, and real trust.', 'url': 'https://obsidianhq.studio/blog/cafe-salon-website-vs-instagram', 'mainEntityOfPage': 'https://obsidianhq.studio/blog/cafe-salon-website-vs-instagram', 'datePublished': '2026-12-06', 'dateModified': '2026-12-06', 'author': AUTHOR, 'publisher': PUBLISHER, 'image': 'https://obsidianhq.studio/assets/img-b8acf09691.webp', 'inLanguage': 'en' },
    'blog-facebook': { '@context': 'https://schema.org', '@type': 'Article', 'headline': 'Website vs Facebook Page: Which Brings Customers?', 'description': 'Website vs Facebook page: an honest comparison of what brings customers — ownership, Google search, trust, selling, community and cost.', 'url': 'https://obsidianhq.studio/blog/website-vs-facebook-page', 'mainEntityOfPage': 'https://obsidianhq.studio/blog/website-vs-facebook-page', 'datePublished': '2026-12-06', 'dateModified': '2026-12-06', 'author': AUTHOR, 'publisher': PUBLISHER, 'image': 'https://obsidianhq.studio/assets/img-b8acf09691.webp', 'inLanguage': 'en' },
    'blog-direct-bookings': { '@context': 'https://schema.org', '@type': 'Article', 'headline': 'Direct Bookings for Guesthouses & Hotels', 'description': 'A direct-booking checklist for guesthouses and hotels: prices, availability, one-tap WhatsApp booking, reviews, languages and Google.', 'url': 'https://obsidianhq.studio/blog/direct-bookings-guesthouse-hotel', 'mainEntityOfPage': 'https://obsidianhq.studio/blog/direct-bookings-guesthouse-hotel', 'datePublished': '2026-12-08', 'dateModified': '2026-12-08', 'author': AUTHOR, 'publisher': PUBLISHER, 'image': 'https://obsidianhq.studio/assets/img-b8acf09691.webp', 'inLanguage': 'en' },
    'blog-google-profile': { '@context': 'https://schema.org', '@type': 'Article', 'headline': 'Google Business Profile Checklist for Local Business', 'description': 'A Google Business Profile checklist: categories, hours, services, photos, honest reviews, consistent details — and how to measure calls and clicks.', 'url': 'https://obsidianhq.studio/blog/google-business-profile-checklist', 'mainEntityOfPage': 'https://obsidianhq.studio/blog/google-business-profile-checklist', 'datePublished': '2026-12-08', 'dateModified': '2026-12-08', 'author': AUTHOR, 'publisher': PUBLISHER, 'image': 'https://obsidianhq.studio/assets/img-b8acf09691.webp', 'inLanguage': 'en' },
    'case-obsidian': { '@context': 'https://schema.org', '@type': 'Article', 'headline': 'Case Study: ObsidianHQ Website Rebuild for Speed', 'description': 'Case study: ObsidianHQ rebuilt its own website from 2.97 MB pages with duplicate meta to pre-rendered pages at 8.7–13.4 KB compressed.', 'url': 'https://obsidianhq.studio/case-studies/obsidianhq-website', 'mainEntityOfPage': 'https://obsidianhq.studio/case-studies/obsidianhq-website', 'datePublished': '2026-12-08', 'dateModified': '2026-12-08', 'author': AUTHOR, 'publisher': PUBLISHER, 'image': 'https://obsidianhq.studio/assets/img-b8acf09691.webp', 'inLanguage': 'en' }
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
    'OBS-2026-014': {project:'Trading House Website', client:'Mahi International', pkg:'Premium · $360', progress:62, stage:2, eta:'Delivery Fri 12 Dec 2026', next:'We are in Development. Next step: your preview link arrives Wed 10 Dec — nothing is needed from you until then.'},
    'OBS-2026-021': {project:'Restaurant Website', client:'Spice Route Restaurant', pkg:'Standard · $200', progress:38, stage:1, eta:'Delivery Thu 18 Dec 2026', next:'We are in Design. Next step: your first design preview arrives this week — approve it or send changes to the studio.'},
    'OBS-2026-027': {project:'Dental Clinic Website', client:'BrightSmile Dental Clinic', pkg:'Landing Pilot · $64', progress:100, stage:5, eta:'Delivered Mon 1 Dec 2026', next:'Delivered and live. Your support window runs until Mon 8 Dec 2026 — contact the studio any time before then for free fixes.'}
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
