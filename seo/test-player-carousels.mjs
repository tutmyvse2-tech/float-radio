// Offline: real locale data + looping hook; no media/provider/network calls.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createRequire} from 'node:module';
import {build,transform} from 'esbuild';
import React,{act,useState} from 'react';
import {createRoot} from 'react-dom/client';
import {JSDOM} from 'jsdom';
const require=createRequire(import.meta.url);
async function load(file,options={}){const bundle=await build({entryPoints:[file],bundle:true,write:false,platform:'node',format:'cjs',packages:'external',...options});const mod={exports:{}};new Function('require','module','exports',bundle.outputFiles[0].text)(require,mod,mod.exports);return mod.exports;}
const {PLAYER_MOODS}=await load('src/data/playerMoods.ts',{loader:{'.webp':'empty'}}),{translate}=await load('src/i18n/core.ts'),{EQUALIZER_STYLES}=await load('src/components/AudioEqualizer.tsx');
assert.equal(PLAYER_MOODS.length,6);assert.equal(EQUALIZER_STYLES.length,8);
for(const mood of PLAYER_MOODS)for(const key of ['label','vibe']){assert(/[А-Яа-яЁё]/.test(mood[key]));assert(!/[А-Яа-яЁё]/.test(translate(mood[key])));assert.notEqual(translate(mood[key]),mood[key]);}
for(const eq of EQUALIZER_STYLES)for(const key of ['label','description'])assert(!/[А-Яа-яЁё]/.test(translate(eq[key])));
assert.equal(translate('Фон плеера'),'Player background');
const source=fs.readFileSync('src/components/PlayerPanel.tsx','utf8');for(const leaf of ['activeMood.label','activeMood.vibe','mood.label','mood.vibe','activeEqMeta.label','activeEqMeta.description','opt.label','opt.description'])assert(source.includes('{t('+leaf+')}'));
assert(!source.includes('scrollIntoView('));assert(source.includes('data-loop-carousel="moods"'));assert(!source.includes(['snap','mandatory'].join('-')));
const {useLoopingCarousel,wrapCarouselPosition}=await load('src/hooks/useLoopingCarousel.ts');
for(const span of [1,22.125,973.5,12345.75])for(const middle of [1,2])for(let i=-200;i<200;i++){const x=i*371.25,y=wrapCarouselPosition(x,span,middle);assert(y>=span*middle&&y<span*(middle+1));assert(Math.abs((y-x)/span-Math.round((y-x)/span))<1e-7);}
const dom=new JSDOM('<div id="root"></div>',{url:'https://carousel.test/'});Object.assign(globalThis,{window:dom.window,document:dom.window.document,IS_REACT_ACT_ENVIRONMENT:true});
Object.defineProperty(dom.window.HTMLElement.prototype,'offsetLeft',{get(){return Number(this.dataset.loopCopy||0)*1000}});
dom.window.HTMLElement.prototype.scrollTo=function({left,behavior}){assert.equal(behavior,'instant');this.scrollLeft=left;};
let state;
function Test(){const [open,setOpen]=useState(false),[language,setLanguage]=useState('ru');const carousel=useLoopingCarousel(`${open}-${language}`,2,true);state={...carousel,setOpen,setLanguage};return open?React.createElement('div',{ref:carousel.ref},[0,1,2,3,4].map(copy=>React.createElement('button',{'data-loop-copy':copy,key:copy},'item'))):null;}
const root=createRoot(document.getElementById('root'));await act(async()=>root.render(React.createElement(Test)));assert.equal(state.ref.current,null);
for(let reopen=0;reopen<3;reopen++){
 await act(async()=>state.setOpen(true));const el=state.ref.current;assert.equal(el.scrollLeft,2000);
 for(const delta of [144,-144,50000,-99999,180,-180,1.25]){await act(async()=>state.scrollBy(delta));assert(el.scrollLeft>=2000&&el.scrollLeft<3000);}
 const wheel=new dom.window.WheelEvent('wheel',{deltaY:9000,cancelable:true});el.dispatchEvent(wheel);assert(wheel.defaultPrevented);assert(el.scrollLeft>=2000&&el.scrollLeft<3000);
 const zoom=new dom.window.WheelEvent('wheel',{deltaY:100,ctrlKey:true,cancelable:true});el.dispatchEvent(zoom);assert(!zoom.defaultPrevented);
 await act(async()=>state.setLanguage(reopen%2?'ru':'en'));assert(el.scrollLeft>=2000&&el.scrollLeft<3000);
 await act(async()=>state.setOpen(false));
}
await act(async()=>root.unmount());dom.window.close();
console.log('PASS player carousels: 6 mood names/descriptions and 8 EQ labels/descriptions translated from source RU at render time; 3200 fractional wrap cases, huge deltas, instant wraps, delayed mount/reopen/language changes, wheel capture without page scroll, pinch zoom untouched.');
