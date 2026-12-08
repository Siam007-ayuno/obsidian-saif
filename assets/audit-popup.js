/* ObsidianHQ free-audit popup: on entry (homepage), once per 7 days.
   Submit -> window.__obsSave (api relay + browser-direct Web3Forms
   fallback) -> hello@obsidianhq.studio. Honest success/failure only. */
(function(){
  var KEY='obsAuditPopupV1', WEEK=7*24*60*60*1000;
  try{ var last=+localStorage.getItem(KEY)||0; if(Date.now()-last<WEEK) return; }catch(e){}
  if(location.pathname!=='/'&&location.pathname!=='/index.html') return;
  var css='#obsAuditPop{position:fixed;inset:0;z-index:9999;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(5,4,2,.72);backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);opacity:0;transition:opacity .35s}'
  +'#obsAuditPop.show{opacity:1}'
  +'#obsAuditPop .card{position:relative;width:min(440px,100%);max-height:90dvh;overflow:auto;background:linear-gradient(160deg,#171208,#0b0906 60%);border:1px solid rgba(212,175,55,.45);border-radius:20px;padding:28px 24px 22px;color:#f5efe2;box-shadow:0 30px 80px rgba(0,0,0,.7);transform:translateY(14px);transition:transform .35s;font-family:inherit}'
  +'#obsAuditPop.show .card{transform:none}'
  +'#obsAuditPop .x{position:absolute;top:10px;right:12px;width:36px;height:36px;border-radius:50%;border:1px solid rgba(212,175,55,.4);background:rgba(255,255,255,.06);color:#f5efe2;font-size:18px;cursor:pointer}'
  +'#obsAuditPop .tag{display:inline-block;font-size:11px;letter-spacing:.22em;color:#0b0906;background:linear-gradient(90deg,#e8c96a,#c9a227);padding:5px 12px;border-radius:999px;font-weight:700}'
  +'#obsAuditPop h2{margin:14px 0 8px;font-size:27px;line-height:1.15;font-weight:700}'
  +'#obsAuditPop h2 em{color:#e8c96a;font-style:italic}'
  +'#obsAuditPop p{margin:0 0 16px;font-size:15px;line-height:1.5;color:#d8cfba}'
  +'#obsAuditPop label{display:block;font-size:13px;margin:0 0 6px;color:#e8c96a}'
  +'#obsAuditPop input{width:100%;box-sizing:border-box;font-size:16px;padding:13px 14px;margin:0 0 14px;border-radius:12px;border:1px solid rgba(212,175,55,.35);background:rgba(255,255,255,.06);color:#fff;outline:none}'
  +'#obsAuditPop input:focus{border-color:#e8c96a}'
  +'#obsAuditPop .cta{width:100%;font-size:16px;font-weight:700;padding:15px;border:0;border-radius:12px;cursor:pointer;color:#171208;background:linear-gradient(90deg,#e8c96a,#c9a227)}'
  +'#obsAuditPop .cta:disabled{opacity:.6}'
  +'#obsAuditPop .note{margin:12px 0 0;font-size:12.5px;text-align:center;color:#b7ab8e}'
  +'#obsAuditPop .msg{margin:12px 0 0;font-size:14px;line-height:1.5;display:none}'
  +'#obsAuditPop .msg a{color:#e8c96a}';
  var st=document.createElement('style'); st.textContent=css; document.head.appendChild(st);
  var wrap=document.createElement('div');
  wrap.id='obsAuditPop'; wrap.setAttribute('role','dialog'); wrap.setAttribute('aria-modal','true'); wrap.setAttribute('aria-label','Free website audit');
  wrap.innerHTML='<div class="card"><button class="x" aria-label="Close">&times;</button>'
    +'<span class="tag">FREE WEBSITE AUDIT</span>'
    +'<h2>Is your website <em>losing you bookings?</em></h2>'
    +'<p>We check your booking path, Google presence, speed and trust signals — free, with clear fixes. Reply within 24 hours.</p>'
    +'<form novalidate><label for="obsPopSite">Your website or Facebook page</label>'
    +'<input id="obsPopSite" type="text" placeholder="yourbusiness.com or facebook.com/..." autocomplete="url">'
    +'<label for="obsPopContact">WhatsApp or email (where we send the audit)</label>'
    +'<input id="obsPopContact" type="text" placeholder="+880... or you@email.com" autocomplete="email">'
    +'<button class="cta" type="submit">Get my free audit &rarr;</button>'
    +'<p class="msg" role="status"></p>'
    +'<p class="note">No spam. No obligation. One free audit, honestly done.</p></form></div>';
  function remember(){ try{localStorage.setItem(KEY,String(Date.now()));}catch(e){} }
  function close(){ remember(); wrap.classList.remove('show'); setTimeout(function(){wrap.remove();},360); document.removeEventListener('keydown',esc); }
  function esc(e){ if(e.key==='Escape') close(); }
  wrap.querySelector('.x').addEventListener('click',close);
  wrap.addEventListener('click',function(e){ if(e.target===wrap) close(); });
  document.addEventListener('keydown',esc);
  wrap.querySelector('form').addEventListener('submit',function(e){
    e.preventDefault();
    var site=document.getElementById('obsPopSite').value.trim();
    var contact=document.getElementById('obsPopContact').value.trim();
    var msg=wrap.querySelector('.msg'), btn=wrap.querySelector('.cta');
    msg.style.display='block';
    if(site.length<4||contact.length<5){ msg.textContent='Please add your website/Facebook page and a WhatsApp number or email.'; return; }
    btn.disabled=true; btn.textContent='Sending…'; msg.textContent='';
    var text='Free audit request (website popup)\nWebsite / Facebook page: '+site+'\nReply to (WhatsApp/email): '+contact+'\nPage: '+location.href;
    var wa='https://wa.me/8801581979780?text='+encodeURIComponent('Hi ObsidianHQ, I want my free website audit. My page: '+site);
    function done(ok){
      if(ok){ remember(); msg.innerHTML='✅ Received — your free audit request is in our inbox. We reply within 24 hours.';
        btn.textContent='Sent ✓'; setTimeout(close,2600); }
      else{ btn.disabled=false; btn.textContent='Get my free audit →';
        msg.innerHTML='⚠️ Could not send just now. Please tap here to send it on WhatsApp instead: <a href="'+wa+'" target="_blank" rel="noopener">Send on WhatsApp</a>'; }
    }
    if(window.__obsSave){ window.__obsSave('enquiryForm','Free audit request — ObsidianHQ popup',text).then(function(r){done(!!(r&&r.ok));}).catch(function(){done(false);}); }
    else done(false);
  });
  setTimeout(function(){ document.body.appendChild(wrap); requestAnimationFrame(function(){wrap.classList.add('show');}); },2000);
})();
