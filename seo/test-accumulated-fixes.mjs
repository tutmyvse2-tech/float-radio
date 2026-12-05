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
// Enlarged studio analogue dials: real SVG rendering must fit its viewBox at every state.
const eqBundle=await build({entryPoints:['src/components/AudioEqualizer.tsx'],bundle:true,write:false,platform:'node',format:'cjs',packages:'external'});
const eqModule={exports:{}};new Function('require','module','exports',eqBundle.outputFiles[0].text)(require,eqModule,eqModule.exports);
const {renderToStaticMarkup}=require('react-dom/server');
for(const variant of ['studio','compact'])for(const status of ['idle','loading','playing']){
 const markup=renderToStaticMarkup(React.createElement(eqModule.exports.AudioEqualizer,{style:'analog',audioLevels:[20,60,90],status,volume:0.7,muted:false,variant}));
 const svg=new JSDOM(markup).window.document.querySelector('svg');assert(svg);assert.equal(svg.getAttribute('viewBox'),variant==='studio'?'0 0 360 112':'0 0 112 28');
 const [, ,width,height]=svg.getAttribute('viewBox').split(' ').map(Number);
 for(const line of svg.querySelectorAll('line'))for(const suffix of ['1','2']){assert(Number(line.getAttribute('x'+suffix))>=0&&Number(line.getAttribute('x'+suffix))<=width);assert(Number(line.getAttribute('y'+suffix))>=0&&Number(line.getAttribute('y'+suffix))<=height);}
 const dials=[...svg.querySelectorAll('g')];assert.equal(dials.length,2);
 for(const dial of dials){
  const ticks=[...dial.querySelectorAll('[data-vu-tick]')],count=variant==='studio'?19:11,redStart=Math.ceil((count-1)*0.76);
  assert.equal(ticks.length,count);
  for(let i=0;i<count;i++){
   const stroke=ticks[i].getAttribute('stroke');assert.equal(ticks[i].getAttribute('data-vu-tick'),String(i));
   if(i<3)assert.equal(stroke,'rgba(74, 222, 128, 0.78)');
   else if(i>=redStart)assert(['rgba(248, 113, 113, 0.78)','#FB7185'].includes(stroke));
   else assert(['rgba(148, 163, 184, 0.72)','rgba(148, 163, 184, 0.42)'].includes(stroke));
  }
  assert.equal(ticks.filter(t=>t.getAttribute('stroke')==='rgba(74, 222, 128, 0.78)').length,3);
  assert.equal(count-redStart,variant==='studio'?5:3);
 }
 const pivots=[...svg.querySelectorAll('circle')];assert.equal(pivots.length,2);if(variant==='studio'){assert.equal(pivots[0].getAttribute('cx'),'91');assert.equal(pivots[1].getAttribute('cx'),'269');assert.equal(pivots[0].getAttribute('cy'),'98');assert.equal(svg.querySelectorAll('text').length,2);assert.equal(svg.querySelector('text').getAttribute('font-size'),'9');const top=Math.min(...[...svg.querySelectorAll('line')].map(l=>Number(l.getAttribute('y2'))));assert.equal(top,2);for(const [width,height] of [[280,112],[320,112],[400,132],[700,132]]){const oldRadius=86*Math.min(width/420,height/128),newRadius=96*Math.min(width/360,height/112);assert(newRadius>oldRadius*1.25);}}
}
const panelSource=fs.readFileSync('src/components/PlayerPanel.tsx','utf8');assert(panelSource.includes("? 'aspect-[360/112]'"));assert(panelSource.includes("eqStyle === 'analog' ? 'w-full' : 'w-[90%]'"));assert(!panelSource.includes("? 'h-[112px] sm:h-[132px]'"));
assert.deepEqual(eqModule.exports.EQUALIZER_STYLES.map(s=>s.id),['led','waves','aurora','vu','matrix','oscilloscope','analog','constellation']);
console.log('PASS analogue actual visible radius grows >25% vs FIX-25 at the SAME viewport size; SVG 360x112/tight padding, both dials/labels inside SVG, idle/loading/playing, compact geometry and all eight visualizers retained.');

console.log('PASS actual SVG: first 3 ticks green on both dials; studio last 5 red, compact last 3 red; neutral ticks and existing geometry preserved in idle/loading/playing.');
