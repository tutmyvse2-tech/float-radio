import {json,authorized,mutationAllowed,readJson} from '../../_shared/requests.js';
import {MODEL,MAX_OUTPUT_TOKENS,executionEnabled,validateInput,inputFingerprint,reserve,budget,generate} from '../../_shared/editorial.js';
export async function onRequest({request,env}){
 if(!await authorized(request,env))return json({error:'access_denied'},403);
 if(!['GET','POST'].includes(request.method))return json({error:'method'},405);
 if(request.method==='POST'&&!mutationAllowed(request))return json({error:'origin_or_type'},403);
 const db=env.REQUESTS_DB;
 try{
  if(request.method==='GET'){
   const rows=await db.prepare('SELECT j.*,a.started,a.finished,a.model,a.usage,a.outcome FROM editorial_jobs j LEFT JOIN editorial_attempts a ON a.job_id=j.id ORDER BY j.created DESC,j.id DESC LIMIT 100').all();
   const stopped=!!await db.prepare("SELECT job_id FROM editorial_attempts WHERE outcome='provider_rate_limit' LIMIT 1").first();
   return json({enabled:executionEnabled(env)&&!stopped,configured:executionEnabled(env),stoppedAfter429:stopped,model:MODEL,maxOutputTokens:MAX_OUTPUT_TOKENS,thinking:'provider_default',budget:await budget(db,Date.now()),items:rows.results.map(r=>({...r,input:JSON.parse(r.input),result:r.result?JSON.parse(r.result):null,usage:r.usage?JSON.parse(r.usage):null}))});
  }
  let data;try{data=await readJson(request)}catch{return json({error:'invalid'},400)}
  if(!data||!['create','run','approve'].includes(data.action))return json({error:'invalid'},400);
  if(data.action==='create'){
   let input;try{input=validateInput(data.input)}catch{return json({error:'invalid_input'},400)}
   const fingerprint=await inputFingerprint(input),id='ED-'+crypto.randomUUID(),now=Date.now();
   const row=await db.prepare("INSERT INTO editorial_jobs(id,fingerprint,kind,input,created,updated) VALUES(?,?,?,?,?,?) ON CONFLICT(fingerprint) DO NOTHING RETURNING id").bind(id,fingerprint,input.kind,JSON.stringify(input),now,now).first();
   const existing=row||await db.prepare('SELECT id FROM editorial_jobs WHERE fingerprint=?').bind(fingerprint).first();
   return json({ok:true,id:existing.id,deduplicated:!row},row?201:200);
  }
  if(typeof data.id!=='string'||!/^ED-[a-f0-9-]{36}$/.test(data.id))return json({error:'invalid'},400);
  if(data.action==='approve'){
   const saved=await db.prepare("UPDATE editorial_jobs SET status='approved',updated=? WHERE id=? AND status='draft' RETURNING id").bind(Date.now(),data.id).first();
   return saved?json({ok:true,id:saved.id,published:false}):json({error:'not_draft'},409);
  }
  if(data.confirm!==true)return json({error:'confirmation_required'},400);
  if(!executionEnabled(env))return json({error:'editorial_disabled'},503);
  // Validate stored input before spending a slot. Even a corrupted row cannot expand provider input.
  const row=await db.prepare('SELECT input,status FROM editorial_jobs WHERE id=?').bind(data.id).first();
  if(!row||row.status!=='queued')return json({error:'not_queued'},409);
  let input;try{input=validateInput(JSON.parse(row.input))}catch{return json({error:'invalid_stored_input'},409)}
  const reservation=await reserve(db,data.id,Date.now());
  if(!reservation)return json({error:'budget_gap_busy_or_stopped'},409);
  let result=null,usage=null,error=null;
  try{({result,usage}=await generate(env,input))}catch(e){usage=e.usage||null;error=['provider_rate_limit','provider_incomplete','provider_format'].includes(e.message)?e.message:'provider_error_or_timeout'}
  const now=Date.now(),status=error?'error':result.status;
  // Failure to persist leaves a running reservation: fail closed, never retry automatically.
  await db.batch([
   db.prepare('UPDATE editorial_jobs SET status=?,result=?,error=?,updated=? WHERE id=? AND status=\'running\'').bind(status,result?JSON.stringify(result):null,error,now,data.id),
   db.prepare("UPDATE editorial_attempts SET finished=?,outcome=?,usage=? WHERE job_id=? AND outcome='running'").bind(now,error||status,usage?JSON.stringify(usage):null,data.id)
  ]);
  return json({ok:!error,id:data.id,status,error,usage},error?502:200);
 }catch{return json({error:'editorial_storage_unavailable'},503)}
}
