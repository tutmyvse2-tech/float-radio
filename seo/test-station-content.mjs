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

// FIX54: one reviewed station, shared metadata/visible FAQ, no name-based matches.
{
 const uuid='ce8350cc-19aa-479f-886d-a5260816469b';
 const editorial=JSON.parse(fs.readFileSync(new URL('./station-editorial.json',import.meta.url),'utf8'));
 assert.deepEqual(Object.keys(editorial),[uuid], 'Pilot scope must be reviewed before adding another station');
 const entry=editorial[uuid];assert.equal(entry.source.url,'https://www.peacefmonline.com/services/about');
 for(const lang of ['ru','en']) {
  const copy=entry[lang];assert(copy.paragraphs.length>=3);assert(copy.description.length>0&&copy.description.length<=180);assert(copy.faq.length>=2);
  const file=`public/${lang==='en'?'en/':''}station/${slugs.get(uuid)}/index.html`;
  const dom=new JSDOM(fs.readFileSync(file,'utf8')),doc=dom.window.document;
  try {
   assert.equal(doc.querySelector('meta[name="description"]').content,copy.description);
   for(const selector of ['meta[property="og:description"]','meta[name="twitter:description"]'])assert.equal(doc.querySelector(selector).content,copy.description);
   const paragraphs=[...doc.querySelectorAll('p')].map(p=>p.textContent);
   for(const text of [...copy.paragraphs,copy.listenText,copy.roleText])assert(paragraphs.includes(text));
   const source=[...doc.querySelectorAll('a')].find(a=>a.textContent===copy.sourceLabel);assert(source);assert.equal(source.href,entry.source.url);
   const faq=readSchema(dom.serialize()).find(x=>x['@type']==='FAQPage');
   assert.deepEqual(faq.mainEntity.map(x=>({q:x.name,a:x.acceptedAnswer.text})),copy.faq);
   for(const f of copy.faq)assert(doc.body.textContent.includes(f.q)&&doc.body.textContent.includes(f.a));
   assert(!doc.body.textContent.includes(lang==='en'?'station starts right away':'станция запустится сразу'));
  } finally {dom.window.close();}
 }
 const temp=fs.mkdtempSync(path.join(os.tmpdir(),'float-editorial-fixture-'));
 try {
  fs.mkdirSync(path.join(temp,'seo'),{recursive:true});fs.mkdirSync(path.join(temp,'src/data'),{recursive:true});
  for(const name of ['generate-station-pages.mjs','station-catalog.mjs','service-copy.mjs'])fs.copyFileSync(new URL('./'+name,import.meta.url),path.join(temp,'seo',name));
  fs.writeFileSync(path.join(temp,'src/data/curatedStations.json'),'[]');
  const differentUuid='abcdef01-0000-4000-8000-000000000000';
  const stations=[uuid,differentUuid].map(stationuuid=>({name:'Peace FM',stationuuid,url:'https://example.invalid/stream.mp3',countrycode:'GH',country:'Ghana',tags:'news',votes:1}));
  fs.writeFileSync(path.join(temp,'seo/stations.json'),JSON.stringify({topStations:stations}));
  const render=data=>{fs.writeFileSync(path.join(temp,'seo/station-editorial.json'),JSON.stringify(data));execFileSync(process.execPath,[path.join(temp,'seo/generate-station-pages.mjs')],{cwd:temp,stdio:'pipe'});};
  const read=(id,lang)=>{const map=JSON.parse(fs.readFileSync(path.join(temp,'public/_station-slugs.json'),'utf8'));return fs.readFileSync(path.join(temp,`public/${lang==='en'?'en/':''}station/${map[id.slice(0,8)]}/index.html`),'utf8');};
  render(editorial);
  for(const lang of ['ru','en']) {
   assert(read(uuid,lang).includes(entry[lang].paragraphs[0]));
   assert(!read(differentUuid,lang).includes(entry[lang].paragraphs[0]),'Same name must not inherit editorial');
  }
  const partial=JSON.parse(JSON.stringify(editorial));delete partial[uuid].en;render(partial);
  assert(read(uuid,'en').includes('with a focus on news'));assert(!read(uuid,'en').includes(entry.ru.paragraphs[0]));assert(read(uuid,'ru').includes(entry.ru.paragraphs[0]));
  const escaped=JSON.parse(JSON.stringify(editorial));const text='Literal <img src=x onerror=alert(1)> & "quotes"';
  escaped[uuid].ru.paragraphs=[text];escaped[uuid].ru.faq=[{q:'Literal </script><img src=x>',a:text}];render(escaped);
  const html=read(uuid,'ru'),dom=new JSDOM(html);
  try {assert(dom.window.document.body.textContent.includes(text));assert.equal(dom.window.document.querySelectorAll('img[src="x"]').length,0);assert.equal(readSchema(html).find(x=>x['@type']==='FAQPage').mainEntity[0].acceptedAnswer.text,text);} finally {dom.window.close();}
 } finally {fs.rmSync(temp,{recursive:true,force:true});}
 console.log('PASS FIX54 Peace FM RU/EN: reviewed UUID only, metadata/OG/Twitter parity, three paragraphs, official source, visible/schema FAQ parity; same-name different UUID untouched, missing-language fallback, editorial HTML/script escaping. Offline only.');
}

