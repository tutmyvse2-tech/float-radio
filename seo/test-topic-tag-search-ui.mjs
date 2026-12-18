// Integration regression: the genre dropdown must query beyond its preloaded list,
// even when a matching top-300 tag already exists.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {build} from 'esbuild';
import {JSDOM} from 'jsdom';
import React,{act} from 'react';

const require=createRequire(import.meta.url);
const source=`
 export const searchGenres=async query=>{
  globalThis.__topicTagUi.calls.push(query);
  return [
   {tag:'business',nameRu:'Бизнес',count:22},
   {tag:'business-special',nameRu:'Бизнес-тематический',count:2}
  ];
 };
`;
const bundle=await build({
 entryPoints:['src/components/SearchAndFilters.tsx'],
 bundle:true,write:false,platform:'node',format:'cjs',packages:'external',loader:{'.jpg':'dataurl'},
 plugins:[{name:'topic-tag-search-ui-boundaries',setup(b){
  b.onResolve({filter:/^lucide-react$/},()=>({path:'icons',namespace:'mock'}));
  b.onLoad({filter:/^icons$/,namespace:'mock'},()=>({contents:'export const Search=()=>null;export const Globe=()=>null;export const Music2=()=>null;export const X=()=>null;export const Star=()=>null;export const Check=()=>null;export const Trash2=()=>null;export const ChevronDown=()=>null;'}));
  b.onResolve({filter:/RadioContext$/},()=>({path:'radio-context',namespace:'mock'}));
  b.onLoad({filter:/^radio-context$/,namespace:'mock'},()=>({contents:'export const useRadio=()=>({clearHistory:()=>{}});'}));
  b.onResolve({filter:/\/i18n$/},()=>({path:'i18n',namespace:'mock'}));
  b.onLoad({filter:/^i18n$/,namespace:'mock'},()=>({contents:'export const useI18n=()=>({t:s=>s,isEn:false,lang:"ru"});'}));
  b.onResolve({filter:/GenreIcon$/},()=>({path:'genre-icon',namespace:'mock'}));
  b.onLoad({filter:/^genre-icon$/,namespace:'mock'},()=>({contents:'export const GenreIcon=()=>null;'}));
  b.onResolve({filter:/radioApi$/},()=>({path:'radio-api',namespace:'mock'}));
  b.onLoad({filter:/^radio-api$/,namespace:'mock'},()=>({contents:source}));
 }}]
});

const dom=new JSDOM('<div id="root"></div>',{url:'https://float-radio.test/'});
// Initialize React DOM after jsdom exists so its modern input-event path is used.
dom.window.requestAnimationFrame=callback=>dom.window.setTimeout(callback,0);
const previous={
 window:globalThis.window,document:globalThis.document,location:globalThis.location,
 localStorage:globalThis.localStorage,IS_REACT_ACT_ENVIRONMENT:globalThis.IS_REACT_ACT_ENVIRONMENT,
 topicTagUi:globalThis.__topicTagUi
};
Object.assign(globalThis,{
 window:dom.window,document:dom.window.document,location:dom.window.location,
 localStorage:dom.window.localStorage,IS_REACT_ACT_ENVIRONMENT:true,
 __topicTagUi:{calls:[]}
});
const {createRoot}=await import('react-dom/client');
const mod={exports:{}};
new Function('require','module','exports',bundle.outputFiles[0].text)(require,mod,mod.exports);
const selected=[];
const props={
 searchQuery:'',onSearchChange:()=>{},onSearchSubmit:()=>{},
 selectedCountry:null,onSelectCountry:()=>{},countries:[],
 selectedGenre:'',onSelectGenre:tag=>selected.push(tag),genres:[{tag:'business',nameRu:'Бизнес',count:22}],
 sourceTab:'all',onSelectSourceTab:()=>{},favoritesCount:0,historyCount:0,m3uCount:0,customCount:0
};
const root=createRoot(document.getElementById('root'));
const tick=ms=>new Promise(resolve=>setTimeout(resolve,ms));
try{
 await act(async()=>root.render(React.createElement(mod.exports.SearchAndFilters,props)));
 const trigger=[...document.querySelectorAll('button')].find(button=>button.textContent.includes('Все жанры'));
 assert(trigger,'genre dropdown trigger exists');
 await act(async()=>trigger.dispatchEvent(new dom.window.MouseEvent('click',{bubbles:true})));
 const input=document.querySelector('input[placeholder="Поиск жанра..."]');
 assert(input,'genre search input is available');
 const setValue=Object.getOwnPropertyDescriptor(dom.window.HTMLInputElement.prototype,'value').set;
 await act(async()=>{
  setValue.call(input,'business');
  input.dispatchEvent(new dom.window.Event('input',{bubbles:true}));
  input.dispatchEvent(new dom.window.Event('change',{bubbles:true}));
 });
 await act(async()=>tick(320));
 assert.deepEqual(globalThis.__topicTagUi.calls,['business'],'remote lookup runs even though the preloaded list already matches');
 const rareTag=[...document.querySelectorAll('button')].find(button=>button.textContent.includes('Business-special'));
 assert(rareTag,'rare matching tag from the full index is merged into the filtered genre list');
 await act(async()=>rareTag.dispatchEvent(new dom.window.MouseEvent('click',{bubbles:true})));
 assert.deepEqual(selected,['business-special'],'selecting a remote tag preserves the existing genre-selection callback');
 console.log('PASS genre dropdown UI: matching top-300 items do not suppress full-index lookup; rare remote tags render and remain selectable.');
}finally{
 await act(async()=>root.unmount());dom.window.close();
 for(const key of ['window','document','location','localStorage','IS_REACT_ACT_ENVIRONMENT']){
  if(previous[key]===undefined)delete globalThis[key];else globalThis[key]=previous[key];
 }
 if(previous.topicTagUi===undefined)delete globalThis.__topicTagUi;else globalThis.__topicTagUi=previous.topicTagUi;
}
