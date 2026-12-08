// ObsidianHQ form relay -> hello@obsidianhq.studio (Zoho).
// Reliable path: Resend (RESEND_API_KEY env) or Web3Forms (WEB3FORMS_KEY env).
// Fallback: FormSubmit (was returning 521 / not delivering, Dec 8 2026).
const KINDS = new Set(['brief','bookingForm','enquiryForm','feedbackForm','callbackForm']);
const hits = new Map();
function rateLimited(ip){const now=Date.now();const a=(hits.get(ip)||[]).filter(t=>now-t<3600000);a.push(now);hits.set(ip,a);return a.length>6;}
async function postJson(url,headers,body){const c=new AbortController();const t=setTimeout(()=>c.abort(),12000);try{const r=await fetch(url,{signal:c.signal,method:'POST',headers,body:JSON.stringify(body)});const d=await r.json().catch(()=>({}));return{status:r.status,data:d};}finally{clearTimeout(t);}}
module.exports=async(req,res)=>{
  res.setHeader('Cache-Control','no-store');
  if(req.method!=='POST')return res.status(405).json({ok:false});
  let host='';try{host=new URL(req.headers.origin||req.headers.referer||'').hostname;}catch(e){}
  if(host!=='obsidianhq.studio'&&host!=='www.obsidianhq.studio')return res.status(403).json({ok:false});
  let body=req.body;if(typeof body==='string'){try{body=JSON.parse(body);}catch(e){body=null;}}
  if(!body||typeof body!=='object')return res.status(400).json({ok:false});
  const kind=String(body.kind||''),subject=String(body.subject||'Website submission — ObsidianHQ').slice(0,140).replace(/[\r\n]+/g,' '),text=String(body.text||'').slice(0,6000);
  if(!KINDS.has(kind)||text.trim().length<10)return res.status(400).json({ok:false});
  if(body.honey)return res.status(200).json({ok:true});
  if((text.match(/https?:\/\//gi)||[]).length>5)return res.status(400).json({ok:false});
  const ip=String(req.headers['x-forwarded-for']||'').split(',')[0].trim()||'unknown';
  if(rateLimited(ip))return res.status(429).json({ok:false});
  const errors=[];
  try{
    if(process.env.RESEND_API_KEY){
      const r=await postJson('https://api.resend.com/emails',{'Content-Type':'application/json','Authorization':'Bearer '+process.env.RESEND_API_KEY},
        {from:'ObsidianHQ Website <website@obsidianhq.studio>',to:['hello@obsidianhq.studio'],subject,text:'Form: '+kind+'\n\n'+text});
      if(r.status<300&&r.data&&r.data.id)return res.status(200).json({ok:true,via:'resend'});
      errors.push('resend:'+r.status);
    }
    if((process.env.WEB3FORMS_KEY||'').trim()){
      const r=await postJson('https://api.web3forms.com/submit',{'Content-Type':'application/json','Accept':'application/json','Origin':'https://obsidianhq.studio','Referer':'https://obsidianhq.studio/book','User-Agent':'Mozilla/5.0 ObsidianHQ'},
        {access_key:(process.env.WEB3FORMS_KEY||'').trim(),subject,from_name:'ObsidianHQ Website',form:kind,message:text});
      if(r.data&&r.data.success)return res.status(200).json({ok:true,via:'web3forms'});
      errors.push('web3forms:'+r.status+':'+String(r.data&&r.data.message||'').slice(0,100));
    }
    for(let i=0;i<2;i++){
      const r=await postJson('https://formsubmit.co/ajax/hello@obsidianhq.studio',{'Content-Type':'application/json','Accept':'application/json','Referer':'https://obsidianhq.studio/'},
        {_subject:subject,_template:'table',_captcha:'false',form:kind,message:text});
      if(r.data&&(r.data.success===true||r.data.success==='true'))return res.status(200).json({ok:true,via:'formsubmit'});
      errors.push('formsubmit:'+r.status+':'+String(r.data&&r.data.message||'').slice(0,80));
    }
    return res.status(202).json({ok:false,errors});
  }catch(e){return res.status(502).json({ok:false,errors});}
};
