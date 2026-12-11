const {sql,envStatus,send}=require('./_lib');
// Public health: no counts, no PII, no version leak.
module.exports=async(req,res)=>{
  const env=envStatus(); let db='not_configured',ms=null;
  if(env.database_url){try{const r=await sql('SELECT 1 AS ok');db='ok';ms=r.ms;}catch{db='error';}}
  return send(res,db==='error'?503:200,{ok:db!=='error',db,db_ms:ms,time:new Date().toISOString()});
};
