// Language changes must update context without unmounting children or navigating.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { build, transform } from 'esbuild';
import { createRequire } from 'node:module';
import React, { act, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { JSDOM } from 'jsdom';
const require = createRequire(import.meta.url);
const bundle = await build({entryPoints:['src/i18n/index.ts'],bundle:true,write:false,platform:'node',format:'cjs',packages:'external'});
const mod={exports:{}};new Function('require','module','exports',bundle.outputFiles[0].text)(require,mod,mod.exports);
const dom=new JSDOM('<div id="root"></div>',{url:'https://float-radio.test/?q=jazz&country=PL#catalog'});
Object.assign(globalThis,{window:dom.window,document:dom.window.document,localStorage:dom.window.localStorage,IS_REACT_ACT_ENVIRONMENT:true});
let mounts=0,unmounts=0,context;
function Player(){context=mod.exports.useI18n();useEffect(()=>{mounts++;return()=>{unmounts++}},[]);return React.createElement('span',null,context.t('Избранное'))}
const root=createRoot(document.getElementById('root'));
await act(async()=>root.render(React.createElement(mod.exports.I18nProvider,null,React.createElement(Player))));
const sentinel=document.querySelector('span');assert.equal(mod.exports.langHref('en'),'/en/');assert.equal(context.lang,'ru');
for(const lang of ['en','ru','en','ru']){await act(async()=>context.setLang(lang));assert.equal(context.lang,lang);assert.equal(window.location.pathname,lang==='en'?'/en/':'/');assert.equal(document.documentElement.lang,lang);assert.equal(localStorage.getItem('fr_lang'),lang);assert.equal(document.querySelector('span'),sentinel);assert.equal(new URL(window.location.href).searchParams.get('q'),'jazz');assert.equal(window.location.hash,'#catalog');}
assert.equal(mounts,1);assert.equal(unmounts,0);
await act(async()=>{window.history.replaceState({frLang:'ru'},'', '/?q=jazz#catalog');window.dispatchEvent(new dom.window.PopStateEvent('popstate',{state:{frLang:'ru'}}))});assert.equal(context.lang,'ru');
await act(async()=>{window.history.replaceState({frLang:'en'},'', '/?lang=en&q=jazz#catalog');window.dispatchEvent(new dom.window.PopStateEvent('popstate',{state:{frLang:'en'}}))});assert.equal(context.lang,'en');assert.equal(mounts,1);assert.equal(unmounts,0);
await act(async()=>{window.history.replaceState({},'', '/en/?q=jazz#catalog');localStorage.setItem('fr_lang','ru');window.dispatchEvent(new dom.window.PopStateEvent('popstate'))});assert.equal(context.lang,'en');assert.equal(mounts,1);assert.equal(unmounts,0);
await act(async()=>{window.history.replaceState({},'', '/?q=jazz#catalog');localStorage.setItem('fr_lang','en');window.dispatchEvent(new dom.window.PopStateEvent('popstate'))});assert.equal(context.lang,'ru');assert.equal(mounts,1);assert.equal(unmounts,0);
await act(async()=>root.unmount());dom.window.close();
const {code}=await transform(fs.readFileSync('src/utils/playerWindowLayout.ts','utf8'),{loader:'ts',format:'cjs'});const layoutMod={exports:{}};new Function('module','exports',code)(layoutMod,layoutMod.exports);const {floatingBubblePosition,applyPlayerWindowLayout,playerWindowLayout}=layoutMod.exports;
for(const width of [390,768,1440]){const pos=floatingBubblePosition(width,900,180,220,110);assert.equal(pos.y,122);assert.equal(pos.x,width-180-12);assert(pos.y<450)}
let moved;const layout=playerWindowLayout(true,{availWidth:1920,availHeight:1080});applyPlayerWindowLayout({resizeTo(){throw Error('OS minimum')},moveTo(x,y){moved={x,y}}},layout);assert.deepEqual(moved,{x:layout.left,y:12});
assert.equal(fs.readFileSync('src/i18n/LangNotice.tsx','utf8').includes('window.location.href ='),false);
console.log('PASS RU↔EN context, same child node/lifetime, URL/query/hash/history/storage, top-right in-page bubble; moveTo still attempted after rejected resize.');
