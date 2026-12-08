// FIX64 deterministic tests: real services, generated data, no external requests/media.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createRequire} from 'node:module';
import {build} from 'esbuild';
import {loadStationCatalog} from './station-catalog.mjs';
const require=createRequire(import.meta.url);
const compile=async entry=>(await build({entryPoints:[entry],bundle:true,write:false,platform:'node',format:'cjs',packages:'external'})).outputFiles[0].text;
const savedCode=await compile('src/services/catalogueFallback.ts'),apiCode=await compile('src/services/radioApi.ts');
const load=code=>{const m={exports:{}};new Function('require','module','exports',code)(require,m,m.exports);return m.exports;};
const root=process.argv.includes('--dist')?'dist':'public';
const snapshot=JSON.parse(fs.readFileSync(root+'/catalogue-search.json','utf8'));
const source=loadStationCatalog();
assert.equal(snapshot.version,1);assert.equal(snapshot.stations.length,1812);
assert.equal(snapshot.sourceUpdatedAt,JSON.parse(fs.readFileSync('seo/stations.json','utf8')).updatedAt);
assert.deepEqual(snapshot.stations.map(s=>s.stationuuid).sort(),source.map(s=>s.stationuuid).sort());
const byUuid=new Map(source.map(s=>[s.stationuuid,s]));
for(const s of snapshot.stations){const old=byUuid.get(s.stationuuid);assert.equal(s.url,/^https:\/\//i.test(old.url_resolved||'')?old.url_resolved.trim():old.url.trim());assert.equal(s.country,(old.countrycode||'').trim().toUpperCase());}
assert.equal(snapshot.stations.filter(s=>s.country==='KZ').length,2);
const native={fetch:globalThis.fetch,setTimeout,clearTimeout};
try {
 let requests=0,resolveDownload,downloadSignal;
 globalThis.fetch=async(href,options)=>{requests++;assert.equal(href,'/catalogue-search.json');downloadSignal=options.signal;return await new Promise(r=>{resolveDownload=r;});};
 const saved=load(savedCode);assert.equal(requests,0,'module import is lazy');
 const abort=new AbortController();const abandoned=saved.searchSavedCatalogue({countrycode:'KZ'},abort.signal);const rejected=assert.rejects(abandoned,{name:'AbortError'});
 const shared=saved.searchSavedCatalogue({countrycode:'kz',tag:'lounge',name:'palmera'});assert.equal(requests,1);abort.abort();await rejected;assert(!downloadSignal.aborted,'independent consumer cancellation');resolveDownload(new Response(JSON.stringify(snapshot)));
 const found=await shared;assert.equal(found.stations.length,1);assert(found.stations[0].name.includes('Palmera'));assert(found.stations[0].genreTags.includes('lounge'),'all tags retained, not first three');
 assert.equal((await saved.searchSavedCatalogue({countrycode:'KZ',tag:'electronic'})).stations.length,1);
 assert.equal((await saved.searchSavedCatalogue({countrycode:'KZ',tag:'rock'})).total,0);
 assert.equal((await saved.searchSavedCatalogue({countrycode:'BD',name:'Palmera'})).total,0);
 assert.equal((await saved.searchSavedCatalogue({countrycode:'KZ',tag:'Лаунж'})).total,1);
 assert.equal(requests,1,'success reused without more downloads');
 const ids=[];for(let offset=0;offset<1812;offset+=60){const page=await saved.searchSavedCatalogue({offset,limit:60});ids.push(...page.stations.map(s=>s.id));assert.equal(page.hasMore,offset+60<1812);}
 assert.equal(ids.length,1812);assert.equal(new Set(ids).size,1812);
 const countries=await saved.savedCountryOptions();assert.equal(countries.length,99);assert.equal(countries.find(c=>c.code==='KZ').stationCount,2);assert(!countries.some(c=>c.code==='UM'));
 assert((await saved.savedGenreOptions()).some(g=>g.tag==='lounge'));
 const alreadyAborted=new AbortController();alreadyAborted.abort();await assert.rejects(saved.searchSavedCatalogue({},alreadyAborted.signal),{name:'AbortError'});
 console.log('PASS saved catalogue: 1812 unchanged UUIDs/URLs/codes, 2 KZ records, lazy shared download, independent cancellation/cache, joint name/country/raw-or-localized exact-tag filters, pagination and local filter options.');
 for(const bad of [new Response('missing',{status:404}),new Response('<html>bad</html>'),new Response(JSON.stringify({version:2,stations:[]})),new Response(JSON.stringify({version:1,stations:[{stationuuid:'x',name:'Bad',url:'javascript:alert(1)',country:'KZ'}]}))]){
  const service=load(savedCode);let n=0;globalThis.fetch=async()=>++n===1?bad:new Response(JSON.stringify(snapshot));await assert.rejects(service.searchSavedCatalogue({}));assert.equal((await service.searchSavedCatalogue({countrycode:'KZ'})).total,2,'failed download can retry');
 }
 console.log('PASS saved failure paths: missing/non-JSON/wrong-version/unsafe record rejected; failure is not cached and next request can recover.');
 // Tiny controlled timers: no real 4-second waits, and assert every timer is cleared.
 function timers(){let id=0;const live=new Map();globalThis.setTimeout=(fn,ms)=>{const key=++id;live.set(key,{fn,ms});return key;};globalThis.clearTimeout=key=>live.delete(key);return {live,fire(){const [key,{fn}]=live.entries().next().value;live.delete(key);fn();}};}
 const tick=async()=>{for(let i=0;i<12;i++)await Promise.resolve();};
 let clock=timers();
 const timeoutSaved=load(savedCode);globalThis.fetch=async(_url,options)=>new Promise((_resolve,reject)=>options.signal.addEventListener('abort',()=>reject(new DOMException('timeout','AbortError')),{once:true}));
 const localTimed=timeoutSaved.searchSavedCatalogue({});const localTimeoutCheck=assert.rejects(localTimed);assert.equal(clock.live.size,1);assert.equal([...clock.live.values()][0].ms,6000);clock.fire();await localTimeoutCheck;assert.equal(clock.live.size,0);
 let calls=[];
 let api=load(apiCode);globalThis.fetch=async url=>{calls.push(String(url));if(calls.length===1)return new Response('down',{status:503});if(calls.length===2)return new Response('<html>not JSON</html>');return new Response('[]');};
 assert.deepEqual(await api.searchStations({countrycode:'KZ'}),[]);assert.equal(calls.length,3);assert(calls[0].startsWith('https://de1.'));assert(calls[1].startsWith('https://de2.'));assert(calls[2].startsWith('https://all.'));assert(calls.every(s=>new URL(s).searchParams.get('countrycode')==='KZ'));assert.equal(clock.live.size,0);
 api=load(apiCode);calls=[];globalThis.fetch=async url=>{calls.push(String(url));return new Response(JSON.stringify({error:'not an array'}));};await assert.rejects(api.searchStations({}));assert.equal(calls.length,3);assert.equal(clock.live.size,0);
 api=load(apiCode);calls=[];globalThis.fetch=async url=>{calls.push(String(url));return new Promise(()=>{});};const ctl=new AbortController();const cancelled=api.searchStations({signal:ctl.signal});const cancelCheck=assert.rejects(cancelled,{name:'AbortError'});ctl.abort();await cancelCheck;assert.equal(calls.length,1);assert.equal(clock.live.size,0);
 const before=calls.length;await assert.rejects(api.searchStations({signal:ctl.signal}),{name:'AbortError'});assert.equal(calls.length,before);
 api=load(apiCode);calls=[];globalThis.fetch=async url=>{calls.push(String(url));return new Response('[]');};await api.searchStations({});assert.equal(calls.length,1);assert.equal(clock.live.size,0);
 api=load(apiCode);calls=[];globalThis.fetch=async url=>{calls.push(String(url));return {ok:true,json:()=>new Promise(()=>{})};};const timed=api.searchStations({});const timeoutCheck=assert.rejects(timed);for(let i=0;i<3;i++){await tick();assert.equal(clock.live.size,1);assert.equal([...clock.live.values()][0].ms,4000);clock.fire();}await timeoutCheck;assert.equal(calls.length,3);assert.equal(clock.live.size,0,'timeout covers stalled JSON body and leaves no timers');
 // Another request may change the preferred mirror without changing this request's iteration order.
 api=load(apiCode);let release;calls=[];globalThis.fetch=async url=>{calls.push(String(url));const u=new URL(url);if(u.pathname.includes('/stations/')){if(u.hostname.startsWith('de1'))return new Promise(r=>{release=r;});return new Response('[]');}return new Response(u.hostname.startsWith('de1')?'down':'[]',{status:u.hostname.startsWith('de1')?503:200});};
 const first=api.searchStations({});await tick();await api.fetchCountries();release(new Response('down',{status:503}));await first;assert(calls.filter(s=>s.includes('/stations/'))[1].startsWith('https://de2.'));assert.equal(clock.live.size,0);
 console.log('PASS real mirror service: HTTP503/non-JSON/non-array failover, successful empty response, caller cancellation/no extra mirrors, bounded stalled-body timeouts, concurrent stable mirror order, all timers/listeners cleaned.');
} finally {globalThis.fetch=native.fetch;globalThis.setTimeout=native.setTimeout;globalThis.clearTimeout=native.clearTimeout;}
if(root==='dist'){
 const scripts=fs.readdirSync('dist/assets').filter(p=>p.endsWith('.js')).map(p=>fs.readFileSync('dist/assets/'+p,'utf8')).join('\n');
 // The large station list lives in a separate JSON, never a Vite JS import.
 assert(scripts.includes('/catalogue-search.json'));assert(!scripts.includes('sourceUpdatedAt'));
 console.log('PASS dist: saved catalogue is a separate same-origin JSON, not embedded in the application JS.');
}
