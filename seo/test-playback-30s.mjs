// Real analytics/progress observer and real RadioProvider, deterministic media/time.
// No real streams, analytics requests, providers or production writes.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {createRequire} from 'node:module';
import {build, transformSync} from 'esbuild';
import {JSDOM} from 'jsdom';
import React, {act} from 'react';
import {createRoot} from 'react-dom/client';
const require = createRequire(import.meta.url);
const load = (file, globals={}) => {
  const module={exports:{}};
  vm.runInNewContext(transformSync(fs.readFileSync(file,'utf8'),{loader:'ts',format:'cjs',target:'es2022'}).code,
    {module,exports:module.exports,...globals});
  return module.exports;
};
const {observePlayback30s} = load('src/services/playback30s.ts');
let consent=true, calls=[];
const win={FloatPrivacy:{granted:()=>consent},ym:(...args)=>calls.push(args)};
const {trackGoal,YM_COUNTER_ID}=load('src/services/analytics.ts',{window:win});
class Media extends EventTarget {
  src='https://audio.example/a'; currentSrc=this.src; currentTime=0; readyState=4;
  playbackRate=1; paused=true; ended=false; error=null; seeking=false;
  emit(name){this.dispatchEvent(new Event(name));}
}
function fixture(report=()=>trackGoal('playback_30s'),isAllowed=()=>consent) {
  consent=true;calls=[];let wall=0;const audio=new Media();
  const stop=observePlayback30s(audio,report,isAllowed,()=>wall);
  const start=()=>{audio.paused=false;audio.emit('play');audio.emit('playing');};
  const progress=(seconds,step=1)=>{for(let remaining=seconds;remaining>1e-8;){const dt=Math.min(step,remaining);wall+=dt*1000;audio.currentTime+=dt*audio.playbackRate;audio.emit('timeupdate');remaining-=dt;}};
  const pause=()=>{audio.paused=true;audio.emit('pause');};
  const gap=(seconds,media=0)=>{wall+=seconds*1000;audio.currentTime+=media;audio.emit('timeupdate');};
  const select=source=>{audio.src=source;audio.currentSrc=source;audio.currentTime=0;audio.paused=true;audio.emit('emptied');audio.emit('loadstart');};
  return {audio,start,progress,pause,gap,select,stop,setWall:value=>{wall=value;},get wall(){return wall;}};
}
let e=fixture();e.start();e.progress(29);assert.equal(calls.length,0);e.progress(1);assert.equal(calls.length,1);
assert.deepEqual(calls[0],[YM_COUNTER_ID,'reachGoal','playback_30s']);
e.progress(40);e.pause();e.start();e.progress(40);assert.equal(calls.length,1);e.stop();
console.log('PASS threshold30, not29; one report per source session despite continued playback/pause/resume.');

e=fixture();e.start();e.progress(20);e.pause();e.gap(120);assert.equal(calls.length,0);e.start();e.progress(9);assert.equal(calls.length,0);e.progress(1);assert.equal(calls.length,1);e.stop();
e=fixture();e.start();e.progress(20);e.audio.readyState=2;e.audio.emit('waiting');e.gap(120);e.audio.readyState=4;e.audio.emit('playing');e.progress(10);assert.equal(calls.length,1);e.stop();
console.log('PASS20 + pause +10;20 + waiting +10; paused/buffering wall time excluded.');

e=fixture();e.start();e.progress(20);e.select('https://audio.example/b');e.start();e.progress(10);assert.equal(calls.length,0);e.progress(20);assert.equal(calls.length,1);
e.select('https://audio.example/a');e.start();e.progress(29);assert.equal(calls.length,1);e.progress(1);assert.equal(calls.length,2);e.stop();
e=fixture();e.start();e.progress(20);e.select('https://audio.example/b');e.audio.error={};e.audio.emit('error');e.audio.error=null;e.select('https://audio.example/a');e.start();e.progress(10);assert.equal(calls.length,0);e.progress(20);assert.equal(calls.length,1);e.stop();
console.log('PASS source change resets, returning source starts fresh, even if intermediate source failed.');

