// Real App/Footer/CountryDetails, isolated catalogue/media, no network/provider calls.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createRequire} from 'node:module';
import {build} from 'esbuild';
import {JSDOM} from 'jsdom';
import React,{act} from 'react';
import {createRoot} from 'react-dom/client';
const require=createRequire(import.meta.url);
const translatedCountries = Object.keys(JSON.parse(fs.readFileSync('seo/texts.en.json', 'utf8')).countries);
const mocks={
 context:`import React from 'react';export const RadioProvider=({children})=>{React.useEffect(()=>{globalThis.__country.mounts++;return()=>globalThis.__country.unmounts++},[]);return children};export const useRadio=()=>globalThis.__country.radio;`,
 i18n:`export const I18nProvider=({children})=>children;export const useI18n=()=>({t:s=>s,isEn:globalThis.__country.en,lang:globalThis.__country.en?'en':'ru'});`,
 api:`export const fetchCountries=async()=>[];export const fetchTopGenres=async()=>[];export const fetchStationByUuid=async()=>null;export const getCachedStreamStatus=()=>undefined;export const recordStreamPlaybackSuccess=()=>{};export const searchStations=async p=>{globalThis.__country.requests.push(p);return []};export const verifyStationsProgressive=async()=>({verified:[],statusMap:{}});export const probeAudioStreamCached=async()=>true;export const isHttpsUrl=u=>u?.startsWith('https://');`,
 analytics:'export const trackGoal=()=>{};',m3u:'export const downloadM3U=()=>{};',install:'export const isMobileBrowser=()=>false;'
};
const bundle=await build({entryPoints:['src/App.tsx'],bundle:true,write:false,platform:'node',format:'cjs',packages:'external',plugins:[{name:'offline-countries',setup(b){
 b.onResolve({filter:/^react$/},()=>({path:'react',external:true}));
 b.onResolve({filter:/(?:context\/|\.\/)RadioContext$/},()=>({path:'context',namespace:'mock'}));
 b.onResolve({filter:/\/i18n$/},()=>({path:'i18n',namespace:'mock'}));
 for(const [file,name] of [['radioApi','api'],['analytics','analytics'],['m3uParser','m3u'],['appInstall','install']])b.onResolve({filter:new RegExp('services/'+file+'$')},()=>({path:name,namespace:'mock'}));
 b.onResolve({filter:/\/(components|i18n)\/[^/]+$/},args=>{const name=args.path.split('/').pop();if(['SiteFooter','CountryDetails','core'].includes(name))return;return {path:name,namespace:'child'};});
 b.onLoad({filter:/.*/,namespace:'mock'},args=>({contents:mocks[args.path]}));
 b.onLoad({filter:/.*/,namespace:'child'},({path:name})=>({contents:name==='SearchAndFilters'?`export const SearchAndFilters=p=>{globalThis.__country.filters=p;return null};`:name==='ErrorBoundary'?`export const ErrorBoundary=({children})=>children;`:`export const ${name}=()=>null;`}));
}}]});
const mod={exports:{}};new Function('require','module','exports',bundle.outputFiles[0].text)(require,mod,mod.exports);
const originalFetch=globalThis.fetch;
try{for(const en of [false,true]){
 const dom=new JSDOM('<div id="root"></div>',{url:'https://float-radio.com/'+(en?'?lang=en':'')});
 Object.assign(globalThis,{window:dom.window,document:dom.window.document,location:dom.window.location,localStorage:dom.window.localStorage,DOMParser:dom.window.DOMParser,IS_REACT_ACT_ENVIRONMENT:true,requestAnimationFrame:cb=>{cb();return 1;}});
 const noop=()=>{};const state=globalThis.__country={en,requests:[],mounts:0,unmounts:0,radio:{favorites:[],history:[],m3uStations:[],customStations:[],setActiveQueue:noop,theme:'dark',status:'playing',volume:.5,currentStation:{name:'Still playing',url:'https://audio.test/live'},playStation:()=>assert.fail('Country must not change playback')}};
 let badCanonical=false,unavailable=false;const fetches=[];
 globalThis.fetch=async href=>{assert(/^\/(?:en\/)?country\/[a-z]{2}\/$/.test(href));fetches.push(href);return new Response(unavailable?'missing':`<link rel="canonical" href="https://float-radio.com${badCanonical?'/wrong/':href.replace(/\/$/,'')}"><main><section class="prose"><p>Existing country description ${href}</p><p>&lt;img src=x onerror=alert(1)&gt;</p></section></main>`,{status:unavailable?404:200});};
 const root=createRoot(document.getElementById('root'));await act(async()=>root.render(React.createElement(mod.exports.default)));await act(async()=>new Promise(r=>setTimeout(r,20)));
 const originalUrl=location.href,links=[...document.querySelectorAll('[data-footer-country]')];assert.equal(links.length,99);const initialRequests=state.requests.length;
 // Observe the React handler's decision without permitting JSDOM's unsupported navigation.
 let prevented;document.addEventListener('click',e=>{prevented=e.defaultPrevented;e.preventDefault();});
 for(const key of ['ctrlKey','metaKey','shiftKey','altKey']){await act(async()=>links[0].dispatchEvent(new dom.window.MouseEvent('click',{bubbles:true,cancelable:true,[key]:true})));assert.equal(prevented,false);assert.equal(document.querySelector('[data-country-details]'),null);}
 for(const link of links){
  const code=link.dataset.footerCountry;assert.equal(link.getAttribute('href'),`${en&&translatedCountries.includes(code)?'/en':''}/country/${code}/`);
  link.focus();await act(async()=>link.dispatchEvent(new dom.window.MouseEvent('click',{bubbles:true,cancelable:true})));await act(async()=>new Promise(r=>setTimeout(r,0)));
  assert.equal(prevented,true);const dialog=document.querySelector('[data-country-details]');assert(dialog);assert(dialog.textContent.includes('Existing country description'));assert.equal(dialog.querySelector('img'),null);assert(document.querySelector('.radio-app-viewport').hasAttribute('inert'));assert.equal(location.href,originalUrl);assert.equal(state.mounts,1);assert.equal(state.unmounts,0);assert.equal(state.requests.length,initialRequests);
  const close=dialog.querySelector('button');await act(async()=>close.dispatchEvent(new dom.window.MouseEvent('click',{bubbles:true})));assert.equal(document.querySelector('[data-country-details]'),null);assert.equal(document.activeElement,link);
 }
 // Canonical mismatch and HTTP failure show a safe error without navigation/audio changes.
 for(const kind of ['canonical','http']){badCanonical=kind==='canonical';unavailable=kind==='http';await act(async()=>links[0].dispatchEvent(new dom.window.MouseEvent('click',{bubbles:true,cancelable:true})));await act(async()=>new Promise(r=>setTimeout(r,0)));assert(document.querySelector('[data-country-details] [role=status]'));assert(!document.querySelector('[data-country-details]').textContent.includes('Existing country description'));await act(async()=>document.querySelector('[data-country-details]').dispatchEvent(new dom.window.KeyboardEvent('keydown',{key:'Escape',bubbles:true})));assert.equal(document.querySelector('[data-country-details]'),null);}
 badCanonical=false;unavailable=false;
 await act(async()=>links[2].dispatchEvent(new dom.window.MouseEvent('click',{bubbles:true,cancelable:true})));await act(async()=>new Promise(r=>setTimeout(r,0)));
 const button=[...document.querySelectorAll('[data-country-details] button')].find(b=>/Все станции этой страны|All stations in this country/.test(b.textContent));assert(button);await act(async()=>button.dispatchEvent(new dom.window.MouseEvent('click',{bubbles:true})));assert.equal(document.querySelector('[data-country-details]'),null);assert.equal(state.filters.selectedCountry.code,'DE');assert.equal(state.mounts,1);assert.equal(state.unmounts,0);assert.equal(state.radio.status,'playing');assert.equal(state.radio.currentStation.url,'https://audio.test/live');assert(state.requests.some(r=>r.countrycode==='DE'));
 await act(async()=>root.unmount());dom.window.close();console.log(`PASS ${en?'EN':'RU'} country navigation: all 99 footer links, existing text-only descriptions, correct EN/RU fallback URLs, native modified clicks, focus/inert/Escape, safe load/canonical failures, explicit catalogue filter, audio provider retained.`);
}}finally{globalThis.fetch=originalFetch;delete globalThis.__country;}
