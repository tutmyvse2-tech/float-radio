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
}finally{globalThis.fetch=originalFetch;}
