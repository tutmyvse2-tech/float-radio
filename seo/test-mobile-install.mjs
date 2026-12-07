// Offline tests: no browser installation, network, service worker registration,
// analytics, Firebase or real station access.
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import vm from 'node:vm';
import { transform, build } from 'esbuild';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
const source=readFileSync('src/services/appInstall.ts','utf8');
const {code}=await transform(source,{loader:'ts',format:'cjs'});
function environment(ua,{touch=0,coarse=false,standalone=false,appleStandalone=false,bootstrap=false,beforeModule=null,relatedApps=null}={}) {
 const win=new EventTarget(),media=new EventTarget(),doc=new EventTarget();
 media.matches=standalone;const registrations=[];
 Object.assign(win,{location:{origin:'https://float-radio.com',hostname:'float-radio.com',href:'https://float-radio.com/'},matchMedia:q=>q.includes('pointer')?{matches:coarse}:media,isSecureContext:true});
 Object.assign(doc,{readyState:'complete',querySelector:()=>null});
 const navigator={userAgent:ua,platform:ua.includes('Mac')?'MacIntel':'',maxTouchPoints:touch,standalone:appleStandalone,serviceWorker:{register:async(...args)=>registrations.push(args)}};
 if(relatedApps)navigator.getInstalledRelatedApps=relatedApps;
 const context={window:win,document:doc,navigator,URL,setTimeout,clearTimeout,screen:{width:390,height:844},module:{exports:{}},Event,EventTarget,Set,console};context.exports=context.module.exports;
 if(bootstrap)vm.runInNewContext(readFileSync('public/install-bootstrap.js','utf8'),context);if(beforeModule)beforeModule(win);vm.runInNewContext(code,context);return {api:context.module.exports,win,media,registrations,context};
}
for(const [ua,opts,expected] of [
 ['Mozilla Android Mobile',{touch:5,coarse:true},true],['Mozilla iPhone',{touch:5},true],['Mozilla Macintosh',{touch:5},true],
 ['Mozilla Linux X11',{touch:5,coarse:true},true],['Mozilla Windows NT',{},false],['Mozilla Macintosh',{},false]
])assert.equal(environment(ua,opts).api.isMobileBrowser(),expected,ua);
console.log('PASS mobile detection: Android, iPhone, iPadOS, touch fallback; narrow desktop is not a phone.');
for(const [ua,opts,apple] of [['Mozilla iPhone',{},true],['Mozilla iPhone CriOS',{},true],['Mozilla iPad',{},true],['Mozilla Macintosh',{touch:5},true],['Mozilla Macintosh',{},false],['Android Mobile',{},false]]) assert.equal(environment(ua,opts).api.isAppleMobile(),apple,ua+' Apple guidance');
function promptEvent(outcome='accepted') {const event=new Event('beforeinstallprompt',{cancelable:true});let count=0;event.prompt=async()=>{count++;};event.userChoice=Promise.resolve({outcome});return {event,count:()=>count};}
let e=environment('Android Mobile');let p=promptEvent();let changes=0;const unsubscribe=e.api.subscribeInstall(()=>changes++);e.win.dispatchEvent(p.event);assert(p.event.defaultPrevented);assert(e.api.hasInstallPrompt());assert.equal(await e.api.requestAppInstall(),'accepted');assert.equal(p.count(),1);assert(!e.api.hasInstallPrompt());assert.equal(await e.api.requestAppInstall(),'manual');assert(changes>=2);unsubscribe();
p=promptEvent('dismissed');e.win.dispatchEvent(p.event);assert.equal(await e.api.requestAppInstall(),'dismissed');assert.equal(p.count(),1);
p=promptEvent();p.event.prompt=async()=>{throw Error('blocked');};e.win.dispatchEvent(p.event);assert.equal(await e.api.requestAppInstall(),'error');
p=promptEvent();e.win.dispatchEvent(p.event);e.win.dispatchEvent(new Event('appinstalled'));assert(e.api.isInstalledApp());assert(!e.api.hasInstallPrompt());
console.log('PASS early install event capture, one-shot prompt, accept/dismiss/error, appinstalled, subscriptions.');
// Browser fires BEFORE the heavy app service evaluates: early head bridge retains it.
const early=promptEvent();e=environment('Android Mobile',{bootstrap:true,beforeModule:win=>win.dispatchEvent(early.event)});assert(early.event.defaultPrevented);assert(e.api.hasInstallPrompt());assert.equal(e.registrations.length,1);e.api.registerAppWorker();assert.equal(e.registrations.length,1);assert.equal(await e.api.requestAppInstall(),'accepted');assert.equal(early.count(),1);assert.equal(e.win.__floatInstall.pending,null);assert.equal(await e.api.requestAppInstall(),'manual');
// Late availability updates the mounted UI store, but NEVER auto-prompts.
e=environment('Android Mobile',{bootstrap:true});assert.equal(await e.api.requestAppInstall(),'manual');p=promptEvent();let lateChanges=0;e.api.subscribeInstall(()=>lateChanges++);e.win.dispatchEvent(p.event);assert(e.api.hasInstallPrompt());assert.equal(p.count(),0);assert(lateChanges>0);assert.equal(await e.api.requestAppInstall(),'accepted');assert.equal(p.count(),1);e.win.dispatchEvent(new Event('appinstalled'));assert(e.api.isInstalledApp());
e=environment('Android Mobile',{bootstrap:true,beforeModule:win=>win.dispatchEvent(new Event('appinstalled'))});assert(e.api.isInstalledApp());
e=environment('Windows NT',{bootstrap:true});p=promptEvent();e.win.dispatchEvent(p.event);assert(!p.event.defaultPrevented);assert(!e.api.hasInstallPrompt());assert.equal(e.registrations.length,0);
assert(readFileSync('index.html','utf8').indexOf('src="/install-bootstrap.js"')<readFileSync('index.html','utf8').indexOf('src="/src/main.tsx"'));
for(const html of ['index.html','public/en/index.html'].filter(existsSync)){const entry=readFileSync(html,'utf8');assert.equal((entry.match(/src="\/install-bootstrap\.js"/g)||[]).length,1,html+' has exactly one early bootstrap');}
console.log('PASS bootstrap captures before bundle evaluation, worker starts once before load, late availability needs explicit click, installed-before-app retained, desktop promotion untouched.');
e=environment('Windows NT');p=promptEvent();e.win.dispatchEvent(p.event);assert(!p.event.defaultPrevented);assert(!e.api.hasInstallPrompt());assert(environment('iPhone',{appleStandalone:true}).api.isInstalledApp());assert(environment('Android',{standalone:true}).api.isInstalledApp());
e=environment('Android');e.api.registerAppWorker();assert.equal(e.registrations[0][0],'/sw.js');assert.equal(e.registrations[0][1].scope,'/');e=environment('Android');e.win.isSecureContext=false;e.api.registerAppWorker();assert.equal(e.registrations.length,0);
e=environment('Windows NT');e.api.registerAppWorker();assert.equal(e.registrations.length,0);
console.log('PASS desktop native promotion untouched; installed/standalone detection; HTTPS-only worker registration.');
// Existing installations must be confirmed by the browser, not inferred from
// missing beforeinstallprompt or a sticky localStorage flag.
e=environment('Android Mobile',{relatedApps:async()=>[{platform:'webapp',url:'https://float-radio.com/manifest.webmanifest',id:'https://float-radio.com/'}]});let installedUpdates=0;e.api.subscribeInstall(()=>installedUpdates++);await e.api.refreshInstalledApp();assert(e.api.isInstalledApp());assert(installedUpdates>0);assert.equal(await e.api.requestAppInstall(),'installed');
e=environment('Android Mobile',{relatedApps:async()=>[{platform:'webapp',url:'/manifest.webmanifest'}]});await e.api.refreshInstalledApp();assert(e.api.isInstalledApp());
for(const apps of [[],[{platform:'play',id:'com.example'}],[{platform:'webapp',url:'https://other.example/manifest.webmanifest'}],[{platform:'webapp',url:'/other.webmanifest',id:'/'}],[{platform:'webapp',url:'/manifest.webmanifest',id:'/other'}],[{platform:'webapp',url:'https://[broken'}]]){e=environment('Android Mobile',{relatedApps:async()=>apps});await e.api.refreshInstalledApp();assert(!e.api.isInstalledApp());assert.equal(await e.api.requestAppInstall(),'manual');}
for(const relatedApps of [null,async()=>{throw Error('blocked')},()=>{throw Error('sync blocked')}]){e=environment('Android Mobile',{relatedApps});await e.api.refreshInstalledApp();assert(!e.api.isInstalledApp());assert.equal(await e.api.requestAppInstall(),'manual');}
// Re-check after return from OS settings: do not persist a stale positive forever.
let apps=[{platform:'webapp',url:'/manifest.webmanifest'}];e=environment('Android Mobile',{relatedApps:async()=>apps});await e.api.refreshInstalledApp();assert(e.api.isInstalledApp());apps=[];await e.api.refreshInstalledApp();assert(!e.api.isInstalledApp());
// A newer native browser event must win over stale related-apps results.
let resolveRelated;e=environment('Android Mobile',{bootstrap:true,relatedApps:()=>new Promise(resolve=>resolveRelated=resolve)});const checking=e.api.refreshInstalledApp();p=promptEvent();e.win.dispatchEvent(p.event);resolveRelated([{platform:'webapp',url:'/manifest.webmanifest'}]);await checking;assert(!e.api.isInstalledApp());assert(e.api.hasInstallPrompt());assert.equal(await e.api.requestAppInstall(),'accepted');assert.equal(p.count(),1);
e=environment('Android Mobile',{relatedApps:()=>new Promise(()=>{})});const started=Date.now();await e.api.refreshInstalledApp();assert(Date.now()-started<3000);assert(!e.api.isInstalledApp());
let desktopChecks=0;e=environment('Windows NT',{relatedApps:async()=>{desktopChecks++;return[]}});await e.api.refreshInstalledApp();assert.equal(desktopChecks,0);
console.log('PASS confirmed installed PWA, exact self-app matching, no absent-event assumptions, API absent/error/timeout, uninstall refresh, stale-response race and desktop untouched.');
const manifest=JSON.parse(readFileSync('public/manifest.webmanifest','utf8'));assert.equal(manifest.id,'/');assert.equal(manifest.start_url,'/');assert.equal(manifest.scope,'/');assert.equal(manifest.display,'standalone');assert.equal(manifest.prefer_related_applications,false);assert.deepEqual(manifest.related_applications,[{platform:'webapp',url:'/manifest.webmanifest',id:'/'}]);
for(const icon of manifest.icons){assert(existsSync('public'+icon.src));const image=readFileSync('public'+icon.src);const [w,h]=icon.sizes.split('x').map(Number);assert.equal(image.readUInt32BE(16),w);assert.equal(image.readUInt32BE(20),h);}
assert(existsSync('public/apple-touch-icon.png'));assert(readFileSync('index.html','utf8').includes('apple-mobile-web-app-capable'));
console.log('PASS stable PWA identity/start URL, standalone manifest, real correctly sized icons and Apple metadata.');
const handlers={};const self={location:{origin:'https://float-radio.com'},addEventListener:(name,handler)=>{handlers[name]=handler;},skipWaiting(){},clients:{claim:async()=>{}}};
vm.runInNewContext(readFileSync('public/sw.js','utf8'),{self,fetch:async()=>{throw Error('offline');},URL,Response});
for(const request of [{mode:'cors',url:'https://float-radio.com/api/weather'},{mode:'no-cors',url:'https://radio.example/stream'},{mode:'navigate',url:'https://other.example/'}]){let intercepted=false;handlers.fetch({request,respondWith(){intercepted=true;}});assert(!intercepted);}
let response;handlers.fetch({request:{mode:'navigate',url:'https://float-radio.com/'},respondWith(value){response=value;}});response=await response;assert.equal(response.status,503);assert.equal(response.headers.get('Cache-Control'),'no-store');assert((await response.text()).includes('No internet connection'));assert(!/caches\.(open|match)|indexedDB|localStorage/.test(readFileSync('public/sw.js','utf8')));
console.log('PASS worker ignores API/audio/cross-origin; offline navigation message only, no application caches.');
const require=createRequire(import.meta.url);
const bundled=await build({entryPoints:['src/components/Header.tsx'],bundle:true,write:false,platform:'node',format:'cjs',packages:'external',plugins:[{name:'offline-header-context',setup(b){
 b.onResolve({filter:/context\/RadioContext$/},()=>({path:'context',namespace:'mock'}));
 b.onResolve({filter:/services\/analytics$/},()=>({path:'analytics',namespace:'mock'}));
 b.onResolve({filter:/services\/m3uParser$/},()=>({path:'m3u',namespace:'mock'}));
 b.onResolve({filter:/\/i18n$/},()=>({path:'i18n',namespace:'mock'}));
 b.onLoad({filter:/.*/,namespace:'mock'},args=>({contents:args.path==='context'?'export const useRadio=()=>({theme:"dark",m3uStations:[],favorites:[],status:"idle",isCollapsedToBubble:false});':args.path==='i18n'?'export const useI18n=()=>({isEn:false,lang:"ru",t:s=>s});':args.path==='analytics'?'export const trackGoal=()=>{};':'export const downloadM3U=()=>{};'}));
}}]});
function renderHeader(ua){const env=environment(ua);const mod={exports:{}};new Function('require','module','exports','window','navigator','screen','document',bundled.outputFiles[0].text)(require,mod,mod.exports,env.win,env.context.navigator,env.context.screen,env.context.document);return renderToStaticMarkup(React.createElement(mod.exports.Header,{activeView:'stations',onViewChange(){}}));}
for(const ua of ['Android Mobile','iPhone']){const html=renderHeader(ua);assert(html.includes('data-mobile-install'));assert(!html.includes('aria-label="Пузырь"'));assert(!html.includes('aria-label="В окно"'));assert(html.includes('data-mobile-header="true"'));}
const desktop=renderHeader('Windows NT');assert(!desktop.includes('data-mobile-install'));assert(desktop.includes('aria-label="Пузырь"'));assert(desktop.includes('aria-label="В окно"'));
for(const file of ['BubbleVolume.tsx','BubbleClockWeather.tsx']){const s=readFileSync('src/components/'+file,'utf8');assert(s.includes('bg-[var(--surface)]/45'));assert(!s.includes('bg-[var(--surface)]/95'));}
console.log('PASS real Header SSR: mobile replaces exactly two actions with install; desktop keeps both. Bubble plates use 45% background opacity.');