// FIX55: responsive, local and attributed media belongs only to the reviewed UUID.
{
 const uuid='ce8350cc-19aa-479f-886d-a5260816469b';
 const entry=JSON.parse(fs.readFileSync(new URL('./station-editorial.json',import.meta.url),'utf8'))[uuid];
 const m=entry.media;
 assert.equal(m.width,1200);assert.equal(m.height,523);
 for(const src of [m.src,m.smallSrc]) {
  assert(src.startsWith('/seo-assets/stations/peace-fm-ce8350cc/'));
  assert(fs.statSync(`public${src}`).size<40000);
 }
 for(const lang of ['ru','en']) {
  const html=fs.readFileSync(`public/${lang==='en'?'en/':''}station/${slugs.get(uuid)}/index.html`,'utf8');
  const dom=new JSDOM(html),doc=dom.window.document;
  try {
   const figure=doc.querySelector('figure[data-station-visual]');assert(figure);
   const img=figure.querySelector('img');assert.equal(img.getAttribute('src'),m.src);
   assert.equal(img.getAttribute('width'),String(m.width));assert.equal(img.getAttribute('height'),String(m.height));
   assert.equal(img.getAttribute('alt'),m.alt[lang]);assert(img.getAttribute('srcset').includes('720w'));assert(img.getAttribute('srcset').includes('1200w'));
   assert(figure.textContent.includes(m.caption[lang]));assert(figure.textContent.includes(m.changesLabel[lang]));
   assert(figure.querySelector(`a[href="${m.sourceUrl}"]`));assert(figure.querySelector(`a[href="${m.licenseUrl}"]`));
   assert.equal(doc.querySelector('meta[property="og:image"]').content,`https://float-radio.com${m.src}`);
   const radio=readSchema(html).find(x=>x['@type']==='RadioStation');assert.equal(radio.image,`https://float-radio.com${m.src}`);
   assert(!doc.querySelector('audio,video')); // audio behaviour remains in the app/player
  } finally {dom.window.close();}
 }
 for(const [id,slug] of slugs) if(id!==uuid) for(const lang of ['ru','en']) {
  const html=fs.readFileSync(`public/${lang==='en'?'en/':''}station/${slug}/index.html`,'utf8');
  assert(!html.includes('data-station-visual'));assert(!html.includes('station-has-media'));
 }
 console.log('PASS FIX55: only reviewed UUID RU/EN gets local responsive media, truthful caption, attribution, licence, social image and schema image.');
}

// FIX70: six-page metadata experiment. Head only; UUID/player/schema/body invariants remain above.
{
 const expected = {
  "en/station/jojo-fm-8c4771e5/index.html": {
    "title": "JoJo FM Malawi — Listen Live | Float Radio",
    "description": "Listen to JoJo FM from Malawi in the Float Radio browser player. The catalogue lists news, sports and talk. No account is needed to listen."
  },
  "en/station/cool-fahrenheit-80526599/index.html": {
    "title": "Cool Fahrenheit Thailand — Listen Live | Float Radio",
    "description": "Listen to Cool Fahrenheit from Thailand in the Float Radio browser player. Open the station stream without creating an account."
  },
  "en/station/asempa-fm-68dd5238/index.html": {
    "title": "Asempa FM Ghana — Listen Live | Float Radio",
    "description": "Listen to Asempa FM from Ghana in your browser. The catalogue lists news, politics, sports and entertainment. No listening account is required."
  },
  "en/genre/jazz/index.html": {
    "title": "Jazz Radio Online: Listen to Jazz Stations | Float Radio",
    "description": "Explore jazz radio stations in the Float Radio catalogue, including smooth jazz and instrumental selections. Choose a station and open the browser player."
  },
  "en/station/peace-fm-ce8350cc/index.html": {
    "title": "Peace FM Ghana — Listen Live | Float Radio"
  },
  "station/aaj-tak-news-radio-live-35753750/index.html": {
    "description": "Слушайте Aaj Tak News Radio Live из Индии в браузерном плеере Float Radio. Для прослушивания не нужна обязательная регистрация."
  },
  "en/station/ok-radio-c97e2821/index.html": {
    "title": "OK Radio Serbia — Listen Live Online | Float Radio",
    "description": "Listen to OK Radio from Serbia live in your browser on Float Radio. No signup required."
  },
  "station/ok-radio-c97e2821/index.html": {
    "title": "OK radio — слушать онлайн бесплатно | Float Radio",
    "description": "Слушайте OK radio (Сербия) онлайн. поток по HTTPS, без регистрации, с плавающим окном."
  }
};
 for (const [relative, fields] of Object.entries(expected)) {
  const dom = new JSDOM(fs.readFileSync('public/'+relative,'utf8'));
  const doc = dom.window.document;
  try {
   if (fields.title) {
    assert.equal(doc.title,fields.title);
    assert.equal(doc.querySelector('meta[property="og:title"]').content,fields.title);
    assert.equal(doc.querySelector('meta[name="twitter:title"]').content,fields.title);
   }
   if (fields.description) {
    assert.equal(doc.querySelector('meta[name="description"]').content,fields.description);
    assert.equal(doc.querySelector('meta[property="og:description"]').content,fields.description);
    assert.equal(doc.querySelector('meta[name="twitter:description"]').content,fields.description);
   }
   assert.equal(doc.querySelectorAll('h1').length,1);
   assert.equal(doc.querySelector('link[rel="canonical"]').href,'https://float-radio.com/'+relative.replace(/index\.html$/,''));
  } finally {dom.window.close();}
 }
 console.log('PASS FIX70: exact title/description/social parity on six scoped locale pages; unchanged player IDs tested above.');
}
