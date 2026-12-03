// Deterministic runtime tests with a mocked DOM/storage/network boundary (not a browser test).
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
const code=readFileSync('public/privacy-consent.js','utf8');
const KEY='fr_privacy_choice_v1', age=180*86400000;
const record=(allow,time=Date.now())=>JSON.stringify({version:1,analytics:allow,savedAt:time});
function env(initial=null, options={}) {
  const values=new Map(initial===null?[]:[[KEY,initial]]), appended=[],events={},devents={},calls=[],intervals=[];
  let reloads=0,observer;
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
  const ctx={window:win,document:doc,localStorage:storage,URL,Date,Number,location:{href:'https://float-radio.com/?q=private&play=secret#hash',hostname:'float-radio.com',reload(){reloads++;}},CustomEvent:class{},MutationObserver:class {constructor(fn){observer=fn;}observe(){}},console};
  vm.runInNewContext(code,ctx);
  return {win,doc,values,events,devents,appended,calls,intervals,observer:()=>observer(),api:win.FloatPrivacy,get reloads(){return reloads;},scripts:()=>appended.filter(s=>s.tag==='script'),load(){const s=appended.find(s=>s.tag==='script'&&!s.removed);assert(s);win.ym=(...a)=>calls.push(a);s.onload();}};
}
let e=env();assert.equal(e.scripts().length,0);assert.equal(e.api.granted(),false);assert(e.doc.getElementById('fr-privacy-panel'));console.log('PASS first visit: no analytics script requested.');
e.api.setChoice(false);assert.equal(e.scripts().length,0);assert.equal(e.api.getChoice().analytics,false);assert.equal(e.reloads,0);assert.equal(env(e.values.get(KEY)).scripts().length,0);console.log('PASS rejection persists without tracker or reload.');
e=env();e.api.setChoice(true);assert.equal(e.scripts().length,1);assert.equal(e.calls.length,0);e.load();assert.equal(e.calls[0][1],'init');const config=e.calls[0][2];for(const k of ['webvisor','clickmap','trackLinks','sendTitle','accurateTrackBounce'])assert.equal(config[k],false);assert.equal(config.defer,true);assert.equal(config.url,'https://float-radio.com/');assert.equal(config.referrer,'https://search.example/find');assert.equal(e.calls[1][1],'hit');assert(!JSON.stringify(e.calls).includes('private'));assert(!JSON.stringify(e.calls).includes('secret'));e.api.setChoice(true);assert.equal(e.scripts().length,1);console.log('PASS explicit consent only, sanitized URLs, no session replay and no duplicate counter.');
e.api.setChoice(false);assert.equal(e.api.granted(),false);assert.equal(e.reloads,1);assert(e.calls.some(c=>c[1]==='destruct'));console.log('PASS withdrawal stops the counter and requests reload.');
e=env(record(true));assert.equal(e.scripts().length,1);e.values.set(KEY,record(false));e.events.storage({key:KEY});assert.equal(e.reloads,1);assert.equal(e.api.granted(),false);console.log('PASS withdrawal from another tab, including while tag is loading.');
for(const invalid of ['broken',record(true,Date.now()-age-1),record(true,Date.now()+60000),JSON.stringify({version:99,analytics:true,savedAt:Date.now()}),JSON.stringify({version:1,analytics:'true',savedAt:Date.now()})])assert.equal(env(invalid).scripts().length,0);console.log('PASS corrupt, expired, future, old-version and malformed choices default to no analytics.');
e=env(null,{blockStorage:true});assert.equal(e.scripts().length,0);e.api.setChoice(true);assert.equal(e.scripts().length,1);e.load();assert.equal(e.api.granted(),true);e.api.setChoice(false);assert.equal(e.reloads,0);assert.equal(e.api.granted(),false);assert(e.doc.getElementById('fr-privacy-panel').shadow.innerHTML.includes('не смог сохранить'));console.log('PASS inaccessible storage: session consent works; unsafe automatic reload prevented.');
e=env(record(true),{blockWrites:true});e.load();e.api.setChoice(false);assert.equal(e.api.granted(),false);assert.equal(e.values.has(KEY),false);assert.equal(e.reloads,1);console.log('PASS failed rejection write removes stale acceptance before reload.');
e=env(record(true),{blockWrites:true,blockRemove:true});e.load();e.api.setChoice(false);assert.equal(e.api.granted(),false);assert.equal(e.reloads,0);assert(e.calls.some(c=>c[1]==='destruct'));console.log('PASS fully read-only storage cannot revive old consent via automatic reload.');
e=env(null,{lang:'en'});let panel=e.doc.getElementById('fr-privacy-panel');assert(panel.shadow.innerHTML.includes('Reject analytics'));assert(panel.shadow.innerHTML.includes('Accept analytics'));e.doc.documentElement.lang='ru';e.observer();assert(panel.shadow.innerHTML.includes('Отклонить аналитику'));console.log('PASS RU/EN and language change.');
e=env();panel=e.doc.getElementById('fr-privacy-panel');panel.shadow.getElementById('reject').onclick();assert.equal(e.api.getChoice().analytics,false);e.devents.click({target:{closest(){return {}; }},preventDefault(){}});assert.equal(panel.hidden,false);console.log('PASS settings remain accessible after rejection.');
e=env(record(true));e.load();e.values.set(KEY,record(true,Date.now()-age-1));e.intervals[0]();assert.equal(e.reloads,1);console.log('PASS active-tab consent expiry unloads analytics.');
console.log('All consent runtime tests passed (mock environment).');
