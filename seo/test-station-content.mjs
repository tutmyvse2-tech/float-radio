// FIX52: offline regression tests of actual station HTML, including empty/tag-only inputs.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { JSDOM } from 'jsdom';
import { loadStationCatalog, buildStationSlugs } from './station-catalog.mjs';

const generator = fileURLToPath(new URL('./generate-station-pages.mjs', import.meta.url));
const technical = /##browserfriendly/i;
const readSchema = html => [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)]
  .flatMap(m => { const json = JSON.parse(m[1]); return Array.isArray(json) ? json : [json]; });
const all = loadStationCatalog();
const slugs = buildStationSlugs(all);
let count = 0;
for (const station of all) {
  for (const lang of ['ru', 'en']) {
    const href = `${lang === 'en' ? '/en' : ''}/station/${slugs.get(station.stationuuid)}/`;
    const html = fs.readFileSync(`public${href}index.html`, 'utf8');
    assert(!technical.test(html), href + ': technical tag leak');
    assert(html.includes(`<link rel="canonical" href="https://float-radio.com${href}"`));
    assert(html.includes(`/?play=${station.stationuuid}&amp;lang=${lang}`), href + ': play link');
    const radio = readSchema(html).find(x => x['@type'] === 'RadioStation');
    assert(radio, href + ': RadioStation missing');
    assert(!String(radio.genre || '').startsWith('##'), href + ': technical schema genre');
    if (lang === 'en') assert(!/is a (?:entertainment|ambient|electronic) radio station/i.test(html), href);
    count++;
  }
}
console.log(`PASS ${count} real RU/EN station pages: canonical, exact UUID/language play links, parsed schema, no browserfriendly leak.`);

// Generate independent fixtures using the real generator, not a copied filtering implementation.
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'float-station-content-'));
const fixtures = [
  {name:'Qmusic fixture', tags:' ##browserfriendly , mix,pop,top 40', genre:'mix'},
  {name:'Peace fixture', tags:'entertainment,music,news', genre:'entertainment'},
  {name:'Technical only', tags:' ##browserfriendly,##future-code ', genre:null},
  {name:'Empty tags', tags:'', genre:null},
  {name:'Missing tags', genre:null},
  {name:'Filter before limit', tags:'##one,##two,##three,##four,pop,rock,jazz,news,talk', genre:'pop', four:true},
  {name:'Real hashtag', tags:'#80s,pop', genre:'#80s'},
  {name:'Rock & <Talk> "quoted"', tags:'##BROWSERFRIENDLY,rock & roll', genre:'rock & roll', country:''},
];
try {
  fs.mkdirSync(path.join(dir, 'seo'), {recursive:true});
  fs.mkdirSync(path.join(dir, 'src/data'), {recursive:true});
  const stations = fixtures.map((f, i) => ({...f, stationuuid:`${String(i+1).padStart(8,'0')}-0000-4000-8000-000000000000`, url:'https://example.invalid/radio.mp3', countrycode:f.country === '' ? '' : 'GH', country:f.country === '' ? '' : 'Ghana', votes:100-i}));
  fs.writeFileSync(path.join(dir,'seo/stations.json'), JSON.stringify({topStations:stations, countries:{}, genres:{}}));
  fs.writeFileSync(path.join(dir,'src/data/curatedStations.json'), '[]');
  fs.writeFileSync(path.join(dir,'seo/texts.json'), JSON.stringify({countries:{gh:{nameRu:'Гана', nameEn:'Ghana'}}}));
  execFileSync(process.execPath, [generator], {cwd:dir, stdio:'pipe'});
  const map = JSON.parse(fs.readFileSync(path.join(dir,'public/_station-slugs.json'),'utf8'));
  for (const station of stations) for (const lang of ['ru','en']) {
    const slug = map[station.stationuuid.slice(0,8)];
    const html = fs.readFileSync(path.join(dir,`public/${lang==='en'?'en/':''}station/${slug}/index.html`),'utf8');
    const dom = new JSDOM(html), doc = dom.window.document;
    try {
      assert(!/##(?:browserfriendly|future-code|one|two|three|four)/i.test(html));
      assert.equal(doc.querySelector('h1').textContent, `${station.name}${lang==='en'?' — listen online':' — слушать онлайн'}`);
      const radio = readSchema(html).find(x=>x['@type']==='RadioStation');
      const expectedGenre = station.genre === null ? undefined : lang==='en' ? station.genre[0].toUpperCase()+station.genre.slice(1) : station.genre;
      assert.equal(radio.genre, expectedGenre);
      const text = doc.body.textContent;
      assert(!text.includes('a entertainment radio station'));
      if (lang==='en' && station.genre) assert(text.includes(`with a focus on ${station.genre}`));
      if (lang==='en' && !station.genre) assert(text.includes(`${station.name} is a radio station from Ghana.`));
      if (station.four) {
        // Check the station facts field as well as genre; filtering must precede slice(0,4).
        const row = [...doc.querySelectorAll('.spec')].find(x=>x.textContent.startsWith(lang==='en'?'Tags':'Теги'));
        assert(row && /pop.*rock.*jazz.*news/i.test(row.textContent));
        assert(!row.textContent.includes('talk'));
      }
      const faq = readSchema(html).find(x=>x['@type']==='FAQPage');
      for (const entry of faq.mainEntity) {
        assert(text.includes(entry.name)); assert(text.includes(entry.acceptedAnswer.text));
      }
    } finally { dom.window.close(); }
  }
  console.log('PASS 16 fixture pages: technical-only/empty/missing tags, unknown technical markers, filter before limit, real #80s retained, HTML escaping, optional country, visible/schema FAQ parity. No network/media/AI.');
} finally { fs.rmSync(dir, {recursive:true,force:true}); }
