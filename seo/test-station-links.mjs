// FIX49: real link resolver and React subscription, no network/media/analytics.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { transformSync } from 'esbuild';
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { JSDOM } from 'jsdom';
const code = transformSync(fs.readFileSync('src/utils/stationSlug.ts', 'utf8'), {loader:'ts',format:'cjs'}).code;
const load = (fetch) => {
  const module = {exports:{}};
  vm.runInNewContext(code, {module, exports:module.exports, require:(id)=>{assert.equal(id,'react');return React;}, fetch});
  return module.exports;
};
const sportiva = {id:'dd641269-eb06-4b43-8c6e-e4f8882e8cbb', name:'Radio Sportiva'};
const known = {id:'960cf833-0601-11e8-ae97-52543be04c81', name:'A renamed station'};
const slug = 'somafm-groove-salad-128k-mp3-960cf833';
const map = {'960cf833':slug,'abcdef01':'accent-normalized-abcdef01-2'};
let resolve, requests=0;
const api = load((url,options)=>{requests++;assert.equal(url,'/_station-slugs.json');assert.equal(options.cache,'force-cache');return new Promise(r=>{resolve=r;});});
assert.equal(api.getStationSeoHref(sportiva),null);
assert.equal(api.getStationSeoHref(known),null); // Even builtin requires published mapping.
assert.equal(api.getStationSeoHref({id:'custom',name:'Example'}),null);
const dom = new JSDOM('<!doctype html><div id="root"></div>',{url:'https://float-radio.example/'});
Object.assign(globalThis,{window:dom.window,document:dom.window.document,IS_REACT_ACT_ENVIRONMENT:true});
const root = createRoot(document.querySelector('#root'));
function Consumer({en}) {
  api.useStationSlugMap();
  const href=api.getStationSeoHref(known,en);
  return React.createElement('div',{'data-lang':en?'en':'ru'},href?React.createElement('a',{href},'Page'):null,
    React.createElement('a',{href:api.getStationPlayHref(sportiva,en)},'Play'));
}
await act(async()=>root.render(React.createElement(React.StrictMode,null,React.createElement(Consumer,{en:false}),React.createElement(Consumer,{en:true}))));
assert.equal(document.querySelectorAll('a').length,2); // Play only until map arrives.
const shared=api.loadStationSlugMap();assert.equal(shared,api.loadStationSlugMap());
await act(async()=>{resolve({ok:true,json:async()=>map});await shared;});
assert.equal(requests,1);
assert.equal(document.querySelector('[data-lang="ru"] a').getAttribute('href'),`/station/${slug}/`);
assert.equal(document.querySelector('[data-lang="en"] a').getAttribute('href'),`/en/station/${slug}/`);
assert.equal(api.getStationSeoHref(sportiva),null);
assert.equal(api.getStationSeoHref(sportiva,true),null);
assert.equal(api.getStationSeoHref({...known,isCustom:true}),null);
assert.equal(api.getStationSeoHref({...known,m3u:true}),null);
assert.equal(api.getStationSeoHref({id:'',name:'Empty'}),null);
assert.equal(api.getStationSeoHref({id:'ABCDEF01-0000-0000-0000-000000000000',name:'Different name'}),'/station/accent-normalized-abcdef01-2/');
assert.equal(api.getStationSeoHref({id:'fallback',stationuuid:known.id,name:'Name'}),`/station/${slug}/`);
assert.equal(api.getStationPlayHref(sportiva),`/?play=${sportiva.id}&lang=ru`);
assert.equal(api.getStationPlayHref(sportiva,true),`/?play=${sportiva.id}&lang=en`);
assert.equal(api.getStationPlayHref({...sportiva,country:'it'}),`/?play=${sportiva.id}&lang=ru&country=IT`);
assert.equal(api.getStationPlayHref({...sportiva,country:'it'},true),`/?play=${sportiva.id}&lang=en&country=IT`);
await act(async()=>root.unmount());dom.window.close();
console.log('PASS delayed map updates both RU/EN consumers in StrictMode without clicks; one shared fetch; unknown stations have no invented pages; explicit playback language retained.');
for(const response of [
  ()=>Promise.reject(new Error('offline')),
  ()=>Promise.resolve({ok:false,json:()=>{throw Error('must not parse');}}),
  ()=>Promise.resolve({ok:true,json:async()=>{throw Error('bad JSON');}}),
  ...[null,[],42,'bad',{'960cf833':'../escape'},{'960cf833':'https://evil.example/'},{'960cf833':'a?x=1'},{'960cf833':'a#x'},{'__proto__':'bad'}].map(value=>()=>Promise.resolve({ok:true,json:async()=>value}))
]){
 const mod=load(response);await mod.loadStationSlugMap();assert.equal(mod.getStationSeoHref(known),null);assert.equal(mod.getStationSeoHref(sportiva),null);
}
const absent=load(undefined);await absent.loadStationSlugMap();assert.equal(absent.getStationSeoHref(known),null);
console.log('PASS network/HTTP/JSON failure, absent fetch, malformed or unsafe map fail closed.');
const publicMap=JSON.parse(fs.readFileSync('public/_station-slugs.json','utf8'));
const full=load(async()=>({ok:true,json:async()=>publicMap}));await full.loadStationSlugMap();
assert(!Object.hasOwn(publicMap,'dd641269'));
let count=0;
for(const [id,slug] of Object.entries(publicMap)){
 for(const en of [false,true]){
  const href=full.getStationSeoHref({id,name:'Name ignored'},en);
  assert.equal(href,`${en?'/en':''}/station/${slug}/`);
  assert(fs.existsSync(`public${href}index.html`),`Mapped page missing: ${href}`);count++;
 }
}
for(const file of ['src/components/StationList.tsx','src/components/FeaturedStations.tsx']){
 const text=fs.readFileSync(file,'utf8');assert(text.includes('useStationSlugMap();'));
 assert(text.includes('const stationHref = getStationSeoHref(st, isEn);'));
 assert(text.includes('{stationHref ? ('));assert(text.includes('getStationPlayHref(st, isEn)'));
}
console.log(`PASS all ${count} mapped RU/EN pages exist; both real card consumers subscribe and conditionally show page links; Sportiva absent from map.`);
