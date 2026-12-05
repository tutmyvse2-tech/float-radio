// Opaque 256-bit sessions; only keyed fingerprints are stored in D1.
const encoder=new TextEncoder();
export const COOKIE='__Host-fr-owner';
export const SESSION_MS=8*60*60*1000;
export function configured(env){return !!env.REQUESTS_DB&&typeof env.OWNER_PASSWORD==='string'&&env.OWNER_PASSWORD.length>=20&&env.OWNER_PASSWORD.length<=256&&typeof env.OWNER_SESSION_SECRET==='string'&&env.OWNER_SESSION_SECRET.length>=32;}
async function key(secret){return crypto.subtle.importKey('raw',encoder.encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign','verify']);}
export async function fingerprint(env,text){const signature=await crypto.subtle.sign('HMAC',await key(env.OWNER_SESSION_SECRET),encoder.encode(text));return [...new Uint8Array(signature)].map(b=>b.toString(16).padStart(2,'0')).join('');}
export async function passwordMatches(actual,supplied){
 const message=encoder.encode('Float Radio owner password verification v1');
 const signature=await crypto.subtle.sign('HMAC',await key(supplied||'\0'),message);
 return crypto.subtle.verify('HMAC',await key(actual),signature,message);
}
export function tokenFrom(request){const entries=(request.headers.get('Cookie')||'').split(';').map(v=>v.trim()).filter(v=>v.startsWith(COOKIE+'='));if(entries.length!==1)return null;const token=entries[0].slice(COOKIE.length+1);return /^[A-Za-z0-9_-]{43}$/.test(token)?token:null;}
export async function sessionKey(request,env,token){return fingerprint(env,JSON.stringify(['session-v1',new URL(request.url).origin,env.OWNER_PASSWORD,token]));}
export async function authorized(request,env){
 if(!configured(env)||new URL(request.url).protocol!=='https:')return false;
 const token=tokenFrom(request);if(!token)return false;
 try {const row=await env.REQUESTS_DB.prepare('SELECT expires FROM owner_sessions WHERE key=?').bind(await sessionKey(request,env,token)).first();return !!row&&row.expires>Date.now();}catch{return false;}
}
export function cookie(token,age=SESSION_MS/1000){return `${COOKIE}=${token}; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age=${age}`;}
export async function revoke(request,env){const token=tokenFrom(request);if(token)await env.REQUESTS_DB.prepare('DELETE FROM owner_sessions WHERE key=?').bind(await sessionKey(request,env,token)).run();}
