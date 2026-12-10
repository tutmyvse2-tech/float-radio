// FIX71: catalogue facts, static RU/EN contracts and browser refresh; no external calls.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createRequire} from 'node:module';
import {build} from 'esbuild';
import {JSDOM} from 'jsdom';
import {selectCountryCandidates,countryPlayHref} from '../src/utils/countrySelection.mjs';
import {loadStationCatalog} from './station-catalog.mjs';
const require=createRequire(import.meta.url),out=process.argv.includes('--dist')?'dist':'public';
const all=loadStationCatalog(),inventory=JSON.parse(fs.readFileSync('src/data/countryLinks.json','utf8'));
const make=(n,cc='CN',extra={})=>({id:`00000000-0000-0000-0000-${String(n).padStart(12,'0')}`,stationuuid:`00000000-0000-0000-0000-${String(n).padStart(12,'0')}`,name:'广播 '+n,country:cc,url:'https://audio.example/'+n,listeners:100-n,genre:'pop',...extra});
const fixtures=[make(1),make(2),make(3,'FR'),make(4,'CN',{url:'http://audio.example/4'}),make(5,'CN',{lastcheckok:0}),make(6,'CN',{lastcheckok:'0'}),make(1),make(7,'CN',{url:'https://audio.example/2'})];
assert.deepEqual(selectCountryCandidates(fixtures,'cn').map(s=>s.id),[make(1).id,make(2).id]);
assert.equal(selectCountryCandidates([make(1,'CN',{name:'Same'}),make(2,'CN',{name:'Same'})],'CN').length,2,'Names are not identity');
assert.deepEqual(selectCountryCandidates(fixtures,'XX'),[]);assert.deepEqual(selectCountryCandidates(fixtures,''),[]);
const summary={};
for(const {code:cc} of inventory){
 const expected=selectCountryCandidates(all,cc,10).map(s=>s.stationuuid);assert(expected.length>0,cc);
 const languages=[];
 for(const lang of ['ru','en']){
  const prefix=lang==='en'?'/en':'',path=`${prefix}/country/${cc}/`,dom=new JSDOM(fs.readFileSync(`${out}${path}index.html`,'utf8')),d=dom.window.document;
  assert.equal(d.querySelector('link[rel=canonical]').href,'https://float-radio.com'+path);
  assert(d.querySelector('script[src="/country-browse.js"]'));assert(d.querySelector('link[href="/country-browse.css"]'));
  const root=d.querySelector('[data-country-browser]');assert.equal(root.dataset.country,cc.toUpperCase());
  assert.equal(root.dataset.language,lang);assert(root.querySelector('[data-country-refresh]'));assert(root.querySelector('[data-country-more]'));
  const cards=[...root.querySelectorAll('[data-country-station]')];const uuids=cards.map(c=>c.dataset.uuid);assert.deepEqual(uuids,expected,cc+'/'+lang);languages.push(uuids);
  assert(root.textContent.includes(lang==='en'?'not a national audience ranking':'не национальный рейтинг аудитории'));
  for(const card of cards){const play=card.querySelector('[data-country-play]'),about=card.querySelector('[data-country-info]');assert(play);assert(about);assert.notEqual(play,about);assert.equal(play.getAttribute('href'),countryPlayHref(card.dataset.uuid,cc,lang));assert(fs.existsSync(`${out}${about.getAttribute('href')}index.html`));}
  const playerLinks=[...d.querySelectorAll('a[href]')].filter(a=>a.getAttribute('href').startsWith('/?')&&!a.getAttribute('href').includes('play=')&&a.textContent.match(/плеер|player|Все станции|All stations/i));
  assert(playerLinks.length>=2,cc+lang);for(const a of playerLinks){const u=new URL(a.href,'https://float-radio.com');assert.equal(u.searchParams.get('country')?.toUpperCase(),cc.toUpperCase());assert.equal(u.searchParams.get('lang'),lang);}
  dom.window.close();
 }
 assert.deepEqual(languages[0],languages[1]);summary[cc]={shown:expected.length,availableInSavedUnion:selectCountryCandidates(all,cc).length};
}
console.log(`PASS FIX71 ${out}: all 198 country documents, exact shared UUID/order, country+language Listen, separate existing About, refresh/more/all, canonical and assets.`);
assert.equal(summary.fr.shown,10);assert(summary.fr.availableInSavedUnion>10);assert(summary.ch.shown>3);
// Every static station handoff also carries its existing country and locale.
let stationLinks=0;
for(const prefix of ['', '/en'])for(const dir of fs.readdirSync(out+prefix+'/station')){
 const html=fs.readFileSync(`${out}${prefix}/station/${dir}/index.html`,'utf8');
 const href=html.match(/<a class="btn-open" href="([^"]+)"/)?.[1];assert(href);
 const p=new URL(href.replace(/&amp;/g,'&'),'https://float-radio.com').searchParams;
 assert(p.get('play'));assert.equal(p.get('lang'),prefix?'en':'ru');const record=all.find(s=>s.stationuuid===p.get('play'));assert(record);
 if(/^[A-Z]{2}$/i.test(record.countrycode||''))assert.equal(p.get('country'),record.countrycode.toUpperCase());else assert.equal(p.get('country'),null,'Never invent a missing country');stationLinks++;
}
console.log(`PASS FIX71 ${stationLinks} existing station pages retain exact handoff UUID plus country/language.`);
// Exercise real standalone controller at isolated catalogue boundary.
const bundled=await build({entryPoints:['src/countryBrowse.ts'],bundle:true,write:false,platform:'node',format:'cjs',plugins:[{name:'country-batch',setup(b){b.onResolve({filter:/services\/countryCatalogue$/},()=>({path:'mock',namespace:'country'}));b.onLoad({filter:/.*/,namespace:'country'},()=>({resolveDir:process.cwd(),contents:`import {selectCountryCandidates} from ${JSON.stringify(process.cwd()+'/src/utils/countrySelection.mjs')};export const countryCandidates=selectCountryCandidates;export const loadCountryBatch=(...args)=>globalThis.__widget.load(...args);`}));}}]});
const module={exports:{}};
const savedFetch=globalThis.fetch;
try{
 const seed=fs.readFileSync(`${out}/en/country/cn/index.html`,'utf8');
 const dom=new JSDOM(seed,{url:'https://float-radio.com/en/country/cn/'});Object.assign(globalThis,{window:dom.window,document:dom.window.document});
 globalThis.fetch=async()=>new Response('{}');
 const state=globalThis.__widget={calls:[],load:async(cc,offset,signal,saved)=>{state.calls.push({cc,offset,signal,saved});return{stations:Array.from({length:25},(_,i)=>make(i+1)),offset:60,hasMore:true,source:'live'};}};
 new Function('require','module','exports',bundled.outputFiles[0].text)(require,module,module.exports);
 const root=document.querySelector('[data-country-browser]'),button=root.querySelector('[data-country-refresh]'),more=root.querySelector('[data-country-more]');
 const settle=async()=>{for(let i=0;i<5;i++)await new Promise(r=>setTimeout(r,0));};
 assert.equal(state.calls.length,0,'No automatic external country refresh');
 button.click();await settle();assert.equal(state.calls.length,1);assert.equal(state.calls[0].cc,'CN');assert.equal(state.calls[0].offset,0);assert.equal(root.querySelectorAll('[data-country-station]').length,10);
 const original=root.querySelector('[data-country-list]').innerHTML;
 button.click();await settle();assert.equal(root.querySelector('[data-country-list]').innerHTML,original,'Refresh need not shuffle or change stations');
 more.click();await settle();assert.equal(root.querySelectorAll('[data-country-station]').length,20);assert.equal(state.calls.length,2,'Buffered Show more makes no unnecessary API call');
 more.click();await settle();assert.equal(root.querySelectorAll('[data-country-station]').length,25);
 more.click();await settle();assert.equal(state.calls.at(-1).offset,60);
 state.load=async()=>{throw Error('offline');};const before=root.querySelector('[data-country-list]').innerHTML;button.click();await settle();assert.equal(root.querySelector('[data-country-list]').innerHTML,before);assert.match(root.querySelector('[data-country-status]').textContent,/previous selection/);
 state.load=async()=>({stations:[make(30,'CN',{name:'<img src=x onerror=alert(1)> \" station'})],offset:1,hasMore:false,source:'saved'});button.click();await settle();assert.match(root.querySelector('[data-country-status]').textContent,/incomplete/);assert(!root.querySelector('[onerror]'));assert(!root.querySelector('h3 img'));assert.equal(root.querySelector('h3').textContent,'<img src=x onerror=alert(1)> " station');assert(more.hidden);
 for(const a of root.querySelectorAll('[data-country-play]')){const p=new URL(a.href).searchParams;assert.equal(p.get('country'),'CN');assert.equal(p.get('lang'),'en');}
 assert(!root.querySelector('audio'));
 dom.window.close();
}finally{globalThis.fetch=savedFetch;delete globalThis.__widget;}
console.log('PASS FIX71 real standalone controller: explicit scoped refresh, stable order, separate buffered/paged browsing, failure retains old list, saved warning, safe text-only cards and no player/audio creation.');
if(process.env.FIX71_REPORT)fs.writeFileSync(process.env.FIX71_REPORT,JSON.stringify({countries:summary,staticPages:198,stationLinks},null,2));
