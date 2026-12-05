import {json,mutationAllowed,readJson,validateSuggestion,digest} from '../_shared/requests.js';
export async function onRequest({request,env}) {
  if(request.method!=='POST')return json({error:'method'},405);
  if(!mutationAllowed(request))return json({error:'origin_or_type'},403);
  if(!env.REQUESTS_DB||!env.SUGGESTION_RATE_SALT||env.SUGGESTION_RATE_SALT.length<32)return json({error:'not_configured'},503);
  let data,row;
  try{data=await readJson(request)}catch(error){return json({error:error?.message==='size'?'request_too_large':'invalid_json'},400)}
  if(!data||typeof data!=='object'||Array.isArray(data))return json({error:'invalid_request'},400);
  // The legacy 'company' field could be filled by normal browser/password-manager autofill.
  // Ignore it for cached clients. The new hidden, non-semantic trap remains enforced.
  if(data._fr_guard!==undefined&&(typeof data._fr_guard!=='string'||data._fr_guard!==''))return json({error:'form_rejected'},400);
  try{row=validateSuggestion(data)}catch(error){
    const fields=['type','name','website','country','genre','stream','comment'];
    return json({error:'invalid_fields',...(fields.includes(error?.message)?{field:error.message}:{})},400);
  }
  try{
    const ip=request.headers.get('CF-Connecting-IP');if(!ip)return json({error:'unavailable'},503);
    const hour=Math.floor(Date.now()/3600000),key=await digest(env.SUGGESTION_RATE_SALT+'|'+ip+'|'+hour);
    // Atomic upsert prevents concurrent requests bypassing the per-hour cap.
    const rate=await env.REQUESTS_DB.prepare('INSERT INTO suggestion_rates (key,hits,expires) VALUES (?,1,?) ON CONFLICT(key) DO UPDATE SET hits=hits+1 WHERE hits<5 RETURNING hits').bind(key,Date.now()+7200000).first();
    if(!rate)return json({error:'rate_limited'},429);
    const fingerprint=await digest([row.type,row.name.toLowerCase(),row.website.toLowerCase(),Math.floor(Date.now()/86400000)].join('|'));
    const id='FR-'+crypto.randomUUID(),created=new Date().toISOString();
    await env.REQUESTS_DB.prepare('INSERT OR IGNORE INTO station_requests (id,type,name,country,website,genre,stream,comment,status,note,created,updated,fingerprint,version) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,1)').bind(id,row.type,row.name,row.country,row.website,row.genre,row.stream,row.comment,'new','',created,created,fingerprint).run();
    const saved=await env.REQUESTS_DB.prepare('SELECT id FROM station_requests WHERE fingerprint=?').bind(fingerprint).first();if(!saved)throw Error('not saved');
    try { await env.REQUESTS_DB.prepare('DELETE FROM suggestion_rates WHERE expires < ?').bind(Date.now()).run(); } catch { /* a saved request remains acknowledged if maintenance fails */ }
    return json({ok:true,id:saved.id},201);
  }catch{return json({error:'storage_unavailable'},503)}
}
