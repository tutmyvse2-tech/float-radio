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

} finally {globalThis.fetch=native.fetch;globalThis.setTimeout=native.setTimeout;globalThis.clearTimeout=native.clearTimeout;}
await import('./test-catalogue-transport.mjs');
await import('./test-station-aliases.mjs');
if(root==='dist'){
 const scripts=fs.readdirSync('dist/assets').filter(p=>p.endsWith('.js')).map(p=>fs.readFileSync('dist/assets/'+p,'utf8')).join('\n');
 // The large station list lives in a separate JSON, never a Vite JS import.
 assert(scripts.includes('/catalogue-search.json'));assert(!scripts.includes('sourceUpdatedAt'));
 console.log('PASS dist: saved catalogue is a separate same-origin JSON, not embedded in the application JS.');
}
