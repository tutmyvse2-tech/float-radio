// Offline FIX62 regressions. Mock SDK only; no OAuth/production DB operations.
import { build } from 'esbuild';
import { JSDOM } from 'jsdom';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const entry = `import React from 'react';import {createRoot} from 'react-dom/client';import {act} from 'react';
import {useExplicitCloudAuth} from './src/hooks/useExplicitCloudAuth';
import {createSharedSubscriptions} from './src/services/sharedSubscription';
import {loadCloud} from './src/services/cloudLoader';
function App(){const value=useExplicitCloudAuth(m=>window.toasts.push(m));window.cloud=value;return <><button id="open" onClick={()=>{window.result=value.signInWithGoogle()}}>Open cloud</button><output>{value.authUser?.uid||'guest'}</output>{value.cloudDialog}</>};
window.act=act;window.share=createSharedSubscriptions;window.loadCloud=loadCloud;window.root=createRoot(document.getElementById('root'));window.act(()=>window.root.render(<App/>));`;
const fake = `window.sdkImports=(window.sdkImports||0)+1;
export const restoreExplicitSession=()=>window.restore();
export const observeExplicitAuth=cb=>{window.observers.add(cb);return()=>window.observers.delete(cb)};
export const signInWithGooglePopup=()=>{window.popupCalledInClick=window.inClick;window.popupCalls++;return window.popup()};
export const signOutFirebase=()=>window.logout();`;
const built=await build({stdin:{contents:entry,resolveDir:process.cwd(),loader:'tsx'},bundle:true,write:false,format:'iife',platform:'browser',define:{'process.env.NODE_ENV':'"development"'},plugins:[{name:'offline-cloud',setup(b){b.onResolve({filter:/(?:^|\/)firebase$/},()=>({path:'firebase',namespace:'mock'}));b.onResolve({filter:/^\.\.\/i18n$/},()=>({path:'i18n',namespace:'mock'}));b.onLoad({filter:/.*/,namespace:'mock'},args=>({contents:args.path==='firebase'?fake:'export const useI18n=()=>({isEn:window.testEn===true});',loader:'js'}));}}]});
const dom=new JSDOM('<div id="root"></div>',{url:'https://test.invalid/',runScripts:'outside-only'}),w=dom.window;
w.MessageChannel=class { constructor(){this.port1={onmessage:null};this.port2={postMessage:()=>setTimeout(()=>this.port1.onmessage?.(),0)}} };
w.IS_REACT_ACT_ENVIRONMENT=true;w.toasts=[];w.observers=new Set();w.popupCalls=0;w.restore=async()=>null;w.popup=async()=>({uid:'u1'});w.logout=async()=>{};
w.eval(built.outputFiles[0].text);
const flush=async()=>{for(let i=0;i<8;i++)await Promise.resolve()};
await w.act(flush);
let passed=0;const ok=(condition,message)=>{assert(condition,message);passed++;};
async function click(selector){const el=w.document.querySelector(selector);assert(el,selector);await w.act(async()=>{w.inClick=true;el.click();w.inClick=false;await flush()});}
await click('#open');ok(!w.sdkImports,'dialog alone never loads SDK');await click('[data-cloud-cancel]');ok(await w.result===null,'cancel resolves pending action');ok(!w.sdkImports,'cancel before allow stays offline');
await click('#open');await w.act(async()=>{const second=w.cloud.signInWithGoogle();ok(second===w.result,'concurrent intents share request')});
let resolveRestore;w.restore=()=>new Promise(r=>{resolveRestore=r});await click('[data-cloud-prepare]');ok(w.sdkImports===1,'SDK loaded only after explicit permission');ok(w.document.querySelector('[role=status]'),'loading state');await click('[data-cloud-cancel]');await w.act(async()=>{resolveRestore({uid:'late'});await flush()});ok(w.cloud.authUser===null,'cancelled restore cannot reattach user');ok(w.observers.size===0,'cancelled restore has no observer');
w.restore=async()=>null;await click('#open');await click('[data-cloud-prepare]');ok(!!w.document.querySelector('[data-cloud-signin]'),'separate fresh-gesture sign-in button');ok(w.popupCalls===0,'no automatic popup after import');
w.popup=async()=>{throw new Error('auth/popup-blocked')};await click('[data-cloud-signin]');ok(!!w.document.querySelector('[data-cloud-signin]'),'popup error retry available');ok(w.popupCalledInClick===true,'popup invoked synchronously inside click');
w.popup=async()=>({uid:'u1'});await click('[data-cloud-signin]');ok((await w.result)?.uid==='u1','successful sign-in resolves action');ok(w.cloud.authUser?.uid==='u1'&&w.observers.size===1,'one auth observer after sign-in');ok(!w.document.querySelector('[data-cloud-dialog]'),'dialog closed');
w.logout=async()=>{throw new Error('offline')};await w.act(async()=>{await w.cloud.signOutUser()});ok(w.cloud.authUser?.uid==='u1','failed logout does not falsely clear UI');
w.logout=async()=>{};await w.act(async()=>{await w.cloud.signOutUser()});ok(w.cloud.authUser===null&&w.observers.size===0,'successful logout clears observer/UI');
w.restore=async()=>({uid:'saved'});await click('#open');ok(w.cloud.authUser===null,'saved session not restored merely by opening dialog');await click('[data-cloud-prepare]');ok(w.cloud.authUser?.uid==='saved','saved session restored only after allow');
await w.act(async()=>{await w.cloud.signOutUser()});
w.restore=async()=>{throw new Error('offline')};await click('#open');await click('[data-cloud-prepare]');ok(!!w.document.querySelector('[role=alert]'),'restore error visible');w.restore=async()=>null;await click('[data-cloud-prepare]');ok(!!w.document.querySelector('[data-cloud-signin]'),'restore retry');
let resolvePopup;w.popup=()=>new Promise(r=>{resolvePopup=r});await click('[data-cloud-signin]');await click('[data-cloud-cancel]');await w.act(async()=>{resolvePopup({uid:'late-popup'});await flush()});ok(w.cloud.authUser===null&&w.observers.size===0,'late popup result does not resurrect cancelled UI');
await w.act(async()=>w.root.unmount()); // unmount hook after pending operations
ok(w.observers.size===0,'unmount observers cleaned');
// Shared subscription deduplication, replay, idempotent cleanup and stale import guard.
const subscribe=w.share();let starts=0,stops=0,publish;const values=[];
const start=async(data,error,active)=>{starts++;publish=data;return()=>stops++};
const off1=subscribe('same',start,v=>values.push('a'+v));const off2=subscribe('same',start,v=>values.push('b'+v));await flush();ok(starts===1,'one backend subscription for two views');publish(7);ok(values.join(',')==='a7,b7','both views updated');const off3=subscribe('same',start,v=>values.push('c'+v));ok(values.at(-1)==='c7','latest aggregate replayed');off1();off1();off2();ok(stops===0,'keep source until last subscriber');off3();ok(stops===1,'last unsubscribe stops source exactly once');publish(9);ok(values.at(-1)==='c7','late callbacks ignored');
let deferred;const offLate=subscribe('late',async(data,error,active)=>{await new Promise(r=>{deferred=r});if(!active())return()=>{};starts++;return()=>stops++},()=>{});await flush();offLate();deferred();await flush();ok(starts===1,'cancel during import prevents backend activation');
let lost=0;const offEarly=subscribe('early',async()=>{lost++;return()=>{}},()=>{});offEarly();await flush();ok(lost===0,'cancel before microtask prevents start');
// Source boundary checks: no eager SDK entry; remove diagnostic read entirely.
const firebase=fs.readFileSync('src/firebase.ts','utf8');assert(!/testConnection|getDocFromServer/.test(firebase));
for(const name of ['stationLikesDb','trackLikesDb']){const source=fs.readFileSync('src/services/'+name+'.ts','utf8');assert(!/from ['"]firebase\//.test(source));assert(source.includes('if (!active())'));}
const radio=fs.readFileSync('src/context/RadioContext.tsx','utf8');assert(!radio.includes('onAuthStateChanged'));assert(radio.includes('useExplicitCloudAuth(showToast, pipWindow)'));
for(const name of ['BottomPlayerBar','PlayerPanel']){const s=fs.readFileSync('src/components/'+name+'.tsx','utf8');assert(s.includes('!authUser || !currentStationKey'));assert(s.includes('!authUser || !currentTrackKey'));}
// Real lazy service facades with deterministic mocked backend modules.
const facadeEntry = `import * as station from './src/services/stationLikesDb';import * as track from './src/services/trackLikesDb';window.facades={station,track};`;
const facadeBuild = await build({stdin:{contents:facadeEntry,resolveDir:process.cwd(),loader:'ts'},bundle:true,write:false,format:'iife',platform:'browser',plugins:[{name:'facade-backends',setup(b){
 b.onResolve({filter:/\.\/stationLikesBackend$/},()=>({path:'station',namespace:'backends'}));
 b.onResolve({filter:/\.\/trackLikesBackend$/},()=>({path:'track',namespace:'backends'}));
 b.onResolve({filter:/\.\.\/firebase$/},()=>({path:'auth',namespace:'backends'}));
 b.onLoad({filter:/.*/,namespace:'backends'},args=>({contents:args.path==='auth'?'export const auth={get currentUser(){return window.fakeUser}};':`window.backendImports=(window.backendImports||0)+1;
export const subscribe${args.path==='station'?'Station':'Track'}Aggregate=(key,data)=>{window.backendStarts++;data({likesCount:4});return()=>window.backendStops++};
export const subscribeUserLiked${args.path==='station'?'Station':'Track'}Keys=(uid,data)=>{window.backendStarts++;data(new Set([uid]));return()=>window.backendStops++};
export const toggle${args.path==='station'?'Station':'Track'}LikeInDb=async params=>{window.backendWrites++;return{liked:true}};`,loader:'js'}));
}}]});
const env=new JSDOM('',{url:'https://test.invalid/',runScripts:'outside-only'}),f=env.window;
f.backendStarts=0;f.backendStops=0;f.backendWrites=0;f.fakeUser={uid:'u1'};f.eval(facadeBuild.outputFiles[0].text);
ok(!f.backendImports,'facade import alone does not evaluate backend');
const outputs=[];
const a1=f.facades.station.subscribeStationAggregate('s1',v=>outputs.push(v.likesCount));const a2=f.facades.station.subscribeStationAggregate('s1',v=>outputs.push(v.likesCount));
await new Promise(r=>setTimeout(r,0));ok(f.backendStarts===1&&outputs.length===2,'real facade deduplicates aggregate');a1();a2();ok(f.backendStops===1,'real facade stops last listener');
const pendingOff=f.facades.track.subscribeTrackAggregate('t1',()=>{});pendingOff();await new Promise(r=>setTimeout(r,0));ok(f.backendStarts===1,'real facade cancelled import cannot start snapshot');
let denied=false;try{await f.facades.station.toggleStationLikeInDb({userId:'old'})}catch{denied=true}ok(denied&&f.backendWrites===0,'changed user cannot write stale station like');
await f.facades.station.toggleStationLikeInDb({userId:'u1'});ok(f.backendWrites===1,'explicit authenticated station action calls backend once');
f.fakeUser=null;denied=false;try{await f.facades.track.toggleTrackLikeInDb({userId:'u1'})}catch{denied=true}ok(denied&&f.backendWrites===1,'signed-out track action cannot write');
env.window.close();
console.log('PASS explicit cloud: '+passed+' offline assertions; lazy import, two-step popup, restoration/cancellation/retry/logout, shared subscription lifecycle, static boundaries. No production calls.');
w.close();
