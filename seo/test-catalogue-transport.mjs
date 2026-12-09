// FIX66 deterministic tests: real transport/scheduler, no external network, media or storage.
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const compile=async entry=>(await build({entryPoints:[entry],bundle:true,write:false,platform:'node',format:'cjs',packages:'external'})).outputFiles[0].text;
const code=await compile('src/services/catalogueTransport.ts'), recoveryCode=await compile('src/services/catalogueRecovery.ts'),savedCode=await compile('src/services/catalogueFallback.ts');
const load=code=>{const m={exports:{}};new Function('require','module','exports',code)(require,m,m.exports);return m.exports;};
const original={fetch:globalThis.fetch,setTimeout,clearTimeout,now:Date.now,window:globalThis.window,document:globalThis.document,navigator:Object.getOwnPropertyDescriptor(globalThis,'navigator')};
const tick=async()=>{for(let i=0;i<40;i++)await Promise.resolve();};
let now=100000,id=0,timers=new Map();
function clock(){now=100000;id=0;timers=new Map();globalThis.setTimeout=(fn,ms=0)=>{let n=++id;timers.set(n,{at:now+ms,fn});return n;};globalThis.clearTimeout=n=>timers.delete(n);Date.now=()=>now;}
async function advance(ms){const end=now+ms;await tick();for(let guard=0;guard<1000;guard++){let next=[...timers].sort((a,b)=>a[1].at-b[1].at)[0];if(!next||next[1].at>end)break;now=next[1].at;timers.delete(next[0]);next[1].fn();await tick();}now=end;await tick();}
const json=v=>new Response(JSON.stringify(v));
const isDiscovery=u=>String(u).endsWith('/json/servers');
try {
 clock();let t=load(code);
 assert.deepEqual(t.validatedCatalogueMirrors([{name:'https://evil.test'},{name:'de1.api.radio-browser.info.evil.test'},{name:'evil.test/path'},{name:'DE1.api.radio-browser.info',ip:'1.2.3.4'},{name:'de1.api.radio-browser.info',ip:'::1'},{name:'de2.api.radio-browser.info',ip:'1.2.3.4'},{name:'nl1.api.radio-browser.info',ip:'2.3.4.5'}]),['https://de1.api.radio-browser.info','https://nl1.api.radio-browser.info']);
 assert.deepEqual(t.validatedCatalogueMirrors({servers:[]}),[]);
 // A shared discovery must not delay three fast catalogue requests.
 let calls=[];globalThis.fetch=async(u,o)=>{calls.push(String(u));return isDiscovery(u)?new Promise(()=>{}):json([]);};
 await Promise.all([t.fetchCatalogueArray('/json/countries'),t.fetchCatalogueArray('/json/tags'),t.fetchCatalogueArray('/json/stations/search')]);assert.equal(calls.filter(isDiscovery).length,1);assert.equal(now,100000);await advance(2500);assert.equal(timers.size,0);
 // Use newly discovered names after a first failure; reject hostile discovery URLs and deduplicate names/IPs.
 clock();t=load(code);calls=[];let release;
 globalThis.fetch=async(u)=>{calls.push(String(u));if(isDiscovery(u))return json([{name:'attacker.invalid'},{name:'nl1.api.radio-browser.info',ip:'1.1.1.1'},{name:'nl2.api.radio-browser.info',ip:'1.1.1.1'}]);if(String(u).startsWith('https://de1.'))return new Promise(r=>{release=r;});return json([]);};
 let found=t.fetchCatalogueArray('/json/stations/search',{countrycode:'KZ',tag:'lounge'});await tick();release(new Response('down',{status:503}));assert.deepEqual(await found,[]);assert(calls.some(u=>u.startsWith('https://nl1.')));assert(!calls.some(u=>u.includes('attacker')||u.startsWith('https://nl2.')));assert(calls.filter(u=>!isDiscovery(u)).every(u=>new URL(u).searchParams.get('countrycode')==='KZ'));await t.fetchCatalogueArray('/json/countries');assert(calls.at(-1).startsWith('https://nl1.'));assert.equal(calls.filter(isDiscovery).length,1);assert.equal(timers.size,0);
 // Failed discovery is throttled; malformed/HTTP failures fail over, successful [] is final.
 clock();t=load(code);calls=[];let attempts=0;globalThis.fetch=async u=>{calls.push(String(u));if(isDiscovery(u))return new Response('down',{status:503});attempts++;return attempts===1?new Response('<html>'):attempts===2?json({error:true}):json([]);};assert.deepEqual(await t.fetchCatalogueArray('/json/stations/search'),[]);assert.equal(attempts,3);await t.fetchCatalogueArray('/json/countries');assert.equal(calls.filter(isDiscovery).length,1);assert.equal(timers.size,0);
 // Longer valid response, beyond the old four-second limit, must survive.
 clock();t=load(code);globalThis.fetch=async u=>isDiscovery(u)?json([]):new Promise(r=>setTimeout(()=>r(json([{ok:true}])),5000));let slow=t.fetchCatalogueArray('/json/stations/search');await advance(5000);assert.deepEqual(await slow,[{ok:true}]);assert.equal(timers.size,0);
 // Timeout covers stalled response body. Whole request is bounded at 18 seconds (6.5 + 6.5 + 5).
 clock();t=load(code);calls=[];globalThis.fetch=async u=>{calls.push(String(u));return isDiscovery(u)?json([]):{ok:true,json:()=>new Promise(()=>{})};};let pending=t.fetchCatalogueArray('/json/stations/search');let rejection=assert.rejects(pending);await advance(18000);await rejection;assert.equal(calls.filter(u=>!isDiscovery(u)).length,3);assert.equal(timers.size,0);assert.equal(now,118000);
 // Caller cancellation is immediate and does not cancel another consumer's discovery.
 clock();t=load(code);calls=[];globalThis.fetch=async u=>{calls.push(String(u));return new Promise(()=>{});};let ctrl=new AbortController();pending=t.fetchCatalogueArray('/json/stations/search',{},ctrl.signal);rejection=assert.rejects(pending,{name:'AbortError'});ctrl.abort();await rejection;assert.equal(calls.filter(u=>!isDiscovery(u)).length,1);await advance(2500);assert.equal(timers.size,0);let before=calls.length;await assert.rejects(t.fetchCatalogueArray('/json/stations/search',{},ctrl.signal),{name:'AbortError'});assert.equal(calls.length,before);
 // Failed names are deprioritized for 30 seconds; later discovered names are not starved by the three-attempt cap.
 clock();t=load(code);calls=[];let fail=false;
 globalThis.fetch=async u=>{calls.push(String(u));if(isDiscovery(u))return json(Array.from({length:4},(_,i)=>({name:'nl'+(i+1)+'.api.radio-browser.info',ip:'1.2.3.'+(i+1)})));return fail?new Response('down',{status:503}):json([]);};
 await t.fetchCatalogueArray('/json/countries');await tick();calls=[];fail=true;await assert.rejects(t.fetchCatalogueArray('/json/stations/search'));assert.equal(calls.length,3);const failedHosts=calls.map(u=>new URL(u).hostname);fail=false;calls=[];await t.fetchCatalogueArray('/json/stations/search');assert(!failedHosts.includes(new URL(calls[0]).hostname));assert.equal(timers.size,0);
 // Existing same-origin snapshot keeps its separate six-second budget.
 clock();let saved=load(savedCode);globalThis.fetch=async(_u,o)=>new Promise((_r,reject)=>o.signal.addEventListener('abort',()=>reject(new DOMException('timeout','AbortError')),{once:true}));pending=saved.searchSavedCatalogue({});rejection=assert.rejects(pending);await advance(6000);await rejection;assert.equal(timers.size,0);
 console.log('PASS FIX66 transport: strict mirror validation, shared/throttled discovery, new-host failover, preferred mirror/30s failure cooldown, JSON/HTTP handling, valid empty result, 5s slow response, 18s total body deadline, independent cancellation, retained saved timeout.');
 // Test scheduler against synthetic visibility/connectivity and controlled time.
 function environment(){const doc=new EventTarget(),win=new EventTarget();doc.visibilityState='visible';globalThis.document=doc;globalThis.window=win;Object.defineProperty(globalThis,'navigator',{configurable:true,value:{onLine:true}});return {doc,win};}
 clock();let env=environment(),count=0;let stop=load(recoveryCode).startCatalogueRecovery(async()=>{count++;});await advance(14999);assert.equal(count,0);await advance(1);assert.equal(count,1);await advance(45000);assert.equal(count,2);for(let i=0;i<5;i++)env.win.dispatchEvent(new Event('online'));await advance(120000);assert.equal(count,2);assert.equal(timers.size,0);stop();
 clock();env=environment();count=0;stop=load(recoveryCode).startCatalogueRecovery(async()=>{count++;});env.doc.visibilityState='hidden';env.doc.dispatchEvent(new Event('visibilitychange'));await advance(120000);assert.equal(count,0);assert.equal(timers.size,0);env.doc.visibilityState='visible';env.doc.dispatchEvent(new Event('visibilitychange'));await advance(1000);assert.equal(count,1);navigator.onLine=false;env.win.dispatchEvent(new Event('offline'));await advance(120000);assert.equal(count,1);navigator.onLine=true;env.win.dispatchEvent(new Event('online'));await advance(1000);assert.equal(count,2);stop();assert.equal(timers.size,0);
 clock();env=environment();count=0;let finish;stop=load(recoveryCode).startCatalogueRecovery(()=>{count++;return new Promise(r=>{finish=r;});});await advance(15000);for(let i=0;i<20;i++)env.win.dispatchEvent(new Event('online'));await advance(120000);assert.equal(count,1);stop();finish();await tick();assert.equal(timers.size,0);env.doc.dispatchEvent(new Event('visibilitychange'));assert.equal(timers.size,0);
 clock();environment();count=0;let busy=true;stop=load(recoveryCode).startCatalogueRecovery(async()=>{count++;},()=>busy);await advance(15000);assert.equal(count,0);busy=false;await advance(5000);assert.equal(count,1);stop();assert.equal(timers.size,0);
 console.log('PASS FIX66 recovery scheduler: 15s then 45s, max two attempts, hidden/offline pause, online/visible wake, no overlap/event storm, busy-request guard, disposal clears timers/listeners.');
} finally {
 globalThis.fetch=original.fetch;globalThis.setTimeout=original.setTimeout;globalThis.clearTimeout=original.clearTimeout;Date.now=original.now;
 if(original.window===undefined)delete globalThis.window;else globalThis.window=original.window;
 if(original.document===undefined)delete globalThis.document;else globalThis.document=original.document;
 if(original.navigator)Object.defineProperty(globalThis,'navigator',original.navigator);else delete globalThis.navigator;
}
