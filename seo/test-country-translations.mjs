// FIX59 final country coverage. Offline tests of actual generated pages and bilingual navigation.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {JSDOM} from 'jsdom';
import {build} from 'esbuild';
const root = process.argv.includes('--dist') ? 'dist' : 'public';
const SITE = 'https://float-radio.com';
// The six original entries are intentionally revised with owner approval.
const added = ["us", "gb", "au", "ca", "nz", "ie", "cn", "ar", "tr", "in", "ph", "co", "id", "ae", "cl", "rs", "hu", "bg", "hr", "dk", "se", "pe", "kw", "za", "no", "ba", "il", "tw", "ve", "lv", "np", "ec", "ug", "uy", "bo", "hn", "ke", "do", "fi", "th", "jp", "lb", "ng", "dz", "py", "ee", "al", "md", "lt", "gt", "tz", "sv", "zm", "pa", "ni", "my", "ao", "mw", "ma", "cy"];
const existing = ["de", "fr", "nl", "it", "es", "gr", "ru", "br", "mx", "gh", "pl", "ua", "by", "cz", "sk", "at", "ch", "be", "pt", "ro"];
const en = JSON.parse(fs.readFileSync('seo/texts.en.json','utf8'));
const ruBytes = fs.readFileSync('seo/texts.json');
const ru = JSON.parse(ruBytes);
const hash = value => createHash('sha256').update(value).digest('hex');
const acceptedCodes = ["us", "de", "fr", "ru", "gr", "cn", "gb", "it", "es", "au", "ca", "br", "mx", "nl", "ar", "pl", "ro", "tr", "in", "ph", "ch", "co", "id", "ae", "be", "cl", "pt", "at", "rs", "hu", "bg", "ua", "hr", "cz", "dk", "se", "pe", "ie", "nz", "kw", "za", "no", "ba", "il", "tw", "ve", "lv", "np", "ec", "sk", "ug", "gh", "by", "uy", "bo", "hn", "ke", "do", "fi", "th", "jp", "lb", "ng", "dz", "py", "ee", "al", "md", "lt", "gt", "tz", "sv", "zm", "pa", "ni", "my", "ao", "mw", "ma", "cy"];
const newCodes = ["bd", "eg", "et", "hk", "iq", "ir", "jm", "kg", "kr", "kz", "mk", "mu", "mz", "nc", "qa", "sa", "sy", "tn", "ye"];
assert.equal(hash(JSON.stringify({...ru,countries:Object.fromEntries(acceptedCodes.map(cc=>[cc,ru.countries[cc]]))})),'c8279a3063bd20165650114df8ebd19455ad4038e25544aa18b11596d0b16554','All 80 accepted RU entries and other RU sections unchanged');
assert.equal(hash(JSON.stringify({...en,countries:Object.fromEntries(["us", "gb", "au", "ca", "nz", "ie", "de", "fr", "nl", "it", "es", "gr", "ru", "br", "mx", "gh", "pl", "ua", "by", "cz", "sk", "at", "ch", "be", "pt", "ro", "cn", "ar", "tr", "in", "ph", "co", "id", "ae", "cl", "rs", "hu", "bg", "hr", "dk", "se", "pe", "kw", "za", "no", "ba", "il", "tw", "ve", "lv", "np", "ec", "ug", "uy", "bo", "hn", "ke", "do", "fi", "th", "jp", "lb", "ng", "dz", "py", "ee", "al", "md", "lt", "gt", "tz", "sv", "zm", "pa", "ni", "my", "ao", "mw", "ma", "cy"].map(cc=>[cc,en.countries[cc]]))})),'541a589ce827773b248910747772dc0f507fc62fa23f587eb20dc2fcd388f7bc','All 80 accepted EN entries and other EN sections unchanged');
assert.equal(hash(JSON.stringify(en.genres)),'8a4fce2ebc6dd7ffe748dacfe179db51774bd69763cbbd45404ecb23a328dbf2','EN genre editorial must stay unchanged');
assert.equal(hash(JSON.stringify(Object.fromEntries(existing.map(cc=>[cc,en.countries[cc]])))),'9763fe7e95bc7dfb686f2071f6b9bfea888bcfc52634000e38f603324cd50d6d','Twenty accepted FIX57/FIX58 EN entries must stay unchanged');
const countries = [...existing,...added,...newCodes];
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
assert.equal(allUrls.length,3896);
assert.equal(allUrls.filter(x=>x.includes('/en/country/')).length,99);
assert.equal(allUrls.filter(x=>x.startsWith(SITE+'/country/')).length,99);
const titles=new Set(),descriptions=new Set();
for(const cc of countries){
 const info=en.countries[cc];
 assert(ru.countries[cc],`RU source required: ${cc}`);
 assert(!titles.has(info.title));assert(!descriptions.has(info.description));titles.add(info.title);descriptions.add(info.description);
 if(added.includes(cc)||newCodes.includes(cc)){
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
console.log(`PASS FIX63: accepted 80 RU/EN entries retained, 19 additions; 99 EN/99 RU countries; reciprocal language switches/hreflang, FAQ/schema, metadata, sitemap3896 and actual runtime URL helper. All accepted RU/EN source entries and genres unchanged.`);
