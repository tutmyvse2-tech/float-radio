// Deterministic runtime tests with a mocked DOM/storage/network boundary (not a browser test).
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import { onRequestGet } from '../functions/api/privacy-region.js';
const flush = async () => { for (let i=0;i<10;i++) await Promise.resolve(); };
const code=readFileSync('public/privacy-consent.js','utf8');
const KEY='fr_privacy_choice_v1', age=180*86400000;
const record=(allow,time=Date.now())=>JSON.stringify({version:1,analytics:allow,savedAt:time});
async function env(initial=null, options={}) {
  const values=new Map(initial===null?[]:[[KEY,initial]]), appended=[],events={},devents={},calls=[],intervals=[];
  let reloads=0,observer,resolveFetch,rejectFetch;
  const fetches=[], timers=new Map();let timerId=0;
  const reply=()=>({ok:options.status!==500,json:async()=>options.badJson?JSON.parse("bad"):options.payload||{version:1,consentRequired:options.required!==false}});
  const mockFetch=(url,init)=>{fetches.push({url,init});if(options.pending)return new Promise((resolve,reject)=>{resolveFetch=()=>resolve(reply());rejectFetch=reject;});return options.networkError?Promise.reject(Error("network")):Promise.resolve(reply());};
  function element(tag='div') {
    return {tag,style:{},hidden:false,remove(){this.removed=true;},setAttribute(){},
      attachShadow(){ const nodes={};this.shadow={ getElementById(id){return nodes[id]||null;},get innerHTML(){return this.html||'';},set innerHTML(s){this.html=s;for(const m of s.matchAll(/id="([^"]+)"/g))nodes[m[1]]={};}};return this.shadow; }
    };
  }
  const doc={readyState:'complete',referrer:'https://search.example/find?q=private#secret',documentElement:{lang:options.lang||'ru'},cookie:'_ym_uid=123; unrelated=keep',
    createElement:element,querySelectorAll(){return [];},getElementById(id){return appended.find(s=>s.id===id&&!s.removed)||null;},
    head:{appendChild(s){appended.push(s);}},body:{appendChild(s){appended.push(s);}},
    addEventListener(k,f){devents[k]=f;}
  };
  const win={addEventListener(k,f){events[k]=f;},dispatchEvent(){},setInterval(f){intervals.push(f);}};
  const storage={getItem(k){if(options.blockStorage)throw Error('blocked');return values.get(k)||null;},setItem(k,v){if(options.blockStorage || options.blockWrites)throw Error('blocked');values.set(k,v);},removeItem(k){if(options.blockStorage || options.blockRemove)throw Error('blocked');values.delete(k);}};
  const ctx={window:win,document:doc,localStorage:storage,URL,Date,Number,location:{href:'https://float-radio.com/?q=private&play=secret#hash',hostname:'float-radio.com',reload(){reloads++;}},fetch:mockFetch,setTimeout(f){timers.set(++timerId,f);return timerId;},clearTimeout(id){timers.delete(id);},CustomEvent:class{},MutationObserver:class {constructor(fn){observer=fn;}observe(){}},console};
  vm.runInNewContext(code,ctx);
  await flush();
  return {win,doc,values,events,fetches,timers,resolveFetch:async()=>{resolveFetch();await flush();},rejectFetch:async()=>{rejectFetch(Error("network"));await flush();},timeout:async()=>{for(const f of [...timers.values()])f();await flush();},devents,appended,calls,intervals,observer:()=>observer(),api:win.FloatPrivacy,get reloads(){return reloads;},scripts:()=>appended.filter(s=>s.tag==='script'),load(){const s=appended.find(s=>s.tag==='script'&&!s.removed);assert(s);win.ym=(...a)=>calls.push(a);s.onload();}};
}
let e=await env();assert.equal(e.scripts().length,0);assert.equal(e.api.granted(),false);assert(e.doc.getElementById('fr-privacy-panel'));console.log('PASS first visit: no analytics script requested.');
e.api.setChoice(false);assert.equal(e.scripts().length,0);assert.equal(e.api.getChoice().analytics,false);assert.equal(e.reloads,0);assert.equal((await env(e.values.get(KEY))).scripts().length,0);console.log('PASS rejection persists without tracker or reload.');
e=await env();e.api.setChoice(true);assert.equal(e.scripts().length,1);assert.equal(e.calls.length,0);e.load();assert.equal(e.calls[0][1],'init');const config=e.calls[0][2];for(const k of ['webvisor','clickmap','trackLinks','sendTitle','accurateTrackBounce'])assert.equal(config[k],false);assert.equal(config.defer,true);assert.equal(config.url,'https://float-radio.com/');assert.equal(config.referrer,'https://search.example/find');assert.equal(e.calls[1][1],'hit');assert(!JSON.stringify(e.calls).includes('private'));assert(!JSON.stringify(e.calls).includes('secret'));e.api.setChoice(true);assert.equal(e.scripts().length,1);console.log('PASS explicit consent only, sanitized URLs, no session replay and no duplicate counter.');
e.api.setChoice(false);assert.equal(e.api.granted(),false);assert.equal(e.reloads,1);assert(e.calls.some(c=>c[1]==='destruct'));console.log('PASS withdrawal stops the counter and requests reload.');
e=await env(record(true));assert.equal(e.scripts().length,1);e.values.set(KEY,record(false));e.events.storage({key:KEY});assert.equal(e.reloads,1);assert.equal(e.api.granted(),false);console.log('PASS withdrawal from another tab, including while tag is loading.');
for(const invalid of ['broken',record(true,Date.now()-age-1),record(true,Date.now()+60000),JSON.stringify({version:99,analytics:true,savedAt:Date.now()}),JSON.stringify({version:1,analytics:'true',savedAt:Date.now()})])assert.equal((await env(invalid)).scripts().length,0);console.log('PASS corrupt, expired, future, old-version and malformed choices default to no analytics.');
e=await env(null,{blockStorage:true});assert.equal(e.scripts().length,0);e.api.setChoice(true);assert.equal(e.scripts().length,1);e.load();assert.equal(e.api.granted(),true);e.api.setChoice(false);assert.equal(e.reloads,0);assert.equal(e.api.granted(),false);assert(e.doc.getElementById('fr-privacy-panel').shadow.innerHTML.includes('не смог сохранить'));console.log('PASS inaccessible storage: session consent works; unsafe automatic reload prevented.');
e=await env(record(true),{blockWrites:true});e.load();e.api.setChoice(false);assert.equal(e.api.granted(),false);assert.equal(e.values.has(KEY),false);assert.equal(e.reloads,0);console.log('PASS failed rejection write removes stale acceptance but avoids reload without a persisted opt-out.');
e=await env(record(true),{blockWrites:true,blockRemove:true});e.load();e.api.setChoice(false);assert.equal(e.api.granted(),false);assert.equal(e.reloads,0);assert(e.calls.some(c=>c[1]==='destruct'));console.log('PASS fully read-only storage cannot revive old consent via automatic reload.');
e=await env(null,{lang:'en'});let panel=e.doc.getElementById('fr-privacy-panel');assert(panel.shadow.innerHTML.includes('Reject analytics'));assert(panel.shadow.innerHTML.includes('Accept analytics'));e.doc.documentElement.lang='ru';e.observer();assert(panel.shadow.innerHTML.includes('Отклонить аналитику'));console.log('PASS RU/EN and language change.');
e=await env();panel=e.doc.getElementById('fr-privacy-panel');panel.shadow.getElementById('reject').onclick();assert.equal(e.api.getChoice().analytics,false);e.devents.click({target:{closest(){return {}; }},preventDefault(){}});assert.equal(panel.hidden,false);console.log('PASS settings remain accessible after rejection.');
e=await env(record(true));e.load();e.values.set(KEY,record(true,Date.now()-age-1));e.intervals[0]();assert.equal(e.reloads,1);console.log('PASS active-tab consent expiry unloads analytics.');


// The endpoint is tested directly with the same handler that Pages deploys.
const eu='AT BE BG HR CY CZ DK EE FI FR DE GR HU IE IT LV LT LU MT NL PL PT RO SK SI ES SE'.split(' ');
assert.equal(new Set(eu).size,27);
for(const country of eu){const r=onRequestGet({request:{cf:{country}}});assert.equal((await r.json()).consentRequired,true,country);assert(r.headers.get('Cache-Control').includes('no-store'));assert.equal(r.headers.get('Cloudflare-CDN-Cache-Control'),'no-store');}
for(const country of ['BY','RU','US','GB','NO','IS','LI','CH','CA','AU','JP','CN','UA','TR','BR','ZA','NZ']) assert.equal((await onRequestGet({request:{cf:{country}}}).json()).consentRequired,false,country);
for(const country of [undefined,'','XX','T1','EU','ZZ','USA',42]) assert.equal((await onRequestGet({request:{cf:{country}}}).json()).consentRequired,true,String(country));
assert.deepEqual(await onRequestGet({request:{headers:new Headers({'CF-IPCountry':'US'}),url:'https://float-radio.com/api/privacy-region?country=US'}}).json(),{version:1,consentRequired:true});
console.log('PASS region endpoint: all EU27, non-EU including UK/EEA, unknown/special codes; no query/header override; uncacheable.');
e=await env(null,{pending:true,required:false});assert.equal(e.scripts().length,0);assert.equal(e.api.granted(),false);assert.equal(e.doc.getElementById('fr-privacy-panel'),null);assert.equal(e.fetches.length,1);assert.equal(e.fetches[0].url,'/api/privacy-region');assert.equal(e.fetches[0].init.cache,'no-store');await e.resolveFetch();assert.equal(e.scripts().length,1);assert.equal(e.api.granted(),true);assert.equal(e.api.getChoice(),null);assert.equal(e.values.has(KEY),false);assert(e.doc.cookie.includes('_ym_uid=123'));assert.equal(e.doc.getElementById('fr-privacy-panel'),null);console.log('PASS wait for geo result, then outside-EU auto analytics without banner or fake consent.');
e.api.open();assert(e.doc.getElementById('fr-privacy-panel').shadow.innerHTML.includes('не сохранённое согласие'));e.api.setChoice(false);assert.equal(e.api.granted(),false);assert.equal(e.reloads,1);assert.equal((await env(e.values.get(KEY),{required:false})).scripts().length,0);console.log('PASS outside-EU settings and persistent opt-out override auto analytics.');
e=await env(record(false),{required:false});assert.equal(e.api.granted(),false);assert.equal(e.scripts().length,0);assert.equal(e.doc.getElementById('fr-privacy-panel'),null);e.api.setChoice(true);assert.equal(e.scripts().length,1);console.log('PASS previous saved rejection is respected outside the EU, without forced banner.');
for(const options of [{networkError:true},{status:500},{badJson:true},{payload:{}},{payload:{version:1,consentRequired:'false'}},{payload:{version:2,consentRequired:false}}]){e=await env(null,options);assert.equal(e.scripts().length,0);assert(e.doc.getElementById('fr-privacy-panel'));}
e=await env(null,{pending:true,required:false});await e.timeout();assert.equal(e.scripts().length,0);assert(e.doc.getElementById('fr-privacy-panel'));await e.resolveFetch();assert.equal(e.scripts().length,0);console.log('PASS errors, invalid payload and timeout fail closed; late outside-EU answer cannot bypass prompt.');
e=await env(null,{pending:true,required:false});e.api.setChoice(false);await e.resolveFetch();assert.equal(e.scripts().length,0);assert.equal(e.api.granted(),false);console.log('PASS rejection while region request is pending wins over outside-EU response.');
e=await env(null,{required:false,blockStorage:true});assert.equal(e.scripts().length,1);e.load();e.api.setChoice(false);assert.equal(e.api.granted(),false);assert.equal(e.reloads,0);assert(e.calls.some(c=>c[1]==='destruct'));console.log('PASS blocked storage outside EU: stops active counter without unsafe reload.');
e=await env(null,{required:false,lang:'ru'});assert.equal(e.scripts().length,1);e.doc.documentElement.lang='en';e.observer();assert.equal(e.scripts().length,1);
e=await env(null,{required:true,lang:'en'});assert.equal(e.scripts().length,0);console.log('PASS browser/page language never determines regional analytics rule.');
// Travel is re-evaluated on every document: a regional auto-default never becomes saved consent.
e=await env();assert.equal(e.scripts().length,0);assert(e.doc.getElementById('fr-privacy-panel'));console.log('PASS a subsequent EU page requires consent, not a cached non-EU decision.');

e=await env(record(false),{required:false});e.values.set(KEY,record(true));e.events.storage({key:KEY});assert.equal(e.scripts().length,1);e.load();e.values.set(KEY,record(false));e.events.storage({key:KEY});assert.equal(e.api.granted(),false);assert.equal(e.reloads,1);console.log('PASS outside-EU cross-tab enable/disable and reload.');
e=await env(record(true,Date.now()-age-1),{required:false});assert.equal(e.scripts().length,1);assert.equal(e.api.getChoice(),null);console.log('PASS expired choice outside EU returns to regional default without fake saved consent.');
e=await env(null,{required:false});e.scripts()[0].onerror();e.intervals[0]();assert.equal(e.scripts().filter(s=>!s.removed).length,1);console.log('PASS failed tracker load is removed before retry.');

e=await env(null,{required:false,blockWrites:true});e.load();e.api.setChoice(false);assert.equal(e.api.granted(),false);assert.equal(e.reloads,0);assert(e.calls.some(c=>c[1]==='destruct'));assert(e.doc.getElementById('fr-privacy-panel').shadow.innerHTML.includes('не смог сохранить'));console.log('PASS failed opt-out write outside EU cannot re-enable default analytics by automatic reload, even if removal works.');
console.log('All consent and regional runtime tests passed (mock environment and direct endpoint handler).');
