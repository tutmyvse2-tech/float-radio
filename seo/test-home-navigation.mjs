// Offline regression: mount the real App + Header with isolated catalog/audio services.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { build, transform } from 'esbuild';
import { JSDOM } from 'jsdom';
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
const require = createRequire(import.meta.url);
const appSource = fs.readFileSync('src/App.tsx', 'utf8');
const headerSource = fs.readFileSync('src/components/Header.tsx', 'utf8');
assert.equal((headerSource.match(/onClick=\{onHome \?\?/g) || []).length, 2, 'Logo and Home must share the reset callback');
assert(appSource.includes('onHome={handleHome}'));
const { code } = await transform(fs.readFileSync('src/utils/featuredStyleOrder.ts','utf8'), { loader:'ts', format:'cjs' });
const orderModule = { exports:{} };
new Function('module','exports',code)(orderModule,orderModule.exports);
const featured = fs.readFileSync('src/components/FeaturedStations.tsx','utf8');
const ids = [...featured.matchAll(/id: '(featured-[^']+)'/g)].map(m=>m[1]);
const tags = [...featured.matchAll(/tag: '([^']+)'/g)].map(m=>m[1]);
const slugs = JSON.parse(fs.readFileSync('src/data/styleLinks.json','utf8')).map(s=>s.slug);
assert.equal(ids.length,35); assert.equal(new Set(ids).size,35);
assert.deepEqual(tags.map(t=>t==='hip hop'?'hip-hop':t),slugs);
const pool=ids.map(id=>({id})), oldOrder=ids.slice(0,18).reverse();
const reconcile=orderModule.exports.reconcileFeaturedStyleOrder;
assert.deepEqual(reconcile(pool,oldOrder).map(s=>s.id),[...oldOrder,...ids.slice(18)]);
assert.deepEqual(reconcile(pool,[oldOrder[0],oldOrder[0],'removed',null]).map(s=>s.id),[oldOrder[0],...ids.filter(id=>id!==oldOrder[0])]);
assert.deepEqual(reconcile(pool,{}).map(s=>s.id),ids);
console.log('PASS 35 unique cards/tags, legacy hip-hop alias, saved 18-card order migration, malformed/duplicate IDs.');
const mockSources = {
 context: `import React from 'react'; export const RadioProvider=({children})=>{React.useEffect(()=>{globalThis.__homeTest.mounts++;return()=>globalThis.__homeTest.unmounts++},[]);return children};export const useRadio=()=>globalThis.__homeTest.radio;`,
 i18n: `export const I18nProvider=({children})=>children;export const useI18n=()=>({t:s=>s,isEn:globalThis.__homeTest.en,lang:globalThis.__homeTest.en?'en':'ru'});`,
 api: `export const fetchCountries=async()=>[];export const fetchTopGenres=async()=>[];export const fetchStationByUuid=async()=>null;export const getCachedStreamStatus=url=>globalThis.__homeTest.cached[url];export const recordStreamPlaybackSuccess=url=>{globalThis.__homeTest.cached[url]='ok';globalThis.__homeTest.playbackSuccesses.push(url)};export const searchStations=async p=>{globalThis.__homeTest.requests.push(p);return []};export const verifyStationsProgressive=async()=>{globalThis.__homeTest.bulkVerifies++;return {verified:[],statusMap:{}}};export const probeAudioStreamCached=async url=>{globalThis.__homeTest.probes.push(url);globalThis.__homeTest.cached[url]='ok';return true};export const isHttpsUrl=u=>u?.startsWith('https://');`,
 analytics:'export const trackGoal=()=>{};',
 m3u:'export const downloadM3U=()=>{};',
 install:'export const isMobileBrowser=()=>false;'
};
const bundle=await build({entryPoints:['src/App.tsx'],bundle:true,write:false,platform:'node',format:'cjs',packages:'external',plugins:[{name:'offline-home',setup(b){
 b.onResolve({filter:/^react$/},()=>({path:'react',external:true}));
 b.onResolve({filter:/(?:context\/|\.\/)RadioContext$/},()=>({path:'context',namespace:'mock'}));
 b.onResolve({filter:/\/i18n$/},()=>({path:'i18n',namespace:'mock'}));
 b.onResolve({filter:/services\/radioApi$/},()=>({path:'api',namespace:'mock'}));
 b.onResolve({filter:/services\/analytics$/},()=>({path:'analytics',namespace:'mock'}));
 b.onResolve({filter:/services\/m3uParser$/},()=>({path:'m3u',namespace:'mock'}));
 b.onResolve({filter:/services\/appInstall$/},()=>({path:'install',namespace:'mock'}));
 b.onResolve({filter:/\/MobileInstallButton$/},()=>({path:'MobileInstallButton',namespace:'child'}));
 b.onResolve({filter:/\/(components|i18n)\/[^/]+$/},args=>{
   const name=args.path.split('/').pop();
   if(name==='Header'||name==='core')return;
   return {path:name,namespace:'child'};
 });
 b.onLoad({filter:/.*/,namespace:'mock'},args=>({contents:mockSources[args.path]}));
   b.onLoad({filter:/.*/,namespace:'child'},({path:name})=>({contents:name==='SearchAndFilters'?`export const SearchAndFilters=p=>{globalThis.__homeTest.filters=p;return null};`:name==='StationList'?`export const StationList=p=>{globalThis.__homeTest.list=p;return null};`:name==='FeaturedStations'?`import React from 'react';export const FeaturedStations=()=>React.createElement('div',{'data-featured':'35'});`:name==='ErrorBoundary'?`export const ErrorBoundary=({children})=>children;`:`export const ${name}=()=>null;`}));
}}]});
const mod={exports:{}};new Function('require','module','exports',bundle.outputFiles[0].text)(require,mod,mod.exports);
const noop=()=>{};
for(const [query,en] of [['?genre=jazz&lang=en',true],['?q=radio&country=US&genre=rock',false]]){
 const dom=new JSDOM('<div id="root"></div>',{url:'https://float-radio.com/'+query});
 Object.defineProperty(dom.window.document,'hidden',{value:false,configurable:true});
 Object.defineProperty(dom.window.document,'visibilityState',{value:'visible',configurable:true});
 Object.assign(globalThis,{window:dom.window,document:dom.window.document,localStorage:dom.window.localStorage,IS_REACT_ACT_ENVIRONMENT:true});
 let scrolls=0;dom.window.HTMLElement.prototype.scrollTo=function(){scrolls++;this.scrollTop=0};
 const state=globalThis.__homeTest={en,requests:[],mounts:0,unmounts:0,bulkVerifies:0,probes:[],playbackSuccesses:[],cached:{},radio:{favorites:[],history:[],m3uStations:[],customStations:[],setActiveQueue:noop,theme:'dark',status:'playing',currentStation:{url:'https://audio.test/currently-playing'},volume:.5,playStation:()=>assert.fail('Home must not restart playback')}};
 const root=createRoot(document.getElementById('root'));
 await act(async()=>root.render(React.createElement(mod.exports.default)));
 await act(async()=>new Promise(r=>setTimeout(r,15)));
 assert.equal(state.filters.selectedGenre,en?'jazz':'rock');
 assert(!document.querySelector('[data-featured]'));
 assert.deepEqual(state.playbackSuccesses,['https://audio.test/currently-playing'],'A confirmed real playback replaces stale diagnostic failure with success');
 assert.equal(state.cached['https://audio.test/currently-playing'],'ok');
 const providerMounts=state.mounts;
 await act(async()=>root.render(React.createElement(mod.exports.default)));
 const catalogueProbe={stationuuid:'visible-1',url:'https://stream.test/live',name:'Visible station'};
 await act(async()=>state.list.onProbeStation(catalogueProbe));
 await act(async()=>new Promise(r=>setTimeout(r,0)));
 assert.deepEqual(state.probes,['https://stream.test/live'],'Visible catalogue row starts one ordinary cached probe');
 assert.equal(state.bulkVerifies,0,'Catalogue mount does not launch the old batch verifier');
 await act(async()=>state.list.onProbeStation(catalogueProbe));
 assert.equal(state.probes.length,1,'Repeated visible-row events reuse in-flight/cache status');
 assert.equal(state.list.streamStatuses['https://stream.test/live'],'ok');
 assert.equal(state.cached['https://stream.test/live'],'ok');
 await act(async()=>state.list.onProbeStation(catalogueProbe));
 assert.equal(state.probes.length,1,'Fresh cached station status is reused on remount');
 assert.equal(state.list.streamStatuses['https://stream.test/live'],'ok');
 async function home(usePill=false){
   const before=state.requests.length;
   const logo=usePill ? document.querySelector('header nav button') : [...document.querySelectorAll('header button')].find(b=>b.textContent.includes('Float'));
   assert(logo,'Real logo button exists');
   await act(async()=>logo.dispatchEvent(new dom.window.MouseEvent('click',{bubbles:true})));
   await act(async()=>new Promise(r=>setTimeout(r,340)));
   assert.equal(state.requests.length,before+1,'Exactly one unfiltered request');
   const request=state.requests.at(-1);assert.equal(request.name,undefined);assert.equal(request.countrycode,undefined);assert.equal(request.tag,undefined);assert.equal(request.offset,0);
   assert.equal(state.filters.searchQuery,'');assert.equal(state.filters.selectedCountry,null);assert.equal(state.filters.selectedGenre,'');assert.equal(state.filters.sourceTab,'all');
   assert(document.querySelector('[data-featured="35"]'));
   assert.equal(window.location.pathname+window.location.search,en?'/en/':'/');
   assert.equal(state.mounts,providerMounts);assert.equal(state.unmounts,0);
 }
 await home();
 await act(async()=>state.filters.onSelectSourceTab('favorites'));
 await home(true);
 await home(); // Already-home clicks must not poison the next search effect.
 const before=state.requests.length;
 await act(async()=>state.filters.onSearchChange('new search'));
 await act(async()=>new Promise(r=>setTimeout(r,340)));
 assert.equal(state.requests.length,before+1);
 assert(scrolls>=3);
 await act(async()=>root.unmount());dom.window.close();
 console.log(`PASS real App/Header logo: ${en?'EN jazz':'RU query+country+genre'} → clean home; favourites, repeated home, next search, one request/reset, audio provider retained.`);
}
delete globalThis.__homeTest;
// Render the actual carousel too: all new artwork, saved order, and RU/EN subtitles.
const { renderToStaticMarkup }=await import('react-dom/server');
const featureBundle=await build({entryPoints:['src/components/FeaturedStations.tsx'],bundle:true,write:false,platform:'node',format:'cjs',packages:'external',plugins:[{name:'offline-carousel',setup(b){
 b.onResolve({filter:/^react$/},()=>({path:'react',external:true}));
 b.onResolve({filter:/(?:context\/|\.\/)RadioContext$/},()=>({path:'context',namespace:'mock'}));
 b.onResolve({filter:/\/i18n$/},()=>({path:'i18n',namespace:'mock'}));
 b.onResolve({filter:/services\/radioApi$/},()=>({path:'api',namespace:'mock'}));
 b.onLoad({filter:/.*/,namespace:'mock'},args=>({contents:args.path==='api'?`export const fetchStationByUuid=async()=>null;export const isHttpsUrl=u=>u?.startsWith('https://');export const fetchVerifiedStationsByGenre=async()=>{throw Error('SSR must not fetch stations')};`:mockSources[args.path]}));
}}]});
const dom=new JSDOM('',{url:'https://float-radio.com/'});
Object.assign(globalThis,{window:dom.window,document:dom.window.document,localStorage:dom.window.localStorage});
localStorage.setItem('float_featured_styles_order_v2',JSON.stringify(oldOrder));
const featureModule={exports:{}};new Function('require','module','exports',featureBundle.outputFiles[0].text)(require,featureModule,featureModule.exports);
const artwork=JSON.parse(fs.readFileSync('src/data/styleArtwork.json','utf8'));
const styleLinks=JSON.parse(fs.readFileSync('src/data/styleLinks.json','utf8'));
for(const en of [false,true]){
 globalThis.__homeTest={en,radio:{status:'playing',currentStation:null}};
 const html=renderToStaticMarkup(React.createElement(featureModule.exports.FeaturedStations,{onSeeAll(){}}));
 const rendered=new JSDOM(html),cards=[...rendered.window.document.querySelectorAll('[data-style-id][data-loop-copy="1"]')];
 assert.equal(cards.length,35);
 assert.deepEqual(cards.map(card=>card.dataset.styleId),[...oldOrder,...ids.slice(18)]);
 for(const [i,id] of ids.entries()){
   const card=cards.find(c=>c.dataset.styleId===id);
   assert.equal(card.querySelector('img'),null,'SSR must not eagerly insert offscreen artwork');
   assert.equal(card.dataset.artworkKey,`1-${id}`);
   assert(artwork[slugs[i]],'Every genre keeps its original artwork mapping');
   if(i>=18)assert(card.textContent.includes(en?styleLinks[i].labelEn:styleLinks[i].label));
 }
 rendered.window.close();console.log(`PASS real ${en?'EN':'RU'} carousel SSR: 35 cards with deferred artwork, all 17 new subtitles, persisted legacy ordering.`);
}
dom.window.close();delete globalThis.__homeTest;
