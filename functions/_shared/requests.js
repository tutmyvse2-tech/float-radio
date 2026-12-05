export const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','X-Robots-Tag':'noindex, nofollow' } });
export function mutationAllowed(request) { return request.headers.get('Origin') === new URL(request.url).origin && request.headers.get('Content-Type')?.split(';')[0].trim() === 'application/json'; }
export async function readJson(request) {
  const reader=request.body?.getReader();if(!reader)throw Error('body');let size=0;const chunks=[];
  try { while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>16384){await reader.cancel();throw Error('size')}chunks.push(value);} } finally {reader.releaseLock()}
  const data=new Uint8Array(size);let at=0;for(const chunk of chunks){data.set(chunk,at);at+=chunk.length}return JSON.parse(new TextDecoder().decode(data));
}
export function validateSuggestion(data) {
  if(!data || !['station','genre'].includes(data.type))throw Error('type');
  const limits={name:200,country:100,website:1000,genre:100,stream:1000,comment:1000};const row={type:data.type};
  for(const [key,max] of Object.entries(limits)){if(data[key]!==undefined&&typeof data[key]!=='string')throw Error(key);row[key]=(data[key]||'').trim();if(row[key].length>max||/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(row[key]))throw Error(key)}
  if(row.name.length<2 || (row.type==='station'&&!row.website))throw Error('required');
  for(const key of ['website','stream'])if(row[key]){const u=new URL(row[key]);if(!['http:','https:'].includes(u.protocol)||u.username||u.password||(key==='stream'&&u.protocol!=='https:'))throw Error(key)}
  return row;
}
export async function digest(text) { return [...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text)))].map(b=>b.toString(16).padStart(2,'0')).join(''); }
const certCache=new Map();
function decode(segment){return Uint8Array.from(atob(segment.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0))}
export async function authorized(request, env) {
  const domain=env.CF_ACCESS_TEAM_DOMAIN,audience=env.CF_ACCESS_AUD;
  if(!domain||!audience||!/^[a-z0-9-]+\.cloudflareaccess\.com$/.test(domain))return false;
  try {
    const token=request.headers.get('Cf-Access-Jwt-Assertion');if(!token||token.length>16384)return false;
    const parts=token.split('.');if(parts.length!==3)return false;const header=JSON.parse(new TextDecoder().decode(decode(parts[0]))),claims=JSON.parse(new TextDecoder().decode(decode(parts[1]))),now=Date.now()/1000;
    if(header.alg!=='RS256'||typeof header.kid!=='string'||claims.iss!=='https://'+domain||typeof claims.exp!=='number'||claims.exp<=now||typeof claims.iat!=='number'||claims.iat>now+60||(claims.nbf!==undefined&&(typeof claims.nbf!=='number'||claims.nbf>now+30))||!(Array.isArray(claims.aud)?claims.aud:[claims.aud]).includes(audience))return false;
    let cached=certCache.get(domain);
    if(!cached||cached.until<Date.now()||!cached.keys.some(k=>k.kid===header.kid)){
      const res=await fetch('https://'+domain+'/cdn-cgi/access/certs',{signal:AbortSignal.timeout(5000)});if(!res.ok)return false;const data=await res.json();if(!Array.isArray(data.keys))return false;cached={keys:data.keys,until:Date.now()+300000};certCache.set(domain,cached);
    }
    const jwk=cached.keys.find(k=>k.kid===header.kid&&k.kty==='RSA');if(!jwk)return false;
    const key=await crypto.subtle.importKey('jwk',jwk,{name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'},false,['verify']);
    return await crypto.subtle.verify('RSASSA-PKCS1-v1_5',key,decode(parts[2]),new TextEncoder().encode(parts[0]+'.'+parts[1]));
  }catch{return false}
}
export const adminHeaders={'Cache-Control':'no-store, private','X-Robots-Tag':'noindex, nofollow','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Content-Security-Policy':"default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; connect-src 'self'; img-src 'self' data:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'"};
