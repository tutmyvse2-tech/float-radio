import assert from 'node:assert/strict';
import fs from 'node:fs';
import { transform, build } from 'esbuild';
import { createRequire } from 'node:module';
import { JSDOM } from 'jsdom';
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
const require=createRequire(import.meta.url);
async function tsModule(path){const {code}=await transform(fs.readFileSync(path,'utf8'),{loader:'ts',format:'cjs'});const mod={exports:{}};new Function('require','module','exports',code)(require,mod,mod.exports);return mod.exports}
const {playerWindowLayout}=await tsModule('src/utils/playerWindowLayout.ts');
for(const bubble of [true,false])for(const size of [{availWidth:1440,availHeight:900},{availWidth:390,availHeight:640},{availWidth:1920,availHeight:1080,availLeft:-1920,availTop:100}]){
 const g=playerWindowLayout(bubble,size);assert(g.width<=(bubble?260:360));assert(g.height<=(bubble?250:740));assert.equal(g.top,(size.availTop||0)+12);assert(g.left>=(size.availLeft||0));assert(g.left+g.width<=(size.availLeft||0)+size.availWidth);
}
const {wrapCarouselPosition}=await tsModule('src/hooks/useLoopingCarousel.ts');
for(const middle of [1,2])for(let i=-200;i<200;i++){const x=i*371.25,y=wrapCarouselPosition(x,973.5,middle);assert(y>=973.5*middle&&y<973.5*(middle+1));assert(Math.abs((y-x)/973.5-Math.round((y-x)/973.5))<1e-8)}
const i18n=await tsModule('src/i18n/core.ts');for(const text of ['Результаты поиска "Radio Rodzina 92 FM"','Бесплатное интернет-радио с плавающим окном поверх других программ. Тысячи станций мира, без регистрации и рекламы в эфире.','Каталог станций — открытые данные','Сайт не хранит и не транслирует аудио: права принадлежат радиостанциям.'])assert(!/[а-яё]/i.test(i18n.translate(text)),text);
const {parseM3U}=await tsModule('src/services/m3uParser.ts');const playlist=parseM3U('\uFEFF#EXTM3U\n#EXTINF:-1,Тестовая станция\nhttps://radio.example/live.mp3\n');assert.equal(playlist.length,1);assert.equal(playlist[0].name,'Тестовая станция');
const compact=fs.readFileSync('src/components/BubbleClockOnly.tsx','utf8');assert(!/fetch|geolocation|bubbleWeather/.test(compact));assert(fs.readFileSync('src/components/PlayerPanel.tsx','utf8').includes('<BubbleClockOnly isEn={isEn} />'));
console.log('PASS compact/full window bounds + top-right policy, 800 fractional loop cases, EN footer/search strings, UTF-8 M3U, no weather/location in compact clock.');
const bundled=await build({entryPoints:['src/context/StationDetailsContext.tsx'],bundle:true,write:false,platform:'node',format:'cjs',packages:'external',plugins:[{name:'offline-details',setup(b){
 b.onResolve({filter:/^react$/},()=>({path:'react',external:true}));
 b.onResolve({filter:/\/RadioContext$/},()=>({path:'radio',namespace:'mock'}));b.onResolve({filter:/\/i18n$/},()=>({path:'i18n',namespace:'mock'}));b.onResolve({filter:/services\/radioApi$/},()=>({path:'api',namespace:'mock'}));
 b.onLoad({filter:/.*/,namespace:'mock'},({path})=>({contents:path==='radio'?`export const useRadio=()=>({playStation:s=>globalThis.__detailsPlays.push(s)});`:path==='i18n'?`export const useI18n=()=>({isEn:true});`:`export const isHttpsUrl=u=>u?.startsWith('https://');export const fetchStationByUuid=async()=>null;`}));
}}]});
const mod={exports:{}};new Function('require','module','exports',bundled.outputFiles[0].text)(require,mod,mod.exports);
const dom=new JSDOM('<div id="root"></div>',{url:'https://float-radio.com/?q=test&lang=en'});
Object.assign(globalThis,{window:dom.window,document:dom.window.document,location:dom.window.location,DOMParser:dom.window.DOMParser,IS_REACT_ACT_ENVIRONMENT:true,__detailsPlays:[]});
let requests=0;const oldFetch=globalThis.fetch;
globalThis.fetch=async()=>{requests++;return {ok:true,text:async()=>`<html><head><link rel="canonical" href="https://float-radio.com/en/station/test-12345678/"></head><body><main><p>Safe &amp; useful description<script>globalThis.injected=true</script><img onerror="globalThis.injected=true" src="bad"></p></main></body></html>`}};
const station={id:'12345678',name:'Test station',url:'https://radio.example/stream',country:'PL',countryName:'Польша',genre:'',favicon:'',bitrate:192};
function Harness(){const {open}=mod.exports.useStationDetails();return React.createElement('button',{onClick:()=>open(station,'/en/station/test-12345678/')},'Details')}
const root=createRoot(document.getElementById('root'));await act(async()=>root.render(React.createElement(mod.exports.StationDetailsProvider,null,React.createElement(Harness))));
const trigger=document.querySelector('button');trigger.focus();await act(async()=>trigger.click());
assert(document.querySelector('[role="dialog"]'));assert.equal(requests,1);assert.equal(globalThis.__detailsPlays.length,0);assert.equal(location.search,'?q=test&lang=en');assert(!document.querySelector('[role="dialog"] script'));assert(!document.querySelector('[role="dialog"] img'));assert(!globalThis.injected);
await act(async()=>[...document.querySelectorAll('[role="dialog"] button')].find(b=>b.textContent==='Listen to this station').click());assert.equal(globalThis.__detailsPlays.length,1);assert.equal(globalThis.__detailsPlays[0].id,station.id);
await act(async()=>document.querySelector('[role="dialog"]').dispatchEvent(new dom.window.KeyboardEvent('keydown',{key:'Escape',bubbles:true})));assert(!document.querySelector('[role="dialog"]'));assert.equal(document.activeElement,trigger);assert.equal(location.search,'?q=test&lang=en');
await act(async()=>root.unmount());globalThis.fetch=oldFetch;delete globalThis.__detailsPlays;dom.window.close();
console.log('PASS real details dialog: normal open without play/navigation, text-only HTML, explicit play only, Escape close and focus restoration.');
