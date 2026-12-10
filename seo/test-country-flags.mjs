// FIX63: actual generated pages, preserved catalogue and explicit UM exclusion.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {JSDOM} from 'jsdom';
import {loadStationCatalog,buildStationSlugs} from './station-catalog.mjs';
const out=process.argv.includes('--dist')?'dist':'public';
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const baseline=read('seo/country-flags-fix63-baseline.json');
const codes='bd eg et hk iq ir jm kg kr kz mk mu mz nc qa sa sy tn ye'.split(' ');
const flags='bd et hk kr mk mu mz qa sy ye'.split(' ');
const data=read('seo/stations.json');
assert.equal(hash({...data,countries:Object.fromEntries(baseline.oldCountries.map(cc=>[cc,data.countries[cc]]))}),baseline.originalCacheHash,'Original cache records, pools and timestamp unchanged');
const all=loadStationCatalog(),slugs=buildStationSlugs(all);
assert.equal(all.length,baseline.catalogueCount);
assert.equal(hash([...all].sort((a,b)=>a.stationuuid.localeCompare(b.stationuuid))),baseline.catalogueHash,'Every complete station object unchanged');
assert.equal(hash([...slugs].sort()),baseline.slugsHash,'All station URLs unchanged');
const inventory=read('src/data/countryLinks.json');
assert.equal(inventory.length,99);
assert.equal(hash(inventory.slice(0,80)),baseline.originalCountryLinksHash);
const ru=read('seo/texts.json'),en=read('seo/texts.en.json');
const manifest=read('seo/flag-assets-fix63.json');
assert.deepEqual(manifest.codes.map(x=>x.code),flags);
assert(fs.readFileSync(`${out}/flags/LICENSE-FIX63.txt`,'utf8').includes('MIT License'));
for(const item of manifest.codes){
 const bytes=fs.readFileSync(`${out}/flags/${item.code}.png`);
 assert.equal(bytes.subarray(1,4).toString(),'PNG');assert.equal(bytes.readUInt32BE(16),80);assert.equal(bytes.readUInt32BE(20),80);
 assert.equal(createHash('sha256').update(bytes).digest('hex'),item.pngSha256);
 assert(fs.existsSync(`${out}/flags/${item.code}.svg`));
}
for(const cc of inventory.map(c=>c.code))assert(fs.existsSync(`${out}/flags/${cc}.png`));
let pages=0,stationChecks=0;
for(const cc of codes){
 assert(data.countries[cc].length>0);
 assert(data.countries[cc].every(s=>s.countrycode.toLowerCase()===cc));
 for(const lang of ['ru','en']){
  const prefix=lang==='en'?'/en':'';const url=`${prefix}/country/${cc}/`;
  const dom=new JSDOM(fs.readFileSync(path.join(out,url,'index.html'),'utf8'));
  const d=dom.window.document,info=(lang==='en'?en:ru).countries[cc];
  assert(d.querySelector(`.eyebrow img[src="/flags/${cc}.png"]`),url);
  assert(!/Лучшие|Топ-\d|лучших станций|Высокий битрейт/.test(d.querySelector('main').textContent));
  assert.equal(d.querySelector('link[rel=canonical]').href,'https://float-radio.com'+url);
  assert(!d.querySelector('meta[name=robots]')?.content.includes('noindex'));
  assert.deepEqual([...d.querySelectorAll('.prose p')].map(x=>x.textContent),info.paragraphs);
  assert.equal(d.querySelectorAll(lang==='en'?'.faq details':'.faq-item').length,info.faq.length);
  const cards=[...d.querySelectorAll('[data-country-station] [data-country-info]')];assert(cards.length>0,url);
  for(const a of cards){const href=a.getAttribute('href');if(href.includes('/station/'))assert(fs.existsSync(path.join(out,href,'index.html')),href);}
  dom.window.close();pages++;
 }
}
for(const s of all.filter(s=>codes.includes(String(s.countrycode).toLowerCase()))){
 for(const prefix of ['', '/en']){
  const dom=new JSDOM(fs.readFileSync(`${out}${prefix}/station/${slugs.get(s.stationuuid)}/index.html`,'utf8'));
  assert(dom.window.document.querySelector(`.meta img[src="/flags/${s.countrycode.toLowerCase()}.png"]`),s.name);
  dom.window.close();stationChecks++;
 }
}
// UM is an owner-approved unresolved exception, not invented or silently reassigned.
assert(!ru.countries.um&&!en.countries.um&&!inventory.some(c=>c.code==='um'));
assert(!fs.existsSync(`${out}/country/um/index.html`));
assert(!fs.existsSync(`${out}/en/country/um/index.html`));
assert(!fs.existsSync(`${out}/flags/um.png`));
assert.equal(all.filter(s=>s.countrycode==='UM').length,1);
assert(/farda/i.test(all.find(s=>s.countrycode==='UM').name));
const sitemap=fs.readFileSync(`${out}/sitemap.xml`,'utf8');
assert.equal([...sitemap.matchAll(/<loc>/g)].length,3896);
assert(!/\/country\/um\//.test(sitemap));
console.log(`PASS FIX63 ${out}: ${pages} new country pages, ${stationChecks} station flag placements, 10 PNG+SVG pairs, 99 country links, 3896 sitemap URLs; 1812 station objects/slugs and all original cache pools unchanged. UM explicitly excluded.`);

// FIX68 cover checks run in the existing public/dist build gate.
await import('./test-country-covers-fix68.mjs');
