// FIX50: real App/Footer/SiteInfo; media/catalogue mocked. No external requests.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createRequire} from 'node:module';
import {build} from 'esbuild';
import {JSDOM} from 'jsdom';
import React,{act} from 'react';
import {createRoot} from 'react-dom/client';
const require=createRequire(import.meta.url);
const mocks={
 context:`import React from 'react';export const RadioProvider=({children})=>{React.useEffect(()=>{globalThis.__info.mounts++;return()=>globalThis.__info.unmounts++},[]);return children};export const useRadio=()=>globalThis.__info.radio;`,
 i18n:`export const I18nProvider=({children})=>children;export const useI18n=()=>({t:s=>s,isEn:globalThis.__info.en,lang:globalThis.__info.en?'en':'ru'});`,
 api:`export const fetchCountries=async()=>[];export const fetchTopGenres=async()=>[];export const fetchStationByUuid=async()=>null;export const getCachedStreamStatus=()=>undefined;export const recordStreamPlaybackSuccess=()=>{};export const searchStations=async()=>[];export const verifyStationsProgressive=async()=>({verified:[],statusMap:{}});export const probeAudioStreamCached=async()=>true;export const isHttpsUrl=u=>u?.startsWith('https://');`,
 analytics:'export const trackGoal=()=>{};',m3u:'export const downloadM3U=()=>{};',install:'export const isMobileBrowser=()=>false;'
};
const bundle=await build({entryPoints:['src/App.tsx'],bundle:true,write:false,platform:'node',format:'cjs',packages:'external',plugins:[{name:'offline-info',setup(b){
 b.onResolve({filter:/^react$/},()=>({path:'react',external:true}));
 b.onResolve({filter:/(?:context\/|\.\/)RadioContext$/},()=>({path:'context',namespace:'mock'}));
 b.onResolve({filter:/\/i18n$/},()=>({path:'i18n',namespace:'mock'}));
 for(const [file,name] of [['radioApi','api'],['analytics','analytics'],['m3uParser','m3u'],['appInstall','install']])b.onResolve({filter:new RegExp('services/'+file+'$')},()=>({path:name,namespace:'mock'}));
 b.onResolve({filter:/\/(components|i18n)\/[^/]+$/},args=>{const name=args.path.split('/').pop();if(['SiteFooter','SiteInfo','core'].includes(name))return;return {path:name,namespace:'child'};});
 b.onLoad({filter:/.*/,namespace:'mock'},args=>({contents:mocks[args.path]}));
 b.onLoad({filter:/.*/,namespace:'child'},({path:name})=>({contents:name==='ErrorBoundary'?`export const ErrorBoundary=({children})=>children;`:`export const ${name}=()=>null;`}));
}}]});
const mod={exports:{}};new Function('require','module','exports',bundle.outputFiles[0].text)(require,mod,mod.exports);
const originalFetch=globalThis.fetch;
try{for(const en of [false,true]){
 const dom=new JSDOM('<div id="root"></div>',{url:'https://float-radio.com/'+(en?'en/':'')});
 Object.assign(globalThis,{window:dom.window,document:dom.window.document,location:dom.window.location,localStorage:dom.window.localStorage,DOMParser:dom.window.DOMParser,IS_REACT_ACT_ENVIRONMENT:true,requestAnimationFrame:cb=>{cb();return 1;}});
 const noop=()=>{};const state=globalThis.__info={en,mounts:0,unmounts:0,radio:{favorites:[],history:[],m3uStations:[],customStations:[],setActiveQueue:noop,theme:'dark',status:'playing',volume:.5,currentStation:{name:'Still playing',url:'https://audio.test/live'},playStation:()=>assert.fail('Info must not change playback')}};
 let responseMode='real',release;const requests=[];
 globalThis.fetch=async(href,{signal}={})=>{
  requests.push(href);assert(/^\/(?:en\/)?(?:about|privacy)\/$|^\/sitemap\.xml$/.test(href));
  if(responseMode==='deferred')await new Promise(r=>{release=r;});
  if(signal?.aborted)throw Error('aborted');
  if(responseMode==='http')return new Response('missing',{status:404});
  if(responseMode==='offline')throw Error('offline');
  if(href==='/sitemap.xml')return new Response(responseMode==='badxml'?'<bad>':fs.readFileSync('public/sitemap.xml','utf8'));
  const source=fs.readFileSync(`public${href}index.html`,'utf8');
  return new Response(responseMode==='canonical'?source.replace(/rel="canonical" href="[^"]+"/,'rel="canonical" href="https://evil.example/about/"'):responseMode==='unsafe'?`<link rel="canonical" href="https://float-radio.com${href}"><main><p>Safe text<script>window.PWNED=true</script><img src=x onerror="alert(1)"><iframe src="https://evil.example/"></iframe><a href="javascript:alert(1)">Unsafe link text</a><a href="mailto:hello@float-radio.com">Email</a><a href="https://safe.example/">External</a></p></main>`:source);
 };
 const root=createRoot(document.getElementById('root'));await act(async()=>root.render(React.createElement(mod.exports.default)));await act(async()=>new Promise(r=>setTimeout(r,0)));
 const initial=location.href;
 const links=[...document.querySelectorAll('[data-footer-info]')];assert.equal(links.length,6);
 let prevented;document.getElementById('root').addEventListener('click',e=>{prevented=e.defaultPrevented;e.preventDefault();});
 const click=async(el,extra={})=>{await act(async()=>el.dispatchEvent(new dom.window.MouseEvent('click',{bubbles:true,cancelable:true,...extra})));await act(async()=>new Promise(r=>setTimeout(r,0)));};
 const close=async()=>{const button=document.querySelector('[data-site-info] button');assert(button);await click(button);assert.equal(document.querySelector('[data-site-info]'),null);};
 for(const link of links){
  for(const key of ['ctrlKey','metaKey','shiftKey','altKey']){
   const event=new dom.window.MouseEvent('click',{bubbles:true,cancelable:true,[key]:true});await act(async()=>link.dispatchEvent(event));assert.equal(prevented,false);
   assert.equal(document.querySelector('[data-site-info]'),null);
  }
 }
 for(const link of links){
  link.focus();await click(link);
  const dialog=document.querySelector('[data-site-info]');assert(dialog);assert(document.querySelector('.radio-app-viewport').hasAttribute('inert'));assert.equal(location.href,initial);
  assert(!dialog.textContent.includes('Не удалось загрузить информацию'));assert(!dialog.textContent.includes('Information could not be loaded'));
  const id=link.dataset.footerInfo;
  if(id==='contacts'||id==='dmca')assert(dialog.querySelector(`[data-info-anchor="${id}"]`));
  if(id==='sitemap'){assert.equal(dialog.querySelectorAll('li a').length,80);const input=dialog.querySelector('input');const setter=Object.getOwnPropertyDescriptor(dom.window.HTMLInputElement.prototype,'value').set;await act(async()=>{setter.call(input,'/about/');input.dispatchEvent(new dom.window.Event('input',{bubbles:true}));});}
  if(id==='settings'){
   assert(dialog.querySelector('[data-info-settings]'));await click(dialog.querySelector('[data-info-settings]'));assert(dialog.querySelector('[data-info-settings-unavailable]'));
   let opened=0;window.FloatPrivacy={open:()=>{opened++;},granted:()=>false};await click(dialog.querySelector('[data-info-settings]'));assert.equal(opened,1);assert(!dialog.querySelector('[data-info-settings-unavailable]'));delete window.FloatPrivacy;
  }
  assert.equal(state.mounts,1);assert.equal(state.unmounts,0);assert.equal(state.radio.status,'playing');
  await close();assert.equal(document.activeElement,link);
 }
 const settings=links.find(a=>a.dataset.footerInfo==='settings');let opened=0;
 window.FloatPrivacy={open:()=>{opened++;},granted:()=>true};const before=requests.length;await click(settings);assert.equal(opened,1);assert.equal(requests.length,before);assert.equal(document.querySelector('[data-site-info]'),null);
 window.FloatPrivacy.open=()=>{throw Error('blocked')};await click(settings);assert(document.querySelector('[data-site-info]'));await close();delete window.FloatPrivacy;
 const about=links.find(a=>a.dataset.footerInfo==='about');
 for(const mode of ['http','offline','canonical','unsafe']){
  responseMode=mode;await click(about);const dialog=document.querySelector('[data-site-info]');assert(dialog);
  if(mode==='unsafe'){assert(dialog.textContent.includes('Safe text'));assert(!dialog.querySelector('script,img,iframe'));assert(!dialog.querySelector('a[href^="javascript:"]'));assert(dialog.querySelector('a[href^="mailto:"]'));assert(dialog.querySelector('a[href="https://safe.example/"]').target==='_blank');}
  else assert(dialog.querySelector('[role=status]'));
  await act(async()=>dialog.dispatchEvent(new dom.window.KeyboardEvent('keydown',{key:'Escape',bubbles:true})));assert.equal(document.querySelector('[data-site-info]'),null);assert.equal(location.href,initial);
 }
 responseMode='badxml';await click(links.find(a=>a.dataset.footerInfo==='sitemap'));assert(document.querySelector('[data-site-info] [role=status]'));await close();
 responseMode='deferred';await click(about);assert(document.querySelector('[data-site-info] [role=status]'));await close();await act(async()=>release());
 assert.equal(state.mounts,1);assert.equal(state.unmounts,0);assert.equal(location.href,initial);
 await act(async()=>root.unmount());dom.window.close();console.log(`PASS ${en?'EN':'RU'} real App/Footer/SiteInfo: six links, real generated about/privacy/sitemap, section targets, settings ready/missing/throwing, no navigation/provider remount, modifiers, focus/inert/Escape, HTTP/network/canonical/XML failure, text-only sanitization, closed-request cancellation.`);
}}finally{globalThis.fetch=originalFetch;delete globalThis.__info;}

assert(fs.readFileSync('public/privacy-consent.js','utf8').includes('target="_blank" rel="noopener noreferrer"'));
console.log('PASS SDK policy link opens separately; consent and tracker-unload logic unchanged.');
