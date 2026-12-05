import assert from 'node:assert/strict';
import fs from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { build, transform } from 'esbuild';
import { createRequire } from 'node:module';
import { onRequest as submit } from '../functions/api/suggestions.js';
import { onRequest as admin } from '../functions/api/admin/requests.js';
import { onRequest as guard } from '../functions/admin/_middleware.js';
import { onRequest as auth } from '../functions/api/admin/auth.js';
import { authorized, validateSuggestion } from '../functions/_shared/requests.js';
const db = new DatabaseSync(':memory:'); db.exec(fs.readFileSync('sql/001-station-requests.sql','utf8'));
const REQUESTS_DB={prepare(sql){let args=[];return {bind(...values){args=values;return this},async first(){return db.prepare(sql).get(...args)||null},async all(){return {results:db.prepare(sql).all(...args)}},async run(){return db.prepare(sql).run(...args)}}}};
db.exec(fs.readFileSync('sql/002-owner-auth.sql','utf8'));
const env={REQUESTS_DB,OWNER_PASSWORD:'test-owner-password-not-real-12345',OWNER_SESSION_SECRET:'test-session-secret-not-real-'.repeat(3),SUGGESTION_RATE_SALT:'test-salt-only-'.repeat(4)};
const origin='https://float-radio.test';
const body={type:'station',name:'Radio Roland FM 96.1',country:'Germany',website:'www.example.com/station',stream:'',comment:'Test only'};
function post(data=body,ip='203.0.113.1',headers={}){return new Request(origin+'/api/suggestions',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json','CF-Connecting-IP':ip,...headers},body:JSON.stringify(data)})}
assert.equal((await submit({request:post(),env:{}})).status,503);
assert.equal((await submit({request:post(body,'203.0.113.1',{Origin:'https://other.test'}),env})).status,403);
assert.equal((await submit({request:post({...body,stream:'http://example.com/stream'}),env})).status,400);
assert.equal((await submit({request:post({...body,website:'javascript:alert(1)'}),env})).status,400);
assert.equal((await submit({request:post({...body,name:'x'.repeat(18000)}),env})).status,400);
// A browser-filled legacy Company field must not reject a valid suggestion.
for(const trap of ['filled',false,0,{},[]]){
 const r=await submit({request:post({...body,_fr_guard:trap}),env});assert.equal(r.status,400);assert.deepEqual(await r.json(),{error:'form_rejected'});
}
for(const [field,value] of [['name','x'],['website',''],['website','https://u:p@example.com'],['stream','not a URL'],['country',12],['genre','x'.repeat(101)],['comment','bad\u0001text'],['type','other']]){
 const r=await submit({request:post({...body,[field]:value}),env});assert.equal(r.status,400);assert.deepEqual(await r.json(),{error:'invalid_fields',field});
}
for(const data of [null,[],12,'text']){const r=await submit({request:post(data),env});assert.equal(r.status,400);assert.deepEqual(await r.json(),{error:'invalid_request'})}
for(const [raw,code] of [['{','invalid_json'],['x'.repeat(17000),'request_too_large']]){const r=await submit({request:new Request(origin+'/api/suggestions',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:raw}),env});assert.equal(r.status,400);assert.deepEqual(await r.json(),{error:code})}
assert.equal(db.prepare('SELECT COUNT(*) AS n FROM station_requests').get().n,0);
assert.equal(db.prepare('SELECT COUNT(*) AS n FROM suggestion_rates').get().n,0);
const first=await submit({request:post(),env});assert.equal(first.status,201);const saved=await first.json();assert(saved.ok&&/^FR-/.test(saved.id));
const legacy=await submit({request:post({...body,company:'Browser autofill',_fr_guard:''}),env});assert.equal(legacy.status,201);assert.equal((await legacy.json()).id,saved.id);
assert(!JSON.stringify(db.prepare('SELECT * FROM station_requests').all()).includes('Browser autofill'));
assert.equal(db.prepare('SELECT website FROM station_requests WHERE id=?').get(saved.id).website,'https://www.example.com/station');
const twice=await(await submit({request:post({...body,website:'https://www.example.com/station'}),env})).json();assert.equal(twice.id,saved.id);assert.equal(db.prepare('SELECT COUNT(*) AS n FROM station_requests').get().n,1);
for(let i=0;i<6;i++)assert.equal((await submit({request:post({...body,name:'Rate '+i},'203.0.113.2'),env})).status,i<5?201:429);
assert.equal((await submit({request:post({type:'genre',name:'Dream pop',website:''},'203.0.113.3'),env})).status,201);
assert.throws(()=>validateSuggestion({...body,website:'https://user:secret@example.com/'}));
const broken={...env,REQUESTS_DB:{prepare(){throw Error('DB unavailable')}}};assert.equal((await submit({request:post(),env:broken})).status,503);
assert.equal((await admin({request:new Request(origin+'/api/admin/requests'),env})).status,403);
assert.equal((await guard({request:new Request(origin+'/admin/requests/'),env,next(){throw Error('must not serve assets')}})).status,303);
const oldFetch=globalThis.fetch;
const loginRequest=(password=env.OWNER_PASSWORD,ip='192.0.2.1',extra={})=>new Request(origin+'/api/admin/auth',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json','CF-Connecting-IP':ip,...extra},body:JSON.stringify({password})});
assert.equal((await auth({request:loginRequest('wrong'),env})).status,401);
const login=await auth({request:loginRequest(),env});assert.equal(login.status,200);
const setCookie=login.headers.get('Set-Cookie');assert(setCookie.includes('Secure; HttpOnly; SameSite=Strict'));assert(setCookie.includes('Max-Age=28800'));assert(!setCookie.includes('Domain='));
const headers={Cookie:setCookie.split(';')[0]};
for(const path of ['/admin','/admin/','/admin/requests','/admin/requests/','/admin/requests/index.html']){const r=await guard({request:new Request(origin+path),env,next(){throw Error('private HTML must not be served')}});assert.equal(r.status,303);assert.equal(r.headers.get('Location'),'/admin/login/');assert(r.headers.get('Cache-Control').includes('no-store'));}
assert.equal((await admin({request:new Request(origin+'/api/admin/requests',{headers:{'Cf-Access-Jwt-Assertion':'forged'}}),env})).status,403);
assert.equal((await auth({request:new Request(origin+'/api/admin/auth',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json','CF-Connecting-IP':'192.0.2.100'},body:JSON.stringify({password:'x'.repeat(17000)})}),env})).status,400);

assert(await authorized(new Request(origin,{headers}),env));
assert.equal(await authorized(new Request('https://other.test',{headers}),env),false);
assert.equal(await authorized(new Request(origin,{headers}),{...env,OWNER_PASSWORD:env.OWNER_PASSWORD+'new'}),false);
assert.equal(await authorized(new Request(origin,{headers}),{...env,OWNER_SESSION_SECRET:'rotated'.repeat(10)}),false);
assert.equal(await authorized(new Request(origin,{headers:{Cookie:headers.Cookie+'x'}}),env),false);
assert.equal(await authorized(new Request(origin,{headers:{'Cf-Access-Jwt-Assertion':'forged'}}),env),false);
let allowed=await admin({request:new Request(origin+'/api/admin/requests',{headers}),env});assert.equal(allowed.status,200);const listing=await allowed.json();assert.equal(listing.items.length,7);assert.equal(listing.nextCursor,null);assert(!('fingerprint' in listing.items[0]));
const protectedPage=await guard({request:new Request(origin+'/admin/requests/',{headers}),env,next:async()=>new Response('<html>private</html>')});assert.equal(protectedPage.status,200);assert.equal(await protectedPage.clone().text(),'<html>private</html>');assert(protectedPage.headers.get('Cache-Control').includes('no-store'));assert(protectedPage.headers.get('Content-Security-Policy').includes("frame-ancestors 'none'"));
function patch(changes={},extraHeaders={}){return new Request(origin+'/api/admin/requests',{method:'PATCH',headers:{...headers,Origin:origin,'Content-Type':'application/json',...extraHeaders},body:JSON.stringify({id:saved.id,status:'reviewed',note:'Owner-only <note> =not-a-formula',version:1,...changes})})}
assert.equal((await admin({request:patch({}, {Origin:'https://evil.test'}),env})).status,403);
assert.equal((await admin({request:patch(),env})).status,200);assert.equal((await admin({request:patch(),env})).status,409);
assert.equal((await admin({request:patch({status:'published',version:2}),env})).status,400);
assert.equal(db.prepare('SELECT status FROM station_requests WHERE id=?').get(saved.id).status,'reviewed');
// Pagination must not silently truncate an export at the first 200 records.
const template=db.prepare('SELECT * FROM station_requests LIMIT 1').get();const insert=db.prepare('INSERT INTO station_requests (id,type,name,created,updated,fingerprint) VALUES (?,?,?,?,?,?)');for(let i=0;i<205;i++)insert.run('page-'+i,'station','Page '+i,template.created,template.updated,'page-'+i);
let cursor=null,total=0;do{const response=await admin({request:new Request(origin+'/api/admin/requests'+(cursor?'?cursor='+cursor:''),{headers}),env});const page=await response.json();total+=page.items.length;cursor=page.nextCursor}while(cursor!==null);assert.equal(total,212);
// Logout is a server-side revocation, not only cookie clearing.
assert.equal((await auth({request:new Request(origin+'/api/admin/auth',{method:'DELETE',headers:{...headers,Origin:origin,'Content-Type':'application/json'},body:'{}'}),env})).status,200);
assert.equal(await authorized(new Request(origin,{headers}),env),false);
assert.equal((await auth({request:loginRequest(env.OWNER_PASSWORD,'192.0.2.2',{Origin:'https://evil.test'}),env})).status,403);
for(let i=0;i<11;i++)assert.equal((await auth({request:loginRequest('wrong','192.0.2.3'),env})).status,i<10?401:429);
assert.equal((await auth({request:loginRequest(env.OWNER_PASSWORD,'192.0.2.3'),env})).status,429);
assert.equal((await auth({request:loginRequest(),env:broken})).status,503);
assert.equal((await auth({request:loginRequest(),env:{...env,OWNER_PASSWORD:''}})).status,503);
const fresh=await auth({request:loginRequest(env.OWNER_PASSWORD,'192.0.2.4'),env});assert.equal(fresh.status,200);
const freshHeaders={Cookie:fresh.headers.get('Set-Cookie').split(';')[0]};
db.exec('UPDATE owner_sessions SET expires=1');assert.equal(await authorized(new Request(origin,{headers:freshHeaders}),env),false);
assert.equal((await guard({request:new Request(origin+'/admin/login/'),env,next:async()=>new Response('login')})).status,200);
// Global cap makes distributed attempts finite; correct password does not bypass limits.
for(let i=0;i<105;i++)await auth({request:loginRequest('wrong','198.51.100.'+i),env});
assert.equal((await auth({request:loginRequest(env.OWNER_PASSWORD,'198.51.100.254'),env})).status,429);
assert(!JSON.stringify(db.prepare('SELECT * FROM owner_auth_rates').all()).includes('192.0.2.'));
assert(!JSON.stringify(db.prepare('SELECT * FROM owner_sessions').all()).includes(freshHeaders.Cookie.split('=')[1]));
globalThis.fetch=oldFetch;db.close();
const require=createRequire(import.meta.url);const {code}=await transform(fs.readFileSync('src/utils/stationSearch.ts','utf8'),{loader:'ts',format:'cjs'});const mod={exports:{}};new Function('module','exports',code)(mod,mod.exports);const {withoutFrequency,normalizedStationName,stationSearchVariants}=mod.exports;
for(const name of ['Radio Roland FM 96.1','Radio Roland 96,1 FM','Radio Roland 96.1','Radio Roland92FM'])assert.equal(withoutFrequency(name).replace(/\s/g,''),'RadioRoland');
assert.equal(normalizedStationName('Radio - ROLAND 96,1'),'radioroland961');assert.equal(withoutFrequency('181.FM'),'181.FM');assert(stationSearchVariants('Radio Roland FM 96.1').includes('Radio Roland'));
const service=await build({entryPoints:['src/services/radioApi.ts'],bundle:true,write:false,platform:'node',format:'cjs',packages:'external'});const api={exports:{}};new Function('require','module','exports',service.outputFiles[0].text)(require,api,api.exports);
const names=[];globalThis.fetch=async url=>{const q=new URL(url).searchParams.get('name');names.push(q);return Response.json(q==='Radio Roland'?[{stationuuid:'test',name:'Radio Roland',url:'https://example.com/stream',tags:'pop'}]:[])};
const found=await api.exports.searchStations({name:'Radio Roland FM 96.1'});assert.equal(found.length,1);assert.equal(found[0].searchMatch,'similar');assert(names.includes('Radio Roland'));globalThis.fetch=oldFetch;
const html=fs.readFileSync('public/admin/requests/index.html','utf8');assert(!/const seed=|restoreDemo|privacy-consent\.js|mc\.yandex/.test(html));assert(html.includes("fetch('/api/admin/requests'"));assert(fs.readFileSync('functions/admin/_middleware.js','utf8').includes('authorized'));
console.log('PASS real SQLite schema/atomic rate/duplicate/DB failure; password login + opaque sessions, host binding, secret rotation, expiry/tamper/logout denial, IP/global attempt limits; HTML/API guards, CSRF, version conflict, 212-row pagination; tolerant search and admin without demo/analytics.');

// Form validation must follow the site language, never browser-native validationMessage.
const validation=await build({entryPoints:['src/utils/suggestionValidation.ts'],bundle:true,write:false,platform:'node',format:'cjs',packages:'external'});const validationModule={exports:{}};new Function('module','exports',validation.outputFiles[0].text)(validationModule,validationModule.exports);const {suggestionIssue,normalizeSuggestionWebsite}=validationModule.exports;
for(const website of ['www.example.com','example.com','www.ruzecer.com','пример.рф/радио','example.com:8443/station','https://example.com','http://example.com']){assert.equal(suggestionIssue('station',{name:'Radio',website}),null);assert.equal(validateSuggestion({type:'station',name:'Radio',website}).website,normalizeSuggestionWebsite(website));}
assert.equal(normalizeSuggestionWebsite(' www.ruzecer.com '),'https://www.ruzecer.com');
assert.equal(normalizeSuggestionWebsite('example.com/station?x=1#player'),'https://example.com/station?x=1#player');
for(const website of ['not a site','javascript:alert(1)','ftp://example.com','https:example.com','https:/example.com','https://user:password@example.com','user@example.com','//example.com'])assert.throws(()=>validateSuggestion({type:'station',name:'Radio',website}));
assert.equal(suggestionIssue('station',{name:'Radio',website:''}).code,'websiteRequired');
assert.equal(suggestionIssue('station',{name:'  ',website:'https://example.com'}).code,'name');
for(const website of ['javascript:alert(1)','ftp://example.com','https:example.com','https:/example.com','https://user:password@example.com'])assert.equal(suggestionIssue('station',{name:'Radio',website}).code,'websiteUrl');
for(const stream of ['not a URL','http://example.com/stream','https://user:password@example.com/stream'])assert.equal(suggestionIssue('station',{name:'Radio',website:'https://example.com',stream}).code,'streamUrl');
assert.equal(suggestionIssue('station',{name:'Radio',website:'http://example.com',stream:''}),null);
assert.equal(suggestionIssue('genre',{name:'Dream pop',website:'',stream:''}),null);
assert.equal(suggestionIssue('station',{name:'Radio',website:'https://example.com',comment:'x'.repeat(1001)}).code,'tooLong');
const suggestionSource=fs.readFileSync('src/components/CatalogSuggestion.tsx','utf8');assert(suggestionSource.includes('<form noValidate'));assert(suggestionSource.includes('suggestionIssue(kind, data)'));assert(suggestionSource.includes('aria-invalid='));assert(!/reportValidity|validationMessage/.test(suggestionSource));
const loginHtml=fs.readFileSync('public/admin/login/index.html','utf8');assert(loginHtml.includes('<html lang="en">'));assert(loginHtml.includes('<form novalidate'));assert(!/[А-Яа-яЁё]/.test(loginHtml));assert(loginHtml.includes('Enter your owner password.'));assert(loginHtml.includes('Incorrect password.'));assert(loginHtml.includes('Too many sign-in attempts.'));
console.log('PASS shared bare-domain/www/IDN normalization in client and API + duplicate same ID for explicit HTTPS; site-language suggestion validation + protocol/credentials/length rules; English owner login incl. empty/error states; no native validation popups.');
const redesignedAdmin=fs.readFileSync('public/admin/requests/index.html','utf8');
assert(redesignedAdmin.includes('href="/logo-44.png"'));
assert(redesignedAdmin.includes('src="/logo-44@3x.png"'));
assert(redesignedAdmin.includes('id="empty-title"')&&redesignedAdmin.includes('id="refresh-list"'));
assert(redesignedAdmin.includes("loadState='error'")&&redesignedAdmin.includes('Ничего не найдено')&&redesignedAdmin.includes('Список не загружен'));
assert(!/toggleDemo|Пример: Coastline|Макет:|Без подключения к вашей базе/.test(redesignedAdmin));
const headerSource=fs.readFileSync('src/components/Header.tsx','utf8');assert(headerSource.includes('src="/logo-44.png"'));assert(headerSource.includes('/logo-44@3x.png 3x'));
for(const name of ['logo-44.png','logo-44@2x.png','logo-44@3x.png'])assert(fs.statSync('public/'+name).size>100);
console.log('PASS approved admin branding/favicon/empty-error-filter states; genuine backend/export retained, no preview records or handlers; real FR mobile header assets present.');

// Responses must not expose arbitrary server text/HTML or mix the form language.
const responseModule={exports:{}};const responseCode=await transform(fs.readFileSync('src/utils/suggestionResponseError.ts','utf8'),{loader:'ts',format:'cjs'});
new Function('module','exports',responseCode.code)(responseModule,responseModule.exports);
const {suggestionResponseError}=responseModule.exports;
for(const en of [false,true]){
 for(const field of ['name','website','stream','country','genre','comment']){const result=suggestionResponseError(400,{error:'invalid_fields',field},en);assert.equal(result.field,field);assert(result.message.includes('invalid_fields'));assert.equal(/[А-Яа-яЁё]/.test(result.message),!en)}
 for(const [status,error] of [[400,'form_rejected'],[400,'request_too_large'],[400,'invalid_json'],[400,'invalid_fields'],[403,'origin_or_type'],[429,'rate_limited'],[503,'not_configured'],[503,'storage_unavailable'],[502,'<script>evil</script>']]){
  const result=suggestionResponseError(status,{error,field:'__proto__'},en);assert.equal(result.field,undefined);assert(!result.message.includes('<script>'));assert.equal(/[А-Яа-яЁё]/.test(result.message),!en);
 }
 for(const value of [null,[],42,'unexpected'])assert(suggestionResponseError(500,value,en).message);
}
assert(!suggestionSource.includes('name="company"'));assert(!suggestionSource.includes("'comment','company'"));assert(suggestionSource.includes('<div hidden aria-hidden="true">'));
console.log('PASS autofill compatibility, guarded form, structured field errors and RU/EN safe response messages');
