// Real App + real saved catalogue service; isolated media/API/UI boundaries.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createRequire} from 'node:module';
import {build} from 'esbuild';
import {JSDOM} from 'jsdom';
import React,{act} from 'react';
import {createRoot} from 'react-dom/client';
const require=createRequire(import.meta.url);
const snapshot=fs.readFileSync('public/catalogue-search.json','utf8');
const mocks={
 context:`import React from 'react';export const RadioProvider=({children})=>{React.useEffect(()=>{globalThis.__search.mounts++;return()=>globalThis.__search.unmounts++},[]);return children};export const useRadio=()=>globalThis.__search.radio;`,
 i18n:`export const I18nProvider=({children})=>children;export const useI18n=()=>({t:s=>s,isEn:globalThis.__search.en,lang:globalThis.__search.en?'en':'ru'});`,
 api:`export const fetchCountries=async()=>{if(globalThis.__search.filtersDown)throw Error('down');return []};export const fetchTopGenres=async()=>{if(globalThis.__search.filtersDown)throw Error('down');return []};export const fetchStationByUuid=async()=>null;export const getCachedStreamStatus=()=>undefined;export const recordStreamPlaybackSuccess=()=>{};export const searchStations=async p=>{globalThis.__search.requests.push(p);return globalThis.__search.search(p)};export const verifyStationsProgressive=async stations=>({verified:stations,statusMap:{}});export const probeAudioStreamCached=async()=>true;export const isHttpsUrl=u=>u?.startsWith('https://');`,
 recovery:`export const startCatalogueRecovery=run=>{const s=globalThis.__search;s.recover=run;return()=>{if(s.recover===run)s.recover=null;}};`,
 analytics:'export const trackGoal=()=>{};',m3u:'export const downloadM3U=()=>{};',install:'export const isMobileBrowser=()=>false;'
};
const bundle=await build({entryPoints:['src/App.tsx'],bundle:true,write:false,platform:'node',format:'cjs',packages:'external',plugins:[{name:'search-boundaries',setup(b){
 b.onResolve({filter:/^react$/},()=>({path:'react',external:true}));
 b.onResolve({filter:/(?:context\/|\.\/)RadioContext$/},()=>({path:'context',namespace:'mock'}));
 b.onResolve({filter:/\/i18n$/},()=>({path:'i18n',namespace:'mock'}));
 for(const [file,name] of [['radioApi','api'],['analytics','analytics'],['m3uParser','m3u'],['appInstall','install'],['catalogueRecovery','recovery']])b.onResolve({filter:new RegExp('services/'+file+'$')},()=>({path:name,namespace:'mock'}));
 b.onResolve({filter:/\/(components|i18n)\/[^/]+$/},args=>{const name=args.path.split('/').pop();if(name==='core')return;return {path:name,namespace:'child'};});
 b.onLoad({filter:/.*/,namespace:'mock'},args=>({contents:mocks[args.path]}));
 b.onLoad({filter:/.*/,namespace:'child'},({path:name})=>({contents:name==='SearchAndFilters'?`export const SearchAndFilters=p=>{globalThis.__search.filters=p;return null};`:name==='StationList'?`export const StationList=p=>{globalThis.__search.list=p;return null};`:name==='ErrorBoundary'?`export const ErrorBoundary=({children})=>children;`:`export const ${name}=()=>null;`}));
}}]});
const realFetch=globalThis.fetch;
const flush=async(ms=20)=>act(async()=>{await new Promise(r=>setTimeout(r,ms));});
const perform=async fn=>{await act(async()=>fn());await flush();};
const station=(id='live')=>({id,stationuuid:id,name:'Palmera Live '+id,url:'https://audio.test/'+id,genre:'lounge',genreTags:'lounge',country:'KZ',countryName:'Казахстан',favicon:'',bitrate:128});
async function mount(en=false,{file='ok',filtersDown=false,width=1024,search}={}){
 const dom=new JSDOM('<div id="root"></div>',{url:'https://float-radio.com/?country=KZ'+(en?'&lang=en':'')});
 dom.window.innerWidth=width;
 Object.assign(globalThis,{window:dom.window,document:dom.window.document,location:dom.window.location,localStorage:dom.window.localStorage,DOMParser:dom.window.DOMParser,IS_REACT_ACT_ENVIRONMENT:true,requestAnimationFrame:cb=>{cb();return 1;}});
 const noop=()=>{};const state=globalThis.__search={en,filtersDown,fetches:0,mounts:0,unmounts:0,requests:[],search:search || (async()=>{throw Error('API down')}),radio:{favorites:[],history:[],m3uStations:[],customStations:[],setActiveQueue:noop,theme:'dark',status:'playing',volume:.5,currentStation:{name:'Still playing',url:'https://audio.test/current'},playStation:()=>assert.fail('Search must not start playback')}};
 globalThis.fetch=async href=>{assert.equal(href,'/catalogue-search.json');state.fetches++;if(file==='deferred')return new Promise(resolve=>{state.resolveFile=resolve;});return new Response(file==='bad'?'missing':snapshot,{status:file==='bad'?404:200});};
 const mod={exports:{}};new Function('require','module','exports',bundle.outputFiles[0].text)(require,mod,mod.exports);
 const root=createRoot(document.getElementById('root'));await act(async()=>root.render(React.createElement(mod.exports.default)));await flush();
 return {state,root,dom,async close(){await act(async()=>root.unmount());assert.equal(state.unmounts,1);dom.window.close();}};
}
try{
 for(const [width,pageSize] of [[390,24],[1024,60]]){
  const fixture=await mount(false,{width,search:async params=>Array.from({length:params.limit},(_,i)=>station(`page-${(params.offset||0)+i}`))});
  const {state}=fixture;
  assert.equal(state.requests[0].limit,pageSize);
  assert.equal(state.list.stations.length,pageSize);
  assert(state.list.hasMore);
  await perform(()=>state.list.onLoadMore());
  assert.equal(state.requests[1].offset,pageSize);
  assert.equal(state.requests[1].limit,pageSize);
  assert.equal(state.list.stations.length,pageSize*2);
  await fixture.close();
 }
 console.log('PASS responsive catalogue paging: 24 stations per page on mobile and 60 on desktop; offsets and load-more append without duplicates.');
 for(const en of [false,true]){
  const fixture=await mount(en,{filtersDown:true});const {state}=fixture;
  assert.equal(state.list.stations.length,2);assert(state.list.stations.every(s=>s.country==='KZ'));
  assert.equal(document.querySelector('[data-catalog-error]').dataset.catalogFallback,'saved');assert(document.querySelector('[data-catalog-error]').textContent.includes(en?'saved catalogue':'сохранённого каталога'));
  assert.equal(state.fetches,1);assert.equal(state.filters.countries.length,99);assert(state.filters.genres.some(g=>g.tag==='lounge'));
  await perform(()=>state.filters.onSelectGenre('lounge'));assert.equal(state.list.stations.length,1);assert(state.list.stations[0].name.includes('Palmera'));assert.equal(state.filters.selectedCountry.code,'KZ');
  await perform(()=>state.filters.onSearchChange('not-a-real-station-2026'));await flush(340);assert.equal(state.list.stations.length,0);assert(document.querySelector('[data-saved-search-empty]'));
  // Explicit Retry goes back to the API, preserves filters, and removes the saved warning on recovery.
  state.search=async()=>[station()];await perform(()=>document.querySelector('[data-catalog-error] button').click());assert.equal(state.list.stations[0].id,'live');assert(!document.querySelector('[data-catalog-error]'));assert.equal(state.filters.selectedCountry.code,'KZ');assert.equal(state.filters.selectedGenre,'lounge');
  state.search=async()=>[];await perform(()=>state.filters.onSearchSubmit());assert.equal(state.list.stations.length,0);assert(!document.querySelector('[data-catalog-error]'));assert(document.querySelector('[data-empty-search]'),'successful API empty is not an outage');
  await perform(()=>state.filters.onSearchChange(''));await flush(340);await perform(()=>state.filters.onSelectGenre(''));await perform(()=>state.filters.onSelectCountry(null));
  const sixty=Array.from({length:60},(_,i)=>station('live-'+i));state.search=async()=>sixty;await perform(()=>state.filters.onSearchSubmit());assert.equal(state.list.stations.length,60);assert(state.list.hasMore);
  // Switching from live page one to saved page two must replace, not mix two pagination orders.
  state.search=async()=>{throw Error('API down')};await perform(()=>state.list.onLoadMore());assert.equal(document.querySelector('[data-catalog-error]').dataset.catalogFallback,'saved');assert(!state.list.stations.some(s=>s.id.startsWith('live-')));
  const previous=state.list.stations.length,calls=state.requests.length;await perform(()=>state.list.onLoadMore());assert(state.list.stations.length>previous);assert.equal(state.requests.length,calls,'saved pagination makes no further API requests');
  assert.equal(state.mounts,1);assert.equal(state.unmounts,0);assert.equal(state.radio.status,'playing');assert.equal(state.radio.currentStation.url,'https://audio.test/current');
  await fixture.close();console.log(`PASS real App ${en?'EN':'RU'}: KZ saved2, local dropdowns/shared file, joint filters, honest saved empty, Retry recovery/filter preservation, API-empty distinction, coherent saved pagination and playback-provider preservation.`);
 }
 let f=await mount(false,{file:'bad'});assert.equal(f.state.list.stations.length,0);assert.equal(document.querySelector('[data-catalog-error]').dataset.catalogFallback,'builtin');await f.close();
 f=await mount(false,{file:'deferred'});let s=f.state;assert(s.resolveFile);await perform(()=>s.filters.onSelectCountry({code:'BD',nameEn:'Bangladesh',nameRu:'Бангладеш'}));s.resolveFile(new Response(snapshot));await flush();assert.equal(s.list.stations.length,1);assert(s.list.stations.every(x=>x.country==='BD'));assert.equal(s.fetches,1);assert(s.requests[0].signal.aborted);await f.close();
 // A late saved response cannot overwrite a newer successful live response.
 f=await mount(false,{file:'deferred'});s=f.state;s.search=async()=>[{...station('new-live'),country:'BD'}];await perform(()=>s.filters.onSelectCountry({code:'BD',nameEn:'Bangladesh',nameRu:'Бангладеш'}));assert.equal(s.list.stations[0].id,'new-live');s.resolveFile(new Response(snapshot));await flush();assert.equal(s.list.stations[0].id,'new-live');assert(!document.querySelector('[data-catalog-error]'));await f.close();
 // Unmount aborts pending search consumption even when the shared download finishes later.
 f=await mount(false,{file:'deferred'});s=f.state;await f.close();assert(s.requests[0].signal.aborted);s.resolveFile(new Response(snapshot));await flush();
 // Automatic recovery keeps saved results visible on pending/failure and replaces on success.
 for(const en of [false,true]){
  f=await mount(en);s=f.state;await perform(()=>s.filters.onSelectGenre('lounge'));
  const oldIds=s.list.stations.map(x=>x.id),downloads=s.fetches;assert.equal(typeof s.recover,'function');
  await perform(()=>s.recover());assert.deepEqual(s.list.stations.map(x=>x.id),oldIds);assert.equal(s.fetches,downloads);assert(document.querySelector('[data-catalog-error]'));
  let finish;let pending;s.search=()=>new Promise(r=>{finish=r;});
  await act(async()=>{pending=s.recover();await Promise.resolve();});assert.deepEqual(s.list.stations.map(x=>x.id),oldIds);assert(document.querySelector('[data-catalog-error]'),'warning retained while retry is pending');
  await act(async()=>{finish([station('auto-live')]);await pending;});await flush();assert.equal(s.list.stations[0].id,'auto-live');assert(!document.querySelector('[data-catalog-error]'));assert.equal(s.filters.selectedCountry.code,'KZ');assert.equal(s.filters.selectedGenre,'lounge');assert.equal(s.requests.at(-1).offset,0);assert.equal(s.mounts,1);assert.equal(s.radio.status,'playing');await f.close();
 }
 // A newer country/tab cancels the automatic request, even if its mocked transport resolves late.
 f=await mount();s=f.state;let releaseAuto,autoPending;
 s.search=()=>new Promise(r=>{releaseAuto=r;});await act(async()=>{autoPending=s.recover();await Promise.resolve();});const autoSignal=s.requests.at(-1).signal;
 s.search=async()=>[{...station('bd-live'),country:'BD'}];await perform(()=>s.filters.onSelectCountry({code:'BD',nameEn:'Bangladesh',nameRu:'Бангладеш'}));assert(autoSignal.aborted);await act(async()=>{releaseAuto([station('stale-auto')]);await autoPending;});assert.equal(s.list.stations[0].id,'bd-live');await f.close();
 f=await mount();s=f.state;s.search=()=>new Promise(r=>{releaseAuto=r;});await act(async()=>{autoPending=s.recover();await Promise.resolve();});const tabSignal=s.requests.at(-1).signal;await perform(()=>s.filters.onSelectSourceTab('favorites'));assert(tabSignal.aborted);await act(async()=>{releaseAuto([station('stale-tab')]);await autoPending;});assert.equal(s.list.stations.length,0);await f.close();
 f=await mount();s=f.state;await perform(()=>s.filters.onSelectCountry(null));await perform(()=>s.list.onLoadMore());assert.equal(s.list.stations.length,120);const first120=s.list.stations.map(x=>x.id);await perform(()=>s.recover());assert.deepEqual(s.list.stations.map(x=>x.id),first120);await perform(()=>s.list.onLoadMore());assert.equal(s.list.stations.length,180);assert.equal(new Set(s.list.stations.map(x=>x.id)).size,180);await f.close();
 f=await mount();s=f.state;await perform(()=>s.filters.onSearchChange('not-a-real-station-2026'));await flush(340);s.search=async()=>[];await perform(()=>s.recover());assert.equal(s.list.stations.length,0);assert(!document.querySelector('[data-catalog-error]'));assert(document.querySelector('[data-empty-search]'));await f.close();
 console.log('PASS FIX66 real App RU/EN: failed/pending automatic recovery retains saved results and warning; success replaces from offset zero and preserves filters/player; country/tab changes cancel stale automatic results.');
 console.log('PASS real App: missing saved file retains prior built-in reserve; late shared-file responses do not overwrite a newer filter or live success; unmount cancels search consumption. No media/network/DB writes.');
}finally{globalThis.fetch=realFetch;delete globalThis.__search;}