e=fixture();e.start();e.progress(20);e.gap(60,60);assert.equal(calls.length,0);e.progress(9);assert.equal(calls.length,0);e.progress(1);assert.equal(calls.length,1);e.stop();
e=fixture();e.start();e.gap(30);assert.equal(calls.length,0);e.progress(30);assert.equal(calls.length,1);e.stop();
e=fixture();e.start();for(let i=0;i<8;i++)e.gap(5.001,5.001);assert.equal(calls.length,0);e.progress(30);assert.equal(calls.length,1);e.stop();
console.log('PASS media must advance; long/suspended gaps over5s are discarded, not backfilled.');

e=fixture();e.start();e.progress(10);e.audio.seeking=true;e.audio.emit('seeking');e.gap(1,80);e.audio.seeking=false;e.audio.emit('seeked');e.audio.emit('playing');e.progress(19);assert.equal(calls.length,0);e.progress(1);assert.equal(calls.length,1);e.stop();
e=fixture();e.start();e.progress(20);e.gap(1,100);assert.equal(calls.length,0);e.progress(10);assert.equal(calls.length,1);e.stop();
e=fixture();e.start();e.progress(20);e.audio.currentTime=1;e.gap(1);e.progress(10);assert.equal(calls.length,1);e.stop();
console.log('PASS explicit seeks, implausible forward jumps and backward media discontinuities do not count as progress.');

e=fixture();e.start();e.progress(20);e.audio.emit('stalled');e.progress(10);assert.equal(calls.length,1);e.stop();
e=fixture();e.start();e.progress(20);e.audio.playbackRate=2;e.audio.emit('ratechange');e.audio.emit('timeupdate');e.progress(4);assert.equal(calls.length,0);e.progress(1);assert.equal(calls.length,1);e.stop();
e=fixture();e.start();e.progress(20);e.audio.currentTime+=.5;e.setWall(e.wall+500);e.pause();e.start();e.progress(9.5,.5);assert.equal(calls.length,1);e.stop();
console.log('PASS buffered progress during network stalled, rate-change re-anchor, valid fractional pause tail.');

e=fixture();consent=false;e.start();e.progress(40);assert.equal(calls.length,0);consent=true;e.audio.emit('timeupdate');e.progress(29);assert.equal(calls.length,0);e.progress(1);assert.equal(calls.length,1);e.stop();
e=fixture();e.start();e.progress(20);consent=false;e.progress(1);consent=true;e.audio.emit('timeupdate');e.progress(29);assert.equal(calls.length,0);e.progress(1);assert.equal(calls.length,1);consent=false;e.progress(1);consent=true;e.audio.emit('timeupdate');e.progress(40);assert.equal(calls.length,1);e.stop();
e=fixture(undefined,()=>{throw Error('privacy unavailable');});e.start();e.progress(40);assert.equal(calls.length,0);e.stop();
console.log('PASS no pre-consent progress, opt-out clears incomplete progress, permission errors fail closed, reported session never repeats.');

let reports=0;e=fixture(()=>{reports++;throw Error('analytics blocked');});e.start();assert.doesNotThrow(()=>e.progress(40));e.progress(40);assert.equal(reports,1);e.stop();
e=fixture();win.ym=undefined;e.start();e.progress(30);win.ym=(...args)=>calls.push(args);e.progress(30);assert.equal(calls.length,0);e.stop();
e=fixture();e.start();e.progress(20);e.stop();e.stop();e.progress(60);e.start();e.progress(40);assert.equal(calls.length,0);
e=fixture();e.start();e.progress(10);e.audio.error={};e.audio.emit('error');e.progress(100);assert.equal(calls.length,0);e.stop();
console.log('PASS missing/throwing analytics, errors and cleanup; no repeat reports or audio control side effects.');

e=fixture();e.progress(40);assert.equal(calls.length,0);e.audio.paused=false;e.audio.emit('play');e.progress(40);assert.equal(calls.length,0);e.stop();
e=fixture();e.start();e.progress(30,5);assert.equal(calls.length,1);e.stop();
for(const invalid of [NaN,Infinity]){e=fixture();e.start();e.setWall(invalid);e.audio.currentTime=40;e.audio.emit('timeupdate');assert.equal(calls.length,0);e.stop();}
e=fixture();e.start();e.progress(20);e.audio.playbackRate=0;e.progress(40);assert.equal(calls.length,0);e.stop();
e=fixture();e.start();e.progress(20);e.select('');e.audio.paused=false;e.audio.emit('playing');e.progress(40);assert.equal(calls.length,0);e.stop();
console.log('PASS no time without actual playing,5-second boundary, invalid clocks/rate and empty source fail closed.');

