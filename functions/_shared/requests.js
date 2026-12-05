import {normalizeSuggestionWebsite} from './suggestion-url.js';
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
  try{row.website=normalizeSuggestionWebsite(row.website)}catch{throw Error('website')}
  if(row.name.length<2)throw Error('name');
  if(row.type==='station'&&!row.website)throw Error('website');
  for(const key of ['website','stream'])if(row[key]){try{const u=new URL(row[key]);if(!['http:','https:'].includes(u.protocol)||u.username||u.password||(key==='stream'&&u.protocol!=='https:'))throw Error(key)}catch{throw Error(key)}}
  return row;
}
export async function digest(text) { return [...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text)))].map(b=>b.toString(16).padStart(2,'0')).join(''); }
export { authorized } from './owner-auth.js';
export const adminHeaders={'Cache-Control':'no-store, private','X-Robots-Tag':'noindex, nofollow','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Content-Security-Policy':"default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; connect-src 'self'; img-src 'self' data:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'"};
