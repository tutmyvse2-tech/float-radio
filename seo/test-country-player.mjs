// FIX71: real App, country/station dialogs and shared handoff, with mocked network/media only.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createRequire} from 'node:module';
import {build} from 'esbuild';
import {JSDOM} from 'jsdom';
import React,{act} from 'react';
import {createRoot} from 'react-dom/client';
const require=createRequire(import.meta.url);
const mock={
 context:`import React from 'react';const C=React.createContext(null);export const RadioProvider=({children})=>{const [currentStation,setStation]=React.useState(globalThis.__cp.initialStation);const playStation=React.useCallback(s=>{globalThis.__cp.plays.push(s);setStation(s)},[currentStation,globalThis.__cp.radio.volume,globalThis.__cp.radio.status,globalThis.__cp.radio.muted]);React.useEffect(()=>{globalThis.__cp.mounts++;return()=>globalThis.__cp.unmounts++},[]);return React.createElement(C.Provider,{value:{...globalThis.__cp.radio,currentStation,playStation}},children)};export const useRadio=()=>React.useContext(C);`,
 i18n:`export const I18nProvider=({children})=>children;export const useI18n=()=>({t:s=>s,isEn:globalThis.__cp.en,lang:globalThis.__cp.en?'en':'ru'});`,
 api:`export const fetchCountries=async()=>[];export const fetchTopGenres=async()=>[];export const fetchStationByUuid=async id=>globalThis.__cp.resolve(id);export const getCachedStreamStatus=()=>undefined;export const recordStreamPlaybackSuccess=()=>{};export const searchStations=async p=>{globalThis.__cp.requests.push(p);return globalThis.__cp.search(p)};export const verifyStationsProgressive=async stations=>({verified:stations,statusMap:{}});export const probeAudioStreamCached=async()=>true;export const isHttpsUrl=u=>u?.startsWith('https://');`,
 recovery:`export const startCatalogueRecovery=()=>()=>{};`,analytics:'export const trackGoal=()=>{};',m3u:'export const downloadM3U=()=>{};',install:'export const isMobileBrowser=()=>false;'
};
const bundle=await build({entryPoints:['src/App.tsx'],bundle:true,write:false,platform:'node',format:'cjs',packages:'external',plugins:[{name:'country-player-boundaries',setup(b){
 b.onResolve({filter:/^react$/},()=>({path:'react',external:true}));
 b.onResolve({filter:/(?:context\/|\.\/)RadioContext$/},()=>({path:'context',namespace:'mock'}));
 b.onResolve({filter:/\/i18n$/},()=>({path:'i18n',namespace:'mock'}));
 for(const [file,name] of [['radioApi','api'],['analytics','analytics'],['m3uParser','m3u'],['appInstall','install'],['catalogueRecovery','recovery']])b.onResolve({filter:new RegExp('(?:services/|\\./)'+file+'$')},()=>({path:name,namespace:'mock'}));
 b.onResolve({filter:/\/(components|i18n)\/[^/]+$/},args=>{const name=args.path.split('/').pop();if(['CountryDetails','core'].includes(name))return;return{path:name,namespace:'child'};});
 b.onLoad({filter:/.*/,namespace:'mock'},args=>({contents:mock[args.path]}));
 b.onLoad({filter:/.*/,namespace:'child'},({path:name})=>({contents:name==='SearchAndFilters'?`export const SearchAndFilters=p=>{globalThis.__cp.filters=p;return null};`:name==='StationList'?`export const StationList=p=>{globalThis.__cp.list=p;return null};`:name==='SiteFooter'?`export const SiteFooter=p=>{globalThis.__cp.footer=p;return null};`:name==='Header'?`export const Header=p=>{globalThis.__cp.header=p;return null};`:name==='ErrorBoundary'?`export const ErrorBoundary=({children})=>children;`:`export const ${name}=()=>null;`}));
}}]});
const station=(n,cc='CN')=>({id:`10000000-0000-0000-0000-${String(n).padStart(12,'0')}`,stationuuid:`10000000-0000-0000-0000-${String(n).padStart(12,'0')}`,name:`Country station ${n}`,url:`https://audio.test/${n}`,country:cc,countryName:cc,genre:'pop',genreTags:'pop',bitrate:128,favicon:'',listeners:1000-n});
const chosen=station(999),other=station(1000,'US'),snapshot=fs.readFileSync('public/catalogue-search.json','utf8'),savedStations=JSON.parse(snapshot).stations;
const wait=async(ms=20)=>act(async()=>new Promise(r=>setTimeout(r,ms)));
const perform=async fn=>{await act(async()=>fn());await wait();};
const savedFetch=globalThis.fetch;
async function mount(en,query='',resolveOverride){
 const dom=new JSDOM('<div id="root"></div>',{url:'https://float-radio.com/'+query});
 Object.assign(globalThis,{window:dom.window,document:dom.window.document,location:dom.window.location,localStorage:dom.window.localStorage,DOMParser:dom.window.DOMParser,IS_REACT_ACT_ENVIRONMENT:true,requestAnimationFrame:cb=>{cb();return 1;}});
 dom.window.HTMLElement.prototype.scrollTo=function(){};
 const noop=()=>{};
 const s=globalThis.__cp={en,mounts:0,unmounts:0,plays:[],requests:[],queue:[],initialStation:other,radio:{favorites:[],history:[],m3uStations:[],customStations:[],status:'playing',volume:.5,setActiveQueue:q=>{s.queue=q},theme:'dark'},resolve:async id=>id===chosen.id?chosen:savedStations.find(s=>s.stationuuid===id)||null,search:async()=>[...Array.from({length:59},(_,i)=>station(i+1)),station(70,'FR')]};
 if(resolveOverride)s.resolve=resolveOverride;
 globalThis.fetch=async href=>{
  if(href==='/catalogue-search.json')return new Response(snapshot);
  if(href==='/_station-slugs.json')return new Response(fs.readFileSync('public/_station-slugs.json','utf8'));
  if(/^\/(?:en\/)?country\/(cn|fr)\/$/.test(href))return new Response(fs.readFileSync('public'+href+'index.html','utf8'));
  if(/^\/(?:en\/)?station\//.test(href))return new Response(fs.readFileSync('public'+href+'index.html','utf8'));
  throw Error('unexpected '+href);
 };
 const mod={exports:{}};new Function('require','module','exports',bundle.outputFiles[0].text)(require,mod,mod.exports);
 const root=createRoot(document.getElementById('root'));const render=()=>root.render(React.createElement(mod.exports.default));await act(async()=>render());await wait();
 return{s,dom,render,async close(){await act(async()=>root.unmount());assert.equal(s.unmounts,1);dom.window.close();}};
}
try{
 for(const en of [false,true]){
  const f=await mount(en,`?country=CN&play=${chosen.id}&lang=${en?'en':'ru'}`),s=f.s;
  assert.equal(s.plays.length,1);assert.equal(s.plays[0].id,chosen.id);assert.equal(s.filters.selectedCountry.code,'CN');assert(s.list.listTitle.includes(en?'China':'Китай'));assert(s.list.stations.some(x=>x.id===chosen.id));assert(s.list.stations.every(x=>x.country==='CN'));assert(s.queue.some(x=>x.id===chosen.id));assert(s.queue.every(x=>x.country==='CN'));
  assert.equal(new URL(location.href).searchParams.get('play'),chosen.id);assert.equal(new URL(location.href).searchParams.get('country'),'CN');assert(s.list.hasMore);
  // FIX72: the real provider changes playStation identity on current station, status and volume.
  // Neither these rerenders nor a mute-like context update is another URL handoff.
  for(const update of [{volume:.25},{status:'loading'},{status:'playing'},{muted:true}]){Object.assign(s.radio,update);await act(async()=>f.render());await wait();assert.equal(s.plays.length,1,'Playback state must not replay/toggle a retained play= URL');}
  await perform(()=>s.list.onLoadMore());assert.equal(s.requests.at(-1).offset,60,'Upstream offset counts received rows, not deduplicated/filtered rows');
  await perform(()=>s.list.onRefresh());await perform(()=>s.list.onRefresh());for(const p of s.requests.slice(-2)){assert.equal(p.countrycode,'CN');assert.equal(p.order,'clickcount');assert.equal(p.offset,0);}assert.equal(s.plays.length,1);
  let finish,pending;s.search=()=>new Promise(r=>{finish=r});const old=s.list.stations.map(x=>x.id);await act(async()=>{pending=s.list.onRefresh();await Promise.resolve();});assert.deepEqual(s.list.stations.map(x=>x.id),old);assert.equal(s.plays.length,1);await act(async()=>{finish([station(91)]);await pending});await wait();
  s.search=async p=>[station(22,p.countrycode||'US')];await perform(()=>s.filters.onSelectCountry({code:'FR',nameEn:'France',nameRu:'Франция'}));assert.equal(new URL(location.href).searchParams.get('country'),'FR');assert(s.list.stations.every(x=>x.country==='FR'));assert.equal(new URL(location.href).searchParams.get('play'),null);
  // Popstate restores country/filters and scoped queue, not world. This entry deliberately has no play.
  await perform(()=>{window.history.pushState({},'',`/?country=CN&genre=pop&lang=${en?'en':'ru'}`);window.dispatchEvent(new window.PopStateEvent('popstate'));});assert.equal(s.filters.selectedCountry.code,'CN');assert.equal(s.filters.selectedGenre,'pop');assert(s.queue.every(x=>x.country==='CN'));
  s.en=!en;await act(async()=>f.render());await wait();assert.equal(new URL(location.href).searchParams.get('country'),'CN');assert.equal(new URL(location.href).searchParams.get('genre'),'pop');assert.equal(new URL(location.href).searchParams.get('lang'),!en?'en':'ru');assert.equal(s.plays.length,1);assert.equal(s.mounts,1);assert.equal(s.unmounts,0);
  await perform(()=>s.header.onHome());assert.equal(s.filters.selectedCountry,null);assert.equal(s.filters.selectedGenre,'');assert.equal(s.requests.at(-1).countrycode,undefined);assert.equal(s.plays.length,1);await f.close();
  console.log(`PASS FIX71 App ${en?'EN':'RU'} exact missing-page UUID retained, local title/list/queue, raw offset, stable noninterrupting refresh, preserved pending list, country switch, popstate, language and explicit world reset.`);
 }
 // CountryDetails reads real generated cards, offers Listen without About, and shares the same player.
 for(const en of [false,true]){
  const f=await mount(en),s=f.s;const country={code:'cn',name:en?'China':'Китай'};
  await perform(()=>s.footer.onOpenCountry(country));assert(document.querySelector('[data-country-details]'));assert.equal(s.plays.length,0);assert.equal(s.filters.selectedCountry,null);
  const refresh=[...document.querySelectorAll('[data-country-details] button')].find(x=>/Refresh selection|Обновить подборку/.test(x.textContent));assert(refresh);s.search=async()=>[station(201),station(202),station(203,'FR')];await perform(()=>refresh.click());assert.equal(s.plays.length,0);assert.equal(s.requests.at(-1).countrycode,'CN');assert.equal(s.filters.selectedCountry,null,'Viewing/refresh must not change active catalogue');
  const play=[...document.querySelectorAll('[data-country-details] a')].find(x=>/Listen|Слушать/.test(x.textContent));assert(play);await perform(()=>play.dispatchEvent(new window.MouseEvent('click',{bubbles:true,button:0,cancelable:true})));assert.equal(s.plays.length,1);assert.equal(s.plays[0].id,station(201).id);assert.equal(s.filters.selectedCountry.code,'CN');assert.equal(new URL(location.href).searchParams.get('play'),station(201).id);assert.equal(document.querySelector('[data-country-details]'),null);assert.equal(s.mounts,1);assert.equal(s.unmounts,0);
  // About is a separate action; its own Listen applies the article's country, with no remount.
  await perform(()=>s.footer.onOpenCountry(country));const info=[...document.querySelectorAll('[data-country-details] a')].find(x=>/Station information|О станции/.test(x.textContent));assert(info);const count=s.plays.length;await perform(()=>info.dispatchEvent(new window.MouseEvent('click',{bubbles:true,button:0,cancelable:true})));assert(document.querySelector('[data-station-details]'));assert.equal(s.plays.length,count);
  const articleListen=[...document.querySelectorAll('[data-station-details] button')].find(x=>/Listen to this station|Слушать эту станцию/.test(x.textContent));assert(articleListen&&!articleListen.disabled);
  await perform(()=>articleListen.click());assert.equal(s.plays.length,count+1);assert.equal(s.plays.at(-1).country,'CN');assert.equal(s.filters.selectedCountry.code,'CN');const same=s.plays.length;await perform(()=>articleListen.click());assert.equal(s.plays.length,same,'Listening to the already playing stream must not restart it');
  await f.close();console.log(`PASS FIX71 ${en?'EN':'RU'} real country overlay cards: scoped refresh leaves audio/filter untouched; Listen bypasses article, country handoff shares provider; About stays separate.`);
 }
 // Unknown exact station is never replaced; late deep-link resolution cannot hijack newer navigation.
 let f=await mount(true,`?country=CN&play=${station(777).id}&lang=en`);assert.equal(f.s.plays.length,0);assert(document.querySelector('[data-country-handoff-error]'));await f.close();
 let finish;f=await mount(true,`?country=CN&play=${chosen.id}&lang=en`,()=>new Promise(r=>{finish=r}));assert(finish);
 await perform(()=>f.s.filters.onSelectCountry({code:'FR',nameEn:'France',nameRu:'Франция'}));await perform(()=>finish(chosen));assert.equal(f.s.plays.length,0);assert.equal(f.s.filters.selectedCountry.code,'FR');await f.close();
 console.log('PASS FIX71 unavailable exact UUID fails honestly without substituting another stream; late resolution cannot hijack a newer country selection.');
}finally{globalThis.fetch=savedFetch;delete globalThis.__cp;}
