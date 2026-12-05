import {json,mutationAllowed,readJson,adminHeaders} from '../../_shared/requests.js';
import {configured,authorized,passwordMatches,fingerprint,cookie,SESSION_MS,revoke,sessionKey} from '../../_shared/owner-auth.js';
function reply(data,status=200,setCookie){const response=json(data,status);for(const [k,v] of Object.entries(adminHeaders))response.headers.set(k,v);if(setCookie)response.headers.set('Set-Cookie',setCookie);return response;}
export async function onRequest({request,env}){
 if(!['GET','POST','DELETE'].includes(request.method))return reply({error:'method'},405);
 if(new URL(request.url).protocol!=='https:')return reply({error:'https_required'},403);
 if(!configured(env))return reply({error:'not_configured'},503);
 if(request.method==='GET')return await authorized(request,env)?reply({ok:true}):reply({error:'access_denied'},403);
 if(!mutationAllowed(request))return reply({error:'origin_or_type'},403);
 try{
  if(request.method==='DELETE'){await revoke(request,env);return reply({ok:true},200,cookie('',0));}
  const ip=request.headers.get('CF-Connecting-IP');if(!ip)return reply({error:'unavailable'},503);
  // Count every attempt (including correct passwords), before checking the password.
  // Global cap also bounds distributed guessing; it can temporarily block the owner.
  const now=Date.now(),window=Math.floor(now/900000),expires=(window+2)*900000;
  for(const [scope,limit] of [['global',100],['ip:'+ip,10]]){
   const rateKey=await fingerprint(env,`login-v1|${scope}|${window}`);
   const rate=await env.REQUESTS_DB.prepare('INSERT INTO owner_auth_rates (key,hits,expires) VALUES (?,1,?) ON CONFLICT(key) DO UPDATE SET hits=hits+1 WHERE hits<? RETURNING hits').bind(rateKey,expires,limit).first();
   if(!rate){const r=reply({error:'rate_limited'},429);r.headers.set('Retry-After',String(Math.max(1,Math.ceil(((window+1)*900000-now)/1000))));return r;}
  }
  let data;try{data=await readJson(request);}catch{return reply({error:'invalid'},400);}
  if(!data||typeof data.password!=='string'||data.password.length<1||data.password.length>256)return reply({error:'invalid'},400);
  if(!await passwordMatches(env.OWNER_PASSWORD,data.password))return reply({error:'invalid_credentials'},401);
  const token=btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32)))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
  // Replace the current browser session; do not leave its old token valid.
  await revoke(request,env);
  await env.REQUESTS_DB.prepare('INSERT INTO owner_sessions (key,expires) VALUES (?,?)').bind(await sessionKey(request,env,token),now+SESSION_MS).run();
  try{await env.REQUESTS_DB.prepare('DELETE FROM owner_sessions WHERE expires < ?').bind(now).run();await env.REQUESTS_DB.prepare('DELETE FROM owner_auth_rates WHERE expires < ?').bind(now).run();}catch{/* login remains valid if housekeeping fails */}
  return reply({ok:true},200,cookie(token));
 }catch{return reply({error:'storage_unavailable'},503);}
}