// FIX53: mount the real install component with an isolated browser-capability store.
// These are UI regressions, not a real iPhone OS installation test.
{
 const { JSDOM } = await import('jsdom');
 const { createRoot } = await import('react-dom/client');
 const uiBundle = await build({entryPoints:['src/components/MobileInstallButton.tsx'],bundle:true,write:false,platform:'node',format:'cjs',packages:'external',plugins:[{name:'isolated-install-ui',setup(b){
  b.onResolve({filter:/services\/appInstall$/},()=>({path:'install',namespace:'ui-mock'}));
  b.onResolve({filter:/\/i18n$/},()=>({path:'i18n',namespace:'ui-mock'}));
  b.onLoad({filter:/.*/,namespace:'ui-mock'},args=>({contents:args.path==='i18n'
   ? 'export const useI18n=()=>({isEn:globalThis.__floatInstallUi.en});'
   : `const state=globalThis.__floatInstallUi; export const subscribeInstall=fn=>{state.listeners.add(fn);return()=>state.listeners.delete(fn);}; export const hasInstallPrompt=()=>state.available; export const isAppleMobile=()=>state.apple; export const isInstalledApp=()=>state.installed; export const refreshInstalledApp=async()=>{}; export const requestAppInstall=async()=>{state.requests++;if(state.available)state.prompts++;return state.result;};` }));
 }}]});
 const saved = new Map(['window','document','navigator','IS_REACT_ACT_ENVIRONMENT','__floatInstallUi'].map(k=>[k,Object.getOwnPropertyDescriptor(globalThis,k)]));
 async function scenario({en=false,apple=true,available=false,installed=false,result='manual'}={}) {
  const dom = new JSDOM('<!doctype html><body style="overflow:auto"><div id="root"></div></body>',{url:'https://float-radio.example/'});
  const state={en,apple,available,installed,result,requests:0,prompts:0,listeners:new Set()};
  for(const [k,value] of Object.entries({window:dom.window,document:dom.window.document,navigator:dom.window.navigator,IS_REACT_ACT_ENVIRONMENT:true,__floatInstallUi:state})) Object.defineProperty(globalThis,k,{value,configurable:true,writable:true});
  const mod={exports:{}};new Function('require','module','exports',uiBundle.outputFiles[0].text)(require,mod,mod.exports);
  const root=createRoot(document.querySelector('#root'));
  await React.act(async()=>root.render(React.createElement(mod.exports.MobileInstallButton)));
  const button=document.querySelector('[data-mobile-install]');
  try {
   if(installed){assert.equal(button,null);return;}
   button.focus();await React.act(async()=>button.click());
   assert.equal(state.requests,1);assert.equal(state.prompts,available?1:0);
   let dialog=document.querySelector('[role="dialog"]');
   if(available || result==='dismissed') {assert.equal(dialog,null);assert.equal(document.querySelector('[data-install-status]'),null);return;}
   if(!apple) {
    assert.equal(dialog,null);assert(document.querySelector('[data-install-status]'));
    await React.act(async()=>document.querySelector('[data-install-help]').click());
    dialog=document.querySelector('[role="dialog"]');assert(dialog);
    assert(!document.querySelector('[data-install-apple-help]'));
    assert(document.querySelector('[data-install-menu-path]').textContent.includes('⋮'));
    return;
   }
   assert(dialog);assert.equal(document.activeElement,dialog);assert.equal(document.body.style.overflow,'hidden');
   assert.equal(document.querySelectorAll('[data-install-apple-steps] > li').length,4);
   const text=dialog.textContent;
   for(const word of en?['Safari','browser’s Share','not the share icon','Open as Web App','new Home Screen icon','Edit Actions']:['Safari','в браузере, а не значок','Открыть как веб-приложение','новой иконки','Редактировать действия'])assert(text.includes(word),word);
   assert(!text.includes(en?'If the system install window is not available':'Если системное окно установки недоступно'));
   assert(document.querySelector('[data-install-apple-missing]'));
   await React.act(async()=>document.dispatchEvent(new dom.window.KeyboardEvent('keydown',{key:'Escape',bubbles:true})));
   assert.equal(document.querySelector('[role="dialog"]'),null);assert.equal(document.body.style.overflow,'auto');assert.equal(document.activeElement,button);
   await React.act(async()=>button.click());
   const close=[...document.querySelectorAll('[role="dialog"] button')].find(x=>x.textContent===(en?'Close guide':'Закрыть подсказку'));
   assert(close);await React.act(async()=>close.click());assert.equal(document.querySelector('[role="dialog"]'),null);
   // Browser-confirmed installed state hides both the guide and the trigger.
   await React.act(async()=>button.click());
   await React.act(async()=>{state.installed=true;for(const fn of state.listeners)fn();});
   assert.equal(document.querySelector('[role="dialog"]'),null);assert.equal(document.querySelector('[data-mobile-install]'),null);
  } finally {await React.act(async()=>root.unmount());dom.window.close();}
 }
 try {
  for(const en of [false,true]) {
   await scenario({en}); await scenario({en,result:'error'});
   await scenario({en,installed:true});
   await scenario({en,apple:false,available:true,result:'accepted'});
   await scenario({en,apple:false,available:true,result:'dismissed'});
   await scenario({en,apple:false});
  }
 } finally {for(const [k,descriptor] of saved) {if(descriptor)Object.defineProperty(globalThis,k,descriptor);else delete globalThis[k];}}
 console.log('PASS FIX53 real RU/EN install UI: four Apple steps, browser/site Share distinction, optional web-app switch, missing action guidance, close/Escape/focus/scroll restore, installed hidden; Android native accept/dismiss and manual help unchanged. Mock capabilities only; no actual OS install/network.');
}
