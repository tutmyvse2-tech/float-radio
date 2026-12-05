// All provider responses are local mocks. This test never uses a real key/network.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {onRequest} from '../functions/api/admin/editorial.js';
import {onRequest as auth} from '../functions/api/admin/auth.js';
import {onRequest as publicAI} from '../functions/api/ai/[[path]].js';
import {onRequest as guard} from '../functions/admin/_middleware.js';
import {MODEL,DAILY_LIMIT,MAX_OUTPUT_TOKENS,reserve,validateInput,validateOutput,budget,SYSTEM} from '../functions/_shared/editorial.js';
assert.equal(DAILY_LIMIT,15);assert.equal(MAX_OUTPUT_TOKENS,2048);
const db=new DatabaseSync(':memory:');
for(const file of ['002-owner-auth.sql','003-editorial-queue.sql','003-editorial-queue.sql'])db.exec(fs.readFileSync('sql/'+file,'utf8'));
const adapter={prepare(sql){let args=[];return {bind(...v){args=v;return this},async first(){return db.prepare(sql).get(...args)||null},async all(){return {results:db.prepare(sql).all(...args)}},async run(){return db.prepare(sql).run(...args)}}},async batch(statements){db.exec('BEGIN');try{const result=[];for(const s of statements)result.push(await s.run());db.exec('COMMIT');return result}catch(e){db.exec('ROLLBACK');throw e}}};
const env={REQUESTS_DB:adapter,OWNER_PASSWORD:'local-test-not-real-owner-password',OWNER_SESSION_SECRET:'local-test-not-real-session-secret'.repeat(3),GEMINI_API_KEY:'MOCK-KEY-NEVER-REAL',EDITORIAL_AI_MODEL:MODEL,EDITORIAL_AI_ENABLED:'true'};
const origin='https://editorial.test';let cookie='';let providerCalls=0;
const originalFetch=globalThis.fetch;
let provider=async()=>Response.json({candidates:[{finishReason:'STOP',content:{parts:[{text:JSON.stringify({status:'draft',reason:'',ru:{title:'Название',description:'Описание',text:'Текст <script>не HTML</script>'},en:{title:'Title',description:'Description',text:'Text'}})}]}}],usageMetadata:{promptTokenCount:500,candidatesTokenCount:200,totalTokenCount:700}});
globalThis.fetch=async(url,options)=>{providerCalls++;assert.equal(url,'https://generativelanguage.googleapis.com/v1beta/models/'+MODEL+':generateContent');assert.equal(options.headers['x-goog-api-key'],env.GEMINI_API_KEY);assert(!url.includes(env.GEMINI_API_KEY));assert.equal(options.redirect,'manual');const body=JSON.parse(options.body);assert.equal(body.generationConfig.maxOutputTokens,2048);assert.equal(body.generationConfig.responseMimeType,'application/json');assert.equal(body.generationConfig.thinkingConfig,undefined);assert.equal(body.generationConfig.thinkingLevel,undefined);assert(!body.tools);assert.equal(body.systemInstruction.parts[0].text,SYSTEM);assert(!JSON.stringify(body).includes(env.OWNER_PASSWORD));return provider()};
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
 const config=await(await call()).json();assert.equal(config.maxOutputTokens,2048);assert.equal(config.thinking,'provider_default');assert.equal(config.budget.limit,15);assert.equal(providerCalls,0);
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
  reset();const job=await create();provider=mock;const before=providerCalls;const r=await call({action:'run',id:job,confirm:true});assert.equal(r.status,expected);assert.equal(providerCalls,before+1);assert.equal((await call({action:'run',id:job,confirm:true})).status,409);const stored=db.prepare('SELECT * FROM editorial_attempts').get();assert(stored.finished);if(expected===200){assert.equal(stored.outcome,'need_facts');assert.equal(stored.usage,null);}else if(stored.outcome==='provider_incomplete'){assert.equal(JSON.parse(stored.usage).totalTokenCount,900);}else if(stored.outcome==='provider_format'&&stored.usage){assert.equal(JSON.parse(stored.usage).totalTokenCount,123);}
 }
 reset();const unrun=await create();const beforeFault=providerCalls;
 const faulty={...adapter,prepare(sql){if(sql.includes('editorial_'))throw Error('local db fault');return adapter.prepare(sql)}};
 assert.equal((await call({action:'run',id:unrun,confirm:true},{REQUESTS_DB:faulty})).status,503);assert.equal(providerCalls,beforeFault);

 const ui=fs.readFileSync('public/admin/editorial/editorial.js','utf8');assert(!ui.includes('innerHTML'));assert(!ui.includes('setInterval'));assert(!ui.includes('GEMINI_API_KEY'));assert(ui.includes('textContent'));assert(ui.includes("confirm('"));assert(!fs.readFileSync('src/components/AudioEqualizer.tsx','utf8').includes('/api/admin/editorial'));
 console.log('PASS 2048 combined ceiling, no thinking override, configuration read consumes no provider call, old usage=900 records supported.');
 console.log('PASS editorial: owner auth/CSRF, default-off, validation, dedup, atomic reservations, rolling 15/24h, 60s gap, single in-flight including stale, errors counted, 429 stop, one provider fetch/no retry, draft approval without publishing, public AI paused, text-only UI. Provider calls are mocked.');
}finally{globalThis.fetch=originalFetch;db.close()}