calls=[];consent=true;
for(const goal of ['play','playback_started','playback_30s','favorite','search','share'])trackGoal(goal,{station_id:'private',stream:'secret'});
trackGoal('arbitrary');assert.equal(calls.length,6);assert(calls.every(a=>a.length===3));assert(!JSON.stringify(calls).includes('private'));assert(!JSON.stringify(calls).includes('secret'));
const contextCode=fs.readFileSync('src/context/RadioContext.tsx','utf8');
assert.equal((contextCode.match(/observePlayback30s\(/g)||[]).length,1);assert.equal((contextCode.match(/stopPlayback30s\(\)/g)||[]).length,1);
assert.equal((contextCode.match(/trackGoal\('play',/g)||[]).length,3);
assert.equal((contextCode.match(/trackGoal\('playback_started'\)/g)||[]).length,1);
assert(!/setInterval|setTimeout|localStorage|\.play\(|\.pause\(|\.load\(/.test(fs.readFileSync('src/services/playback30s.ts','utf8')));
console.log('PASS allowlist, exact counter/no parameters, previous events untouched; no timers/storage/audio controls in observer.');

// Integration of the actual provider, with only external/auth/media boundaries mocked.
const mocks={
 auth:'export const onAuthStateChanged=(_,cb)=>{cb(null);return()=>{}};',
 firebase:'export const auth={};export const signInWithGooglePopup=async()=>null;export const signOutFirebase=async()=>{};',
 likes:'export const subscribeUserLikedTrackKeys=()=>()=>{};export const subscribeUserLikedStationKeys=()=>()=>{};',
 api:"export const isHttpsUrl=u=>typeof u==='string'&&u.startsWith('https://');export const fetchIcyTitleDirect=async()=>null;",
 builtin:'export const BUILTIN_STATIONS=[{id:"a",name:"Station A",url:"https://audio.example/a"},{id:"b",name:"Station B",url:"https://audio.example/b"}];'
};
const bundle=await build({entryPoints:['src/context/RadioContext.tsx'],bundle:true,write:false,platform:'node',format:'cjs',packages:'external',
 define:{'performance.now':'globalThis.__progressNow'},plugins:[{name:'offline-progress-boundaries',setup(b){
 b.onResolve({filter:/^firebase\/auth$/},()=>({path:'auth',namespace:'mock'}));
 b.onResolve({filter:/^\.\.\/firebase$/},()=>({path:'firebase',namespace:'mock'}));
 b.onResolve({filter:/services\/(trackLikesDb|stationLikesDb)$/},()=>({path:'likes',namespace:'mock'}));
 b.onResolve({filter:/services\/radioApi$/},()=>({path:'api',namespace:'mock'}));
 b.onResolve({filter:/data\/builtinStations$/},()=>({path:'builtin',namespace:'mock'}));
 b.onLoad({filter:/.*/,namespace:'mock'},args=>({contents:mocks[args.path]}));
 }}]});
const mod={exports:{}};new Function('require','module','exports',bundle.outputFiles[0].text)(require,mod,mod.exports);
const {RadioProvider,useRadio}=mod.exports;const originalFetch=globalThis.fetch;
globalThis.fetch=()=>{throw Error('No network in progress tests');};
try{for(const lang of ['ru','en']){
 const dom=new JSDOM('<html><head><meta name="theme-color"></head><body><div id="root"></div></body></html>',{url:'https://float-radio.com/'+(lang==='en'?'en/':'')});
 let wall=0,allow=true,radio;const events=[],instances=[],actions=new Map();
 globalThis.__progressNow=()=>wall;
 Object.defineProperty(dom.window.navigator,'mediaSession',{value:{setActionHandler:(name,fn)=>actions.set(name,fn)}});
 Object.defineProperty(globalThis,'navigator',{value:dom.window.navigator,configurable:true});
 Object.assign(globalThis,{window:dom.window,document:dom.window.document,location:dom.window.location,localStorage:dom.window.localStorage,
  IS_REACT_ACT_ENVIRONMENT:true,requestAnimationFrame:()=>1,cancelAnimationFrame:()=>{},MediaMetadata:class{constructor(x){Object.assign(this,x);}}});
 document.documentElement.lang=lang;window.matchMedia=()=>({matches:false,addEventListener(){},removeEventListener(){}});
 window.FloatPrivacy={granted:()=>allow};window.ym=(...a)=>events.push(a);
 class FakeAudio extends dom.window.EventTarget{
  _src='';currentSrc='';currentTime=0;paused=true;ended=false;error=null;seeking=false;readyState=0;playbackRate=1;volume=1;muted=false;playCalls=0;pauseCalls=0;
  constructor(){super();instances.push(this);}
  emit(name){this.dispatchEvent(new dom.window.Event(name));}
  get src(){return this._src;}set src(x){this._src=x;this.currentSrc=x;this.currentTime=0;this.readyState=0;this.paused=true;this.emit('emptied');this.emit('loadstart');}
  play(){this.playCalls++;const paused=this.paused;this.paused=false;if(paused)this.emit('play');return Promise.resolve();}
  pause(){this.pauseCalls++;this.paused=true;this.emit('pause');}
  playing(){this.readyState=4;this.emit('playing');}
 }
 globalThis.Audio=FakeAudio;function Probe(){radio=useRadio();return null;}
 const root=createRoot(document.getElementById('root'));
 await act(async()=>root.render(React.createElement(React.StrictMode,null,React.createElement(RadioProvider,null,React.createElement(Probe)))));
 const audio=instances.at(-1),station={id:'a',name:'Station A',url:'https://audio.example/a'};
 const count=name=>events.filter(a=>a[2]===name).length;
 const tick=async seconds=>{await act(async()=>{for(let i=0;i<seconds;i++){wall+=1000;audio.currentTime++;audio.emit('timeupdate');}});};
 await act(async()=>radio.playStation(station));assert.equal(count('playback_started'),0);assert.equal(count('playback_30s'),0);
 await act(async()=>audio.playing());await tick(20);assert.equal(count('playback_30s'),0);
 await act(async()=>radio.togglePlay());wall+=90000;
 await act(async()=>radio.togglePlay());await act(async()=>audio.playing());await tick(9);assert.equal(count('playback_30s'),0);
 await tick(1);assert.equal(count('playback_30s'),1);assert.equal(count('playback_started'),2);
 await act(async()=>{radio.setVolume(.4);radio.toggleMute();radio.setTheme('light');radio.setActiveQueue([station]);});
 await tick(40);assert.equal(count('playback_30s'),1);assert.equal(instances.at(-1),audio);assert.equal(audio.playCalls,2);
 await act(async()=>radio.playStation({...station,id:'b',url:'https://audio.example/b'}));await act(async()=>audio.playing());await tick(15);
 await act(async()=>{audio.readyState=2;audio.emit('waiting');});wall+=60000;
 await act(async()=>{audio.readyState=4;audio.playing();});await tick(15);assert.equal(count('playback_30s'),2);
 await act(async()=>radio.playStation({...station,id:'c',url:'https://audio.example/c'}));await act(async()=>audio.playing());await tick(20);
 wall+=60000;audio.currentTime+=60;await act(async()=>audio.emit('timeupdate'));assert.equal(count('playback_30s'),2);
 await tick(10);assert.equal(count('playback_30s'),3);
 await act(async()=>radio.playStation({...station,id:'d',url:'https://audio.example/d'}));await act(async()=>audio.playing());await tick(20);
 allow=false;await tick(1);allow=true;await act(async()=>audio.emit('timeupdate'));await tick(29);assert.equal(count('playback_30s'),3);await tick(1);assert.equal(count('playback_30s'),4);
 await act(async()=>actions.get('pause')());await act(async()=>actions.get('play')());await act(async()=>audio.playing());await tick(40);assert.equal(count('playback_30s'),4);
 assert(events.every(a=>a[0]===114808337&&a.length===3));const before=events.length;
 await act(async()=>root.unmount());audio.paused=false;audio.readyState=4;audio.emit('play');audio.playing();await tick(40);assert.equal(events.length,before);
 assert.equal(instances.length,2);dom.window.close();
 console.log(`PASS ${lang.toUpperCase()} real RadioProvider/StrictMode:20+pause+10, buffering, source sessions, background gaps, consent, media controls, old started goals, unchanged audio lifecycle and cleanup.`);
}}finally{globalThis.fetch=originalFetch;delete globalThis.__progressNow;}
console.log('All playback30s tests passed (mocked media/clock/network; real observer, analytics and provider).');
