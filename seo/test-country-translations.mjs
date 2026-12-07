// FIX58 batch 2. Offline tests of actual generated pages and bilingual navigation.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {JSDOM} from 'jsdom';
import {build} from 'esbuild';
const root = process.argv.includes('--dist') ? 'dist' : 'public';
const SITE = 'https://float-radio.com';
const added = ['pl','ua','by','cz','sk','at','ch','be','pt','ro'];
const existing = ["us","gb","au","ca","nz","ie","de","fr","nl","it","es","gr","ru","br","mx","gh"];
const en = JSON.parse(fs.readFileSync('seo/texts.en.json','utf8'));
const ruBytes = fs.readFileSync('seo/texts.json');
const ru = JSON.parse(ruBytes);
const hash = value => createHash('sha256').update(value).digest('hex');
assert.equal(hash(ruBytes),'4ec597ac54c0787bcf450eee1450232cbecaa76573b26f00bee190f51f536b4c','RU country/genre source must be byte-identical to installed FIX56');
assert.equal(hash(JSON.stringify(en.genres)),'8a4fce2ebc6dd7ffe748dacfe179db51774bd69763cbbd45404ecb23a328dbf2','EN genre editorial must stay unchanged');
assert.equal(hash(JSON.stringify(Object.fromEntries(existing.map(cc=>[cc,en.countries[cc]])))),'356e69bda585d30c691f33d77bb05bebd10507a26b1f2e0b39d3388883d2d71b','All previous sixteen EN country entries must stay unchanged');
const countries = [...existing,...added];
const coverage = JSON.parse(fs.readFileSync('src/data/englishCountryPages.json','utf8'));
assert.deepEqual(Object.keys(en.countries).sort(),[...countries].sort());
assert.deepEqual([...coverage].sort(),[...countries].sort());
assert.equal(new Set(coverage).size,coverage.length);
// Evaluate the actual runtime URL helper independently of its input list.
const compiled = await build({entryPoints:['src/utils/countryPages.ts'],bundle:true,write:false,platform:'node',format:'cjs'});
const mod={exports:{}};new Function('module','exports',compiled.outputFiles[0].text)(mod,mod.exports);
const runtimeHref=mod.exports.countryPageHref;
const sitemap=fs.readFileSync(`${root}/sitemap.xml`,'utf8');
const allUrls=[...sitemap.matchAll(/<loc>(.*?)<\/loc>/g)].map(m=>m[1]);
assert.equal(new Set(allUrls).size,allUrls.length);
assert.equal(allUrls.length,3804);
assert.equal(allUrls.filter(x=>x.includes('/en/country/')).length,26);
assert.equal(allUrls.filter(x=>x.startsWith(SITE+'/country/')).length,80);
const titles=new Set(),descriptions=new Set();
for(const cc of countries){
 const info=en.countries[cc];
 assert(ru.countries[cc],`RU source required: ${cc}`);
 assert(!titles.has(info.title));assert(!descriptions.has(info.description));titles.add(info.title);descriptions.add(info.description);
 if(added.includes(cc)){
  assert.equal(info.paragraphs.length,ru.countries[cc].paragraphs.length);
  assert.equal(info.faq.length,ru.countries[cc].faq.length);
  assert(info.paragraphs.join(' ').split(/\s+/).length>=100);
  assert(!/[\u0400-\u04ff]/.test(JSON.stringify(info)),`${cc}: Cyrillic leakage`);
  assert(!/TODO|TBD|lorem ipsum|Russian article|guaranteed playback|instant playback|above all windows|no ads in the stream/i.test(JSON.stringify(info)),`${cc}: placeholder or unsafe promise`);
 }
 const relative=`/en/country/${cc}/`,counterpart=`/country/${cc}/`;
 assert.equal(runtimeHref(cc,true),relative);assert.equal(runtimeHref(cc,false),counterpart);
 assert(allUrls.includes(SITE+relative));
 for(const [lang,url,opposite] of [['en',relative,counterpart],['ru',counterpart,relative]]){
  const file=path.join(root,url,'index.html');assert(fs.existsSync(file),file);
  const dom=new JSDOM(fs.readFileSync(file,'utf8'));
  try{
   const doc=dom.window.document;
   assert.equal(doc.documentElement.lang,lang);
   assert.equal(doc.querySelector('link[rel=canonical]').href,SITE+url);
   assert.equal(doc.querySelector('link[hreflang='+ (lang==='en'?'ru':'en') +']').href,SITE+opposite);
   assert.equal(doc.querySelector('link[hreflang=x-default]').href,SITE+counterpart);
   assert(doc.querySelector(`a.lang[href="${opposite}"]`));
   if(lang==='ru')continue;
   assert.equal(doc.title,info.title);assert.equal(doc.querySelector('h1').textContent,info.h1);
   for(const field of ['description','og:description','twitter:description'])assert.equal(doc.querySelector(`meta[${field==='description'?'name':'property'}="${field}"]`)?.content??doc.querySelector(`meta[name="${field}"]`)?.content,info.description);
   assert.deepEqual([...doc.querySelectorAll('.prose p')].map(el=>el.textContent),info.paragraphs);
   const visible=[...doc.querySelectorAll('.faq details')].map(el=>({q:el.querySelector('summary').textContent,a:el.querySelector('p').textContent}));assert.deepEqual(visible,info.faq);
   const schemas=[...doc.querySelectorAll('script[type="application/ld+json"]')].map(el=>JSON.parse(el.textContent));
   const faq=schemas.find(x=>x['@type']==='FAQPage');assert(faq);
   assert.deepEqual(faq.mainEntity.map(q=>({q:q.name,a:q.acceptedAnswer.text})),visible);
   const player=doc.querySelector('header .btn-open');const target=new URL(player.getAttribute('href'),SITE);assert.equal(target.searchParams.get('lang'),'en');assert.equal(target.searchParams.get('country'),cc);
   for(const link of doc.querySelectorAll('a[href^="/en/country/"]')){const href=link.getAttribute('href');assert(fs.existsSync(path.join(root,href,'index.html')),href);}
   for(const link of doc.querySelectorAll('.cards a.card')){
    const href=link.getAttribute('href');assert(/^\/en\/station\/[a-z0-9-]+\/$/.test(href),href);assert(fs.existsSync(path.join(root,href,'index.html')),href);
   }
   assert(!/High bitrate HTTPS|Best FM and online streams|national audience ranking$/.test(doc.querySelector('.badges').textContent));
  }finally{dom.window.close();}
 }
}
for(const cc of Object.keys(ru.countries).filter(x=>!countries.includes(x))){
 assert.equal(runtimeHref(cc,true),`/country/${cc}/`);
 const html=fs.readFileSync(`${root}/country/${cc}/index.html`,'utf8');assert(!html.includes(`hreflang="en" href="${SITE}/en/country/${cc}/"`),cc);
}
console.log(`PASS FIX58 batch 2: ${added.length} new EN translations; 26 EN/80 RU countries; reciprocal language switches/hreflang, FAQ/schema, metadata, sitemap3804, actual runtime URL helper and safe RU fallbacks. RU source, EN genres and all previous sixteen EN entries unchanged.`);
