// FIX67: real live/saved services, controlled transport, no external requests/media.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createRequire} from 'node:module';
import {build} from 'esbuild';
const require=createRequire(import.meta.url);
async function load(entry){
 const bundle=await build({entryPoints:[entry],bundle:true,write:false,platform:'node',format:'cjs',packages:'external'});
 const m={exports:{}};new Function('require','module','exports',bundle.outputFiles[0].text)(require,m,m.exports);return m.exports;
}
const {stationAlias}=await load('src/utils/stationAliases.ts');
const uuid='e8c19fc3-7409-4999-a9dd-b3d81cf934ed';
const aliases=['reshet gimmel','Reshet Gimel','RESHET GIMMEL',' reshet   gimmel ','reshet-gimmel','reshetgimmel'];
for(const name of aliases)assert.equal(stationAlias(name)?.stationuuid,uuid);
for(const name of ['', 'gimmel', 'reshet', '100.9','93.50','reshet gimmel extra','KAN Bet','kol chai','otvoreni radio'])assert.equal(stationAlias(name),undefined);
const originalFetch=globalThis.fetch;
try{
 const snapshot=JSON.parse(fs.readFileSync('public/catalogue-search.json','utf8'));
 const existing=snapshot.stations.find(s=>s.stationuuid===uuid);assert(existing);
 const saved=await load('src/services/catalogueFallback.ts');let downloads=0;
 globalThis.fetch=async u=>{assert.equal(u,'/catalogue-search.json');downloads++;return Response.json(snapshot);};
 const canonical=await saved.searchSavedCatalogue({name:'KAN Gimel'});assert.equal(canonical.total,1);
 for(const name of aliases){
  const result=await saved.searchSavedCatalogue({name});assert.equal(result.total,1);assert.deepEqual(result.stations,canonical.stations);
  assert.equal((await saved.searchSavedCatalogue({name,countrycode:'IL'})).total,1);
  assert.equal((await saved.searchSavedCatalogue({name,countrycode:'SE'})).total,0);
  assert.equal((await saved.searchSavedCatalogue({name,tag:'lounge'})).total,0);
  assert.equal((await saved.searchSavedCatalogue({name,offset:1,limit:1})).total,1);
  assert.equal((await saved.searchSavedCatalogue({name,offset:1,limit:1})).stations.length,0);
 }
 assert.equal(downloads,1);const controller=new AbortController();controller.abort();await assert.rejects(saved.searchSavedCatalogue({name:aliases[0]},controller.signal),{name:'AbortError'});
 console.log('PASS FIX67 saved: exact aliases select one unchanged UUID/stream; country/tag filters, pagination, shared cache and cancellation preserved.');
 const api=await load('src/services/radioApi.ts');let requests=[],mode='normal';
 const row={stationuuid:uuid,name:existing.name,url:existing.url,countrycode:'IL',tags:'',bitrate:128};
 globalThis.fetch=async (href,opts)=>{
  const u=new URL(href);if(u.pathname==='/json/servers')return Response.json([]);
  assert.equal(u.pathname,'/json/stations/search');assert(!opts.signal.aborted);requests.push(u);
  if(mode==='empty')return Response.json([]);
  if(mode==='unrelated')return Response.json([{...row,stationuuid:'other-id',name:'KAN Gimel Other'}]);
  if(u.searchParams.get('countrycode')==='SE'||u.searchParams.get('tag')==='lounge'||Number(u.searchParams.get('offset'))>0)return Response.json([]);
  return Response.json([row,{...row,stationuuid:'other-id',name:'KAN Gimel Other'}]);
 };
 for(const name of aliases){
  const found=await api.searchStations({name,countrycode:'IL',limit:60,order:'votes'});assert.equal(found.length,1);assert.equal(found[0].id,uuid);assert.equal(found[0].url,existing.url);assert.equal(found[0].searchMatch,undefined);
  let last=requests.at(-1);assert.equal(last.searchParams.get('name'),'KAN Gimel');assert.equal(last.searchParams.get('countrycode'),'IL');assert.equal(last.searchParams.get('order'),'votes');assert.equal(last.searchParams.get('limit'),'60');assert.equal(last.searchParams.get('is_https'),'true');
  assert.equal((await api.searchStations({name,countrycode:'SE'})).length,0);
  assert.equal((await api.searchStations({name,tag:'lounge'})).length,0);assert.equal(requests.at(-1).searchParams.get('tag'),'lounge');
  assert.equal((await api.searchStations({name,offset:60})).length,0);assert.equal(requests.at(-1).searchParams.get('offset'),'60');
 }
 for(const modeName of ['empty','unrelated']){mode=modeName;const n=requests.length;assert.deepEqual(await api.searchStations({name:aliases[0]}),[]);assert.equal(requests.length,n+1,'no broadening or injected record');}
 mode='normal';await api.searchStations({name:'KAN Gimel'});assert.equal(requests.at(-1).searchParams.get('name'),'KAN Gimel');
 await api.searchStations({name:'100.9'});assert.equal(requests.at(-1).searchParams.get('name'),'100.9');
 const before=requests.length;await assert.rejects(api.searchStations({name:aliases[0],signal:controller.signal}),{name:'AbortError'});assert.equal(requests.length,before);
 console.log('PASS FIX67 live: canonical server query, UUID-only identity, HTTPS/country/tag/order/offset retained; empty and wrong UUID stay empty; ordinary queries unchanged; cancellation retained.');
 const topicSearch=await load('src/utils/stationTopicSearch.ts');
 assert.equal(topicSearch.topicTagPrefix('Финансы'),'financ');
 assert.equal(topicSearch.topicTagPrefix('ЭКОНОМИКА'),'econom');
 assert.equal(topicSearch.topicTagPrefix('Бизнес'),'business');
 assert.equal(topicSearch.topicTagPrefix('KAN Bet'),undefined,'ordinary station searches never broaden to tags');
 for(const [query,prefix] of [
  ['finance','financ'],['finances','financ'],['financial','financ'],
  ['economy','econom'],['economics','econom'],['economic','econom'],
  ['business','business'],['business news','business']
 ])assert.equal(topicSearch.topicTagPrefix(query),prefix,query);
 assert.equal(topicSearch.genreTagSearchPrefix('financial'),'financial');
 assert.equal(topicSearch.genreTagSearchPrefix('фин'),undefined);
 requests=[];
 const financeRows=[
  {stationuuid:'finance-news',name:'Finance Radio',url:'https://audio.test/finance',url_resolved:'https://audio.test/finance',countrycode:'CA',country:'Canada',tags:'finance, news',language:'english',bitrate:128,votes:8,clickcount:3},
  {stationuuid:'finance-crypto',name:'Bitcoin Radio',url:'https://audio.test/bitcoin',url_resolved:'https://audio.test/bitcoin',countrycode:'CA',country:'Canada',tags:'finance, crypto',language:'english',bitrate:128,votes:4,clickcount:1}
 ];
 const economyRows=[
  {stationuuid:'economy-radio',name:'Economy Radio',url:'https://audio.test/economy',url_resolved:'https://audio.test/economy',countrycode:'CA',country:'Canada',tags:'economics, news',language:'english',bitrate:128,votes:7,clickcount:2}
 ];
 const businessRows=[
  {stationuuid:'business-radio',name:'Business Radio',url:'https://audio.test/business',url_resolved:'https://audio.test/business',countrycode:'CA',country:'Canada',tags:'business, news',language:'english',bitrate:128,votes:6,clickcount:2}
 ];
 const stationsByTopic={financ:financeRows,econom:economyRows,business:businessRows};
 globalThis.fetch=async href=>{
  const u=new URL(href);
  if(u.pathname.endsWith('/json/servers'))return Response.json([]);
  requests.push(u);
  if(u.pathname==='/json/stations/search'){
   if(u.searchParams.has('name'))return Response.json([]);
   return Response.json(stationsByTopic[u.searchParams.get('tag')]||[]);
  }
  if(u.pathname==='/json/tags/finance')return Response.json([{name:'finance',stationcount:8}]);
  if(u.pathname==='/json/tags/financial')return Response.json([{name:'financial news',stationcount:5}]);
  if(u.pathname==='/json/tags/economics')return Response.json([{name:'economics',stationcount:57}]);
  if(u.pathname==='/json/tags/econom')return Response.json([{name:'economics',stationcount:57},{name:'economy',stationcount:6}]);
  if(u.pathname==='/json/tags/business')return Response.json([{name:'business',stationcount:22},{name:'business news',stationcount:3}]);
  return Response.json([]);
 };
 for(const [query,prefix,expectedId] of [
  ['Финансы','financ','finance-news'],['finance','financ','finance-news'],['finances','financ','finance-news'],['financial','financ','finance-news'],
  ['Экономика','econom','economy-radio'],['economy','econom','economy-radio'],['economics','econom','economy-radio'],['economic','econom','economy-radio'],
  ['Бизнес','business','business-radio'],['business','business','business-radio'],['business news','business','business-radio']
 ]){
  const found=await api.searchStations({name:query,countrycode:'CA',limit:60});
  assert(found.some(s=>s.id===expectedId),`${query} finds tagged stations`);
  const tagRequest=requests.filter(u=>u.pathname==='/json/stations/search'&&u.searchParams.get('tag')===prefix).at(-1);
  assert(tagRequest,`${query} uses the ${prefix} tag fallback`);
  assert.equal(tagRequest.searchParams.has('name'),false);
  assert.equal(tagRequest.searchParams.get('countrycode'),'CA');
 }
 const ordinaryRequestCount=requests.length;
 assert.deepEqual(await api.searchStations({name:'KAN Bet'}),[]);
 assert.equal(requests.length,ordinaryRequestCount+1,'ordinary name search does not add a tag request');
 assert.equal(requests.at(-1).searchParams.has('tag'),false);
 const financeFound=await api.searchStations({name:'Финансы',countrycode:'CA',limit:60});
 assert.deepEqual(financeFound.map(s=>s.id),['finance-news','finance-crypto']);
 assert.equal(requests.at(-1).searchParams.get('tag'),'financ');
 assert.equal(requests.at(-1).searchParams.get('countrycode'),'CA');
 const financeAndNews=await api.searchStations({name:'finance',countrycode:'CA',tag:'news',limit:60});
 assert.deepEqual(financeAndNews.map(s=>s.id),['finance-news'],'topic lookup keeps the independently selected genre filter');
 assert.equal(requests.at(-1).searchParams.get('tag'),'financ');
 const financeGenres=await api.searchGenres('Финансы');
 assert.deepEqual(financeGenres.map(g=>[g.tag,g.nameRu,g.count]),[['finance','Финансы',8]]);
 assert.equal(requests.at(-1).pathname,'/json/tags/finance');
 const financialGenres=await api.searchGenres('financial');
 assert.deepEqual(financialGenres.map(g=>g.tag),['financial news']);
 const economyGenres=await api.searchGenres('Экономика');
 assert.deepEqual(economyGenres.map(g=>g.tag),['economics'],'a full Russian query avoids duplicate Economy/Economics labels');
 assert.equal(requests.at(-1).pathname,'/json/tags/economics');
 const partialEconomyGenres=await api.searchGenres('эконом');
 assert.deepEqual(partialEconomyGenres.map(g=>g.tag),['economics','economy']);
 const businessGenres=await api.searchGenres('Бизнес');
 assert.deepEqual(businessGenres.map(g=>g.tag),['business','business news']);
 const genreRequestCount=requests.filter(u=>u.pathname.startsWith('/json/tags/')).length;
 const noRareLookup=await api.searchGenres('ab');assert.deepEqual(noRareLookup,[]);
 assert.equal(requests.filter(u=>u.pathname.startsWith('/json/tags/')).length,genreRequestCount,'short/no-op searches do not hit the tags endpoint');
 console.log('PASS topic-tag search: RU/EN finance, economy and business aliases; tag fallback preserves country/genre filters; rare genre lookup bypasses top-300 without broadening ordinary names.');
}finally{globalThis.fetch=originalFetch;}
await import('./test-topic-tag-search-ui.mjs');
