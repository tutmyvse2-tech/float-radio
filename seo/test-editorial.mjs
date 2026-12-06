// All provider responses are local mocks. This test never uses a real key/network.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {DatabaseSync} from 'node:sqlite';
import {onRequest} from '../functions/api/admin/editorial.js';
import {onRequest as auth} from '../functions/api/admin/auth.js';
import {onRequest as publicAI} from '../functions/api/ai/[[path]].js';
import {onRequest as guard} from '../functions/admin/_middleware.js';
import {MODEL,DAILY_LIMIT,MAX_OUTPUT_TOKENS,PROVIDER_TIMEOUT_MS,EDITORIAL_TIME_ZONE,editorialDate,generate,reserve,validateInput,validateOutput,budget,SYSTEM} from '../functions/_shared/editorial.js';
assert.equal(DAILY_LIMIT,15);assert.equal(MAX_OUTPUT_TOKENS,2048);
const db=new DatabaseSync(':memory:');
for(const file of ['002-owner-auth.sql','003-editorial-queue.sql','003-editorial-queue.sql'])db.exec(fs.readFileSync('sql/'+file,'utf8'));
const adapter={prepare(sql){let args=[];return {bind(...v){args=v;return this},async first(){return db.prepare(sql).get(...args)||null},async all(){return {results:db.prepare(sql).all(...args)}},async run(){return db.prepare(sql).run(...args)}}},async batch(statements){db.exec('BEGIN');try{const result=[];for(const s of statements)result.push(await s.run());db.exec('COMMIT');return result}catch(e){db.exec('ROLLBACK');throw e}}};
const env={REQUESTS_DB:adapter,OWNER_PASSWORD:'local-test-not-real-owner-password',OWNER_SESSION_SECRET:'local-test-not-real-session-secret'.repeat(3),GEMINI_API_KEY:'MOCK-KEY-NEVER-REAL',EDITORIAL_AI_MODEL:MODEL,EDITORIAL_AI_ENABLED:'true'};
const origin='https://editorial.test';let cookie='';let providerCalls=0;
const originalFetch=globalThis.fetch;
let provider=async()=>Response.json({candidates:[{finishReason:'STOP',content:{parts:[{text:JSON.stringify({status:'draft',reason:'',ru:{title:'Название',description:'Описание',text:'Текст <script>не HTML</script>'},en:{title:'Title',description:'Description',text:'Text'}})}]}}],usageMetadata:{promptTokenCount:500,candidatesTokenCount:200,totalTokenCount:700}});
globalThis.fetch=async(url,options)=>{providerCalls++;assert.equal(url,'https://generativelanguage.googleapis.com/v1beta/models/'+MODEL+':generateContent');assert.equal(options.headers['x-goog-api-key'],env.GEMINI_API_KEY);assert(!url.includes(env.GEMINI_API_KEY));assert.equal(options.redirect,'manual');const body=JSON.parse(options.body);assert.equal(body.generationConfig.maxOutputTokens,2048);assert.equal(body.generationConfig.responseMimeType,'application/json');assert.equal(body.generationConfig.thinkingConfig,undefined);assert.equal(body.generationConfig.thinkingLevel,undefined);assert(!body.tools);assert.equal(body.systemInstruction.parts[0].text,SYSTEM);assert(!JSON.stringify(body).includes(env.OWNER_PASSWORD));return provider(options)};
const input={kind:'station',subject:'Test station',facts:'Verified test facts only. UUID 11111111-1111-4111-8111-111111111111.',sources:['https://example.com/station'],checkedOn:'2026-01-01'};
function request(data,headers={}){return new Request(origin+'/api/admin/editorial',{method:data?'POST':'GET',headers:{Cookie:cookie,...(data?{Origin:origin,'Content-Type':'application/json'}:{}),...headers},...(data?{body:JSON.stringify(data)}:{})});}
const call=(data,extra={},headers={})=>onRequest({request:request(data,headers),env:{...env,...extra}});
async function create(subject=crypto.randomUUID()){const r=await call({action:'create',input:{...input,subject}});assert.equal(r.status,201);return (await r.json()).id;}
function reset(){db.exec('DELETE FROM editorial_attempts; DELETE FROM editorial_jobs;');}
function age(ms=60001){db.prepare('UPDATE editorial_attempts SET started=started-?').run(ms);}
try{
 assert.equal((await call()).status,403);assert.equal((await call({action:'create',input})).status,403);assert.equal(providerCalls,0);
 const login=await auth({request:new Request(origin+'/api/admin/auth',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json','CF-Connecting-IP':'192.0.2.1'},body:JSON.stringify({password:env.OWNER_PASSWORD})}),env});assert.equal(login.status,200);cookie=login.headers.get('Set-Cookie').split(';')[0];
 for(const path of ['/admin/editorial/','/admin/editorial/editorial.js'])assert.equal((await guard({request:new Request(origin+path),env,next(){throw Error('must guard')}})).status,303);
 assert.equal((await call({action:'create',input},{},{Origin:'https://evil.test'})).status,403);
 assert.equal((await call({action:'create',input},{},{'Content-Type':'text/plain'})).status,403);
 for(const bad of [null,{}, {...input,kind:'anything'}, {...input,facts:'x'}, {...input,sources:['http://example.com']},{...input,sources:['https://user:pass@example.com']},{...input,checkedOn:'2026-02-31'},{...input,checkedOn:'9999-01-01'},{...input,facts:'я'.repeat(3000)}])assert.throws(()=>validateInput(bad));
 const config=await(await call()).json();assert.equal(config.maxOutputTokens,2048);assert.equal(config.thinking,'provider_default');assert.equal(config.providerTimeoutMs,120000);assert.equal(config.editorialTimeZone,'Europe/Minsk');assert.equal(config.budget.limit,15);assert.equal(providerCalls,0);
 const created=await call({action:'create',input});assert.equal(created.status,201);const id=(await created.json()).id;const duplicate=await call({action:'create',input});assert.equal((await duplicate.json()).id,id);assert.equal(providerCalls,0);
 assert.equal((await call({action:'run',id,confirm:true},{EDITORIAL_AI_ENABLED:undefined})).status,503);
 assert.equal((await call({action:'run',id,confirm:true},{EDITORIAL_AI_MODEL:'other'})).status,503);
 assert.equal((await call({action:'run',id,confirm:true},{GEMINI_API_KEY:''})).status,503);
 assert.equal((await call({action:'run',id})).status,400);assert.equal(providerCalls,0);
 const concurrent=await Promise.all(Array.from({length:12},()=>call({action:'run',id,confirm:true})));assert.equal(concurrent.filter(r=>r.status===200).length,1);assert.equal(providerCalls,1);assert.equal(db.prepare('SELECT COUNT(*) AS n FROM editorial_attempts').get().n,1);
 const done=db.prepare('SELECT * FROM editorial_jobs WHERE id=?').get(id);assert.equal(done.status,'draft');assert(JSON.parse(done.result).ru.text.includes('<script>'));
 assert.equal((await call({action:'run',id,confirm:true})).status,409);assert.equal((await call({action:'approve',id})).status,200);assert.equal(db.prepare('SELECT status FROM editorial_jobs WHERE id=?').get(id).status,'approved');assert.equal(providerCalls,1);
 const id2=await create();assert.equal((await call({action:'run',id:id2,confirm:true})).status,409);age();assert.equal((await call({action:'run',id:id2,confirm:true})).status,200);
 // Provider errors, malformed/truncated outputs and network failures count, without retry.
 for(const mock of [()=>new Response('private upstream details',{status:500}),()=>Response.json({candidates:[{finishReason:'MAX_TOKENS'}]}),()=>{throw Error('secret provider diagnostics')}]){
  age();provider=mock;const next=await create();const before=providerCalls;const r=await call({action:'run',id:next,confirm:true});assert.equal(r.status,502);assert.equal(providerCalls,before+1);assert(!(await r.text()).includes('private'));assert.equal((await call({action:'run',id:next,confirm:true})).status,409);
 }
 for(let i=0;i<10;i++){age();const more=await create();assert.equal((await call({action:'run',id:more,confirm:true})).status,502);}
 assert.equal((await budget(adapter,Date.now())).used,15);age();const sixteenth=await create();assert.equal((await call({action:'run',id:sixteenth,confirm:true})).status,409);
 // Rolling window, not a midnight reset; allow once old attempts truly leave 24h.
 age(86400001);assert.equal((await budget(adapter,Date.now())).used,0);
 // 429 permanently stops new reservations until an operator investigates. Age doesn't bypass it.
 provider=()=>new Response('',{status:429});assert.equal((await call({action:'run',id:sixteenth,confirm:true})).status,502);age(86400001);const after429=await create();const count=providerCalls;assert.equal((await call({action:'run',id:after429,confirm:true})).status,409);assert.equal(providerCalls,count);const stopped=await(await call()).json();assert.equal(stopped.enabled,false);assert.equal(stopped.stoppedAfter429,true);
 reset();const running=await create(),waiting=await create();assert(await reserve(adapter,running,Date.now()-2*86400000));assert.equal(await reserve(adapter,waiting,Date.now()),null); // stale in-flight never silently unlocks
 reset();const ids=await Promise.all(Array.from({length:20},()=>create()));const reserved=await Promise.all(ids.map(id=>reserve(adapter,id,Date.now())));assert.equal(reserved.filter(Boolean).length,1);
 assert.equal((await call(undefined,{REQUESTS_DB:{prepare(){throw Error('offline')}}})).status,403);
 const before=providerCalls;assert.equal((await publicAI({request:new Request(origin+'/api/ai/generate',{method:'POST'})})).status,503);assert.equal((await(await publicAI({request:new Request(origin+'/api/ai/health')})).json()).enabled,false);assert.equal(providerCalls,before);
 assert.throws(()=>validateOutput({status:'draft',reason:'',ru:{title:'x'},en:{}}));
 // Additional provider cases all retain their attempt and never automatically retry.
 for(const [mock,expected] of [
  [()=>Response.json({candidates:[{finishReason:'STOP',content:{parts:[{text:JSON.stringify({status:'need_facts',reason:'Need official schedule.',ru:{title:'',description:'',text:''},en:{title:'',description:'',text:''}})}]}}]}),200],
  [()=>Response.json({candidates:[{finishReason:'STOP',content:{parts:[{text:'not JSON'}]}}],usageMetadata:{totalTokenCount:123}}),502],
  [()=>Response.json({candidates:[{finishReason:'MAX_TOKENS'}],usageMetadata:{totalTokenCount:900}}),502],
  [()=>new Response('x'.repeat(65537),{headers:{'Content-Type':'application/json'}}),502],
  [()=>new Response('',{status:302,headers:{Location:'https://evil.test'}}),502]
 ]){
  reset();const job=await create();provider=mock;const before=providerCalls;const r=await call({action:'run',id:job,confirm:true});assert.equal(r.status,expected);assert.equal(providerCalls,before+1);assert.equal((await call({action:'run',id:job,confirm:true})).status,409);const stored=db.prepare('SELECT * FROM editorial_attempts').get();assert(stored.finished);if(expected===200){assert.equal(stored.outcome,'need_facts');assert.equal(JSON.parse(stored.usage).__diagnostic.kind,'need_facts');}else if(stored.outcome==='provider_incomplete'){assert.equal(JSON.parse(stored.usage).totalTokenCount,900);}else if(stored.outcome==='provider_format'&&Number.isInteger(JSON.parse(stored.usage)?.totalTokenCount)){assert.equal(JSON.parse(stored.usage).totalTokenCount,123);}
 }
 reset();const unrun=await create();const beforeFault=providerCalls;
 const faulty={...adapter,prepare(sql){if(sql.includes('editorial_'))throw Error('local db fault');return adapter.prepare(sql)}};
 assert.equal((await call({action:'run',id:unrun,confirm:true},{REQUESTS_DB:faulty})).status,503);assert.equal(providerCalls,beforeFault);

 // Precise safe diagnostics. All responses/errors are local mock fixtures.
 const good=()=>Response.json({candidates:[{finishReason:'STOP',content:{parts:[{text:JSON.stringify({status:'draft',reason:'',ru:{title:'RU',description:'Описание',text:''},en:{title:'EN',description:'Description',text:''}})}]}}]});
 for(const [mock,code,http,reason] of [
  [()=>new Response('PRIVATE PROVIDER BODY '+env.GEMINI_API_KEY,{status:401}),'provider_http_error',401,null],
  [()=>new Response('PRIVATE PROVIDER BODY',{status:503}),'provider_http_error',503,null],
  [()=>{throw Error('PRIVATE NETWORK ERROR '+env.GEMINI_API_KEY)},'provider_network_error',null,null],
  [()=>Response.json({candidates:[{finishReason:'MAX_TOKENS'}],usageMetadata:{thoughtsTokenCount:2048}}),'provider_incomplete',200,'MAX_TOKENS'],
  [()=>Response.json({candidates:[{finishReason:'SAFETY'}]}),'provider_incomplete',200,'SAFETY'],
  [()=>new Response('PRIVATE INVALID JSON'),'provider_format',200,null],
  [()=>Response.json(null),'provider_format',200,null],
  [()=>Response.json({candidates:[{finishReason:'PRIVATE_UNTRUSTED_REASON'}]}),'provider_incomplete',200,'UNRECOGNIZED']
 ]){
  reset();const id=await create();provider=mock;const before=providerCalls;const r=await call({action:'run',id,confirm:true});assert.equal(r.status,502);const data=await r.json();assert.equal(data.error,code);assert.equal(data.diagnostics.httpStatus,http);assert.equal(data.diagnostics.finishReason,reason);assert.equal(data.diagnostics.source,'provider_request');assert(Number.isFinite(data.diagnostics.durationMs));assert.equal(providerCalls,before+1);
  const listing=await(await call()).json();assert.deepEqual(listing.items[0].diagnostics,data.diagnostics);assert.equal(listing.budget.used,1);
  const all=JSON.stringify(data)+JSON.stringify(listing)+db.prepare('SELECT usage FROM editorial_attempts').get().usage;assert(!all.includes(env.GEMINI_API_KEY));assert(!all.includes('PRIVATE'));
  assert.equal((await call({action:'run',id,confirm:true})).status,409);assert.equal(providerCalls,before+1);
 }
 // Exercise OUR abort signal, with the deadline accelerated locally only for this test.
 const realTimeout=AbortSignal.timeout;let timeoutRequested;
 try{
  AbortSignal.timeout=ms=>{timeoutRequested=ms;return realTimeout(5)};
  reset();const id=await create();provider=({signal})=>new Promise((resolve,reject)=>{const keepAlive=setTimeout(()=>resolve(good()),100);signal.addEventListener('abort',()=>{clearTimeout(keepAlive);reject(new DOMException('PRIVATE ABORT','AbortError'));},{once:true});});
  const r=await call({action:'run',id,confirm:true});const data=await r.json();assert.equal(data.error,'provider_timeout');assert.equal(timeoutRequested,120000);assert.equal(data.diagnostics.timeoutMs,120000);assert.equal(data.diagnostics.httpStatus,null);assert.equal(data.diagnostics.phase,'request');assert(data.diagnostics.durationMs<1000);assert.equal((await budget(adapter,Date.now())).used,1);
 }finally{AbortSignal.timeout=realTimeout}
 // An old generic failure can show its stored elapsed time without claiming a cause.
 reset();const legacy=await create('Legacy failure');const started=Date.now()-60000;db.prepare("INSERT INTO editorial_attempts(job_id,started,finished,model,outcome) VALUES(?,?,?,?,?)").run(legacy,started,started+40025,MODEL,'provider_error_or_timeout');db.prepare("UPDATE editorial_jobs SET status='error',error='provider_error_or_timeout' WHERE id=?").run(legacy);
 const beforeRead=providerCalls,legacyView=await(await call()).json();assert.equal(providerCalls,beforeRead);assert.equal(legacyView.items[0].diagnostics.source,'legacy_timestamps');assert.equal(legacyView.items[0].diagnostics.durationMs,40025);assert.equal(legacyView.items[0].diagnostics.httpStatus,null);assert.equal(legacyView.items[0].usage,null);assert.equal(legacyView.budget.used,1);
 // Structured enum/numeric error diagnostics only; never raw provider messages.
 for(const [mock,status,apiStatus,retry] of [
  [()=>Response.json({error:{code:503,status:'UNAVAILABLE',message:'PRIVATE '+env.GEMINI_API_KEY,details:[{secret:'PRIVATE'}]}},{status:503,headers:{'Retry-After':'15'}}),503,'UNAVAILABLE',15],
  [()=>Response.json({error:{code:403,status:'PERMISSION_DENIED',message:'PRIVATE'}},{status:403}),403,'PERMISSION_DENIED',null],
  [()=>Response.json({error:{code:'PRIVATE',status:'PRIVATE_STATUS'}},{status:503,headers:{'Retry-After':'https://PRIVATE.test'}}),503,'UNRECOGNIZED',null],
  [()=>new Response('x'.repeat(65537),{status:503}),503,null,null]
 ]){
  reset();const id=await create();provider=mock;const before=providerCalls;const response=await call({action:'run',id,confirm:true});const result=await response.json();assert.equal(result.error,'provider_http_error');assert.equal(result.diagnostics.httpStatus,status);assert.equal(result.diagnostics.providerStatus,apiStatus);assert.equal(result.diagnostics.retryAfterSeconds,retry);assert.equal(providerCalls,before+1);const listing=await(await call()).json();assert.deepEqual(listing.items[0].diagnostics,result.diagnostics);assert(!JSON.stringify(listing).includes('PRIVATE'));assert(!JSON.stringify(listing).includes(env.GEMINI_API_KEY));assert.equal((await call({action:'run',id,confirm:true})).status,409);
 }
 console.log('PASS diagnostic v2 safe provider status/code/Retry-After, old records preserved, HTTP503/403 remain single counted attempts, no raw error text or retry.');
 // Minsk midnight, UTC midnight, year boundary, leap dates; UI/server algorithm parity.
 assert.equal(PROVIDER_TIMEOUT_MS,120000);assert.equal(EDITORIAL_TIME_ZONE,'Europe/Minsk');
 const uiCalendar=fs.readFileSync('public/admin/editorial/editorial.js','utf8');
 const calendarCode=uiCalendar.slice(uiCalendar.indexOf("const EDITORIAL_TIME_ZONE="),uiCalendar.indexOf('function updateDateLimit()'));
 const browserCalendar=vm.runInNewContext(calendarCode+';editorialDate',{Intl,Date});
 for(const [instant,day] of [
  ['2026-12-05T20:59:59Z','2026-12-05'],['2026-12-05T21:00:00Z','2026-12-06'],
  ['2026-12-05T23:57:16Z','2026-12-06'],['2026-12-06T00:08:00Z','2026-12-06'],
  ['2026-12-31T21:00:00Z','2027-01-01'],['2028-02-28T21:00:00Z','2028-02-29']
 ]){assert.equal(editorialDate(Date.parse(instant)),day);assert.equal(browserCalendar(Date.parse(instant)),day);assert.equal(validateInput({...input,checkedOn:day},Date.parse(instant)).checkedOn,day);}
 assert.throws(()=>validateInput({...input,checkedOn:'2026-12-06'},Date.parse('2026-12-05T20:59:59Z')));
 assert.throws(()=>validateInput({...input,checkedOn:'2026-02-29'},Date.parse('2026-12-06T00:08:00Z')));
 assert.throws(()=>validateInput({...input,checkedOn:'2026-12-07'},Date.parse('2026-12-06T00:08:00Z')));
 // Virtual time: a response at 45s succeeds, without a real wait or provider request.
 const realNow=Date.now;let virtualNow=realNow(),deadline;const savedProvider=provider;
 try{
  Date.now=()=>virtualNow;
  AbortSignal.timeout=ms=>{deadline=ms;return new AbortController().signal};
  provider=()=>{virtualNow+=45000;return good()};const before=providerCalls;const answer=await generate(env,input);
  assert.equal(providerCalls,before+1);assert.equal(deadline,120000);assert.equal(answer.diagnostics.durationMs,45000);assert.equal(answer.result.status,'draft');
 }finally{Date.now=realNow;AbortSignal.timeout=realTimeout;provider=savedProvider}
 console.log('PASS 120s timeout; virtual 45s success; own abort classified; Minsk midnight/UTC/year/leap dates and browser/server parity.');
 const ui=fs.readFileSync('public/admin/editorial/editorial.js','utf8');assert(!ui.includes('innerHTML'));assert(!ui.includes('setInterval'));assert(!ui.includes('GEMINI_API_KEY'));assert(ui.includes('textContent'));assert(ui.includes("confirm('"));assert(!fs.readFileSync('src/components/AudioEqualizer.tsx','utf8').includes('/api/admin/editorial'));
 console.log('PASS safe HTTP/network/actual-signal timeout/finishReason diagnostics; unknown finishReason redacted; legacy elapsed time read without provider call; old ledger preserved.');
 console.log('PASS 2048 combined ceiling, no thinking override, configuration read consumes no provider call, old usage=900 records supported.');
 console.log('PASS editorial: owner auth/CSRF, default-off, validation, dedup, atomic reservations, rolling 15/24h, 60s gap, single in-flight including stale, errors counted, 429 stop, one provider fetch/no retry, draft approval without publishing, public AI paused, text-only UI. Provider calls are mocked.');
}finally{globalThis.fetch=originalFetch;db.close()}
