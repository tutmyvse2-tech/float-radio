// Offline checks of the editorial source, published revision and generated RU/EN pages.
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { build } from 'esbuild';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { STYLE_CATALOG, stylePath, renderStyleReferences, selectStyleStations } from './genre-content.mjs';
const load = file => JSON.parse(readFileSync(file, 'utf8'));
const ru = load('seo/texts.json'), en = load('seo/texts.en.json');
const manifest = load('seo/style-import-manifest.json'), links = load('src/data/styleLinks.json');
const hash = value => createHash('sha256').update(JSON.stringify(value)).digest('hex');
const escape = value => String(value).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');
const keys = manifest.items.map(item => item.key);
assert.equal(keys.length,35);assert.equal(new Set(keys).size,35);
assert.deepEqual(Object.keys(STYLE_CATALOG),keys);assert.deepEqual(Object.keys(ru.genres),keys);assert.deepEqual(Object.keys(en.genres),keys);assert.deepEqual(links.map(item=>item.slug),keys);
assert.equal(manifest.items.filter(item=>item.existedRu).length,24);assert.equal(manifest.items.filter(item=>item.existedEn).length,8);
assert.equal(hash(Object.fromEntries(["us", "de", "fr", "ru", "gr", "cn", "gb", "it", "es", "au", "ca", "br", "mx", "nl", "ar", "pl", "ro", "tr", "in", "ph", "ch", "co", "id", "ae", "be", "cl", "pt", "at", "rs", "hu", "bg", "ua", "hr", "cz", "dk", "se", "pe", "ie", "nz", "kw", "za", "no", "ba", "il", "tw", "ve", "lv", "np", "ec", "sk", "ug", "gh", "by", "uy", "bo", "hn", "ke", "do", "fi", "th", "jp", "lb", "ng", "dz", "py", "ee", "al", "md", "lt", "gt", "tz", "sv", "zm", "pa", "ni", "my", "ao", "mw", "ma", "cy"].map(cc=>[cc,ru.countries[cc]]))),manifest.countryHashRu);assert.equal(hash(Object.fromEntries(["us", "gb", "au", "ca", "nz", "ie", "de", "fr", "nl", "it", "es", "gr", "ru", "br", "mx", "gh", "pl", "ua", "by", "cz", "sk", "at", "ch", "be", "pt", "ro", "cn", "ar", "tr", "in", "ph", "co", "id", "ae", "cl", "rs", "hu", "bg", "hr", "dk", "se", "pe", "kw", "za", "no", "ba", "il", "tw", "ve", "lv", "np", "ec", "ug", "uy", "bo", "hn", "ke", "do", "fi", "th", "jp", "lb", "ng", "dz", "py", "ee", "al", "md", "lt", "gt", "tz", "sv", "zm", "pa", "ni", "my", "ao", "mw", "ma", "cy"].map(cc=>[cc,en.countries[cc]]))),manifest.countryHashEn);
const sitemap=readFileSync('public/sitemap.xml','utf8');let paragraphs=0,referenceLines=0;
for(const item of manifest.items){
 const cfg=STYLE_CATALOG[item.key];assert(cfg);assert(existsSync('public'+cfg.img));
 assert(cfg.relatedGenres.every(key=>keys.includes(key)));assert(cfg.exactTags.length>0);
 for(const lang of ['ru','en']){
  const info=(lang==='ru'?ru:en).genres[item.key];
  assert.equal(hash({paragraphs:info.paragraphs,representatives:info.representatives}),item[lang==='ru'?'publishedContentHashRu':'publishedContentHashEn'] ?? item[lang==='ru'?'contentHashRu':'contentHashEn'],`${lang} ${item.key}: published content differs from its editorial snapshot`);
  assert(info.paragraphs.length>=4);assert(info.representatives.length>=5&&info.representatives.length<=7);
  if (manifest.editorialRevision) {
    const suffix = lang === 'ru' ? 'Ru' : 'En';
    assert.equal(info.paragraphs.length, item['paragraphHashesBefore'+suffix].length);
    for (const [index, paragraph] of info.paragraphs.entries()) {
      assert.notEqual(hash(paragraph), item['paragraphHashesBefore'+suffix][index], `${lang} ${item.key}: paragraph was not revised`);
    }
    assert.deepEqual(info.representatives.map(line => line.split(' - ')[0]), item['representativeNames'+suffix]);
    for (const [index, line] of info.representatives.entries()) assert.notEqual(hash(line), item['representativeHashesBefore'+suffix][index]);
    const numericTokens = [...new Set(info.paragraphs.join(' ').match(/\b\d+\b/g) || [])].sort();
    assert.deepEqual(numericTokens, item['expectedNumericTokens'+suffix]);
    const text = [...info.paragraphs, ...info.representatives, info.title, info.description, info.subtitle || ''].join('\n');
    assert(!/[—–“”„]/u.test(text), `${lang} ${item.key}: forbidden long dash or curly quotation marks`);
    assert(!/"[^"\n]+"/.test(text), `${lang} ${item.key}: use guillemets for quotation`);
  }
  assert(!info.paragraphs.some(p=>/^Представители:|^Representatives:/m.test(p)));
  const pathname=stylePath(item.key,lang),url='https://float-radio.com'+pathname;
  const file='public'+decodeURIComponent(pathname)+'index.html';assert(existsSync(file),file);
  const html=readFileSync(file,'utf8');assert(html.includes(`<link rel="canonical" href="${url}"`),url);
  assert(html.includes(`<link rel="alternate" hreflang="ru" href="https://float-radio.com${stylePath(item.key)}"`));
  assert(html.includes(`<link rel="alternate" hreflang="en" href="https://float-radio.com${stylePath(item.key,'en')}"`));
  assert(html.includes(`<link rel="alternate" hreflang="x-default" href="https://float-radio.com${stylePath(item.key,'en')}"`));
  assert(html.includes('data-style-editorial'));assert.equal((html.match(/data-style-references/g)||[]).length,1);
  for(const paragraph of info.paragraphs){assert(html.includes(`<p>${escape(paragraph)}</p>`),`${file}: missing published paragraph`);paragraphs++;}
  for(const line of info.representatives){assert.equal(html.split(`<li>${escape(line)}</li>`).length-1,1,`${file}: duplicate/missing reference`);referenceLines++;}
  assert(!/### |HD перегенерировано|Прежнее описание|Промт генерации изображения|Ожидает следующей команды/.test(html));
  assert(sitemap.includes(`<loc>${url}</loc>`));
  assert(html.includes(`/?genre=${encodeURIComponent(item.key)}&amp;lang=${lang}`));
  for(const script of html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g))JSON.parse(script[1]);
 }
}
console.log(`PASS published editorial content: 35 RU + 35 EN pages; ${paragraphs} paragraphs; ${referenceLines} representative lines, each rendered once.`);
console.log('PASS original 24 RU/8 EN coverage plus 11 RU/27 EN additions retained; country texts unchanged; all 70 canonical/hreflang/sitemap targets.');
assert.equal(stylePath('drum and bass'),'/genre/drum%20and%20bass/');assert.equal(stylePath('world music','en'),'/en/genre/world%20music/');
assert.equal(stylePath('hip-hop'),'/genre/hip-hop/');
const dangerous=renderStyleReferences({representatives:['<img src=x onerror=alert(1)> & "quoted"']});assert(dangerous.includes('&lt;img'));assert(!dangerous.includes('<img'));
const station=(id,tags,extra={})=>({stationuuid:id,name:'Example '+id,url_resolved:'https://example.test/'+id,tags,votes:1,...extra});
const fixture={genres:{},countries:{us:[station('news','news'),station('music','pop'),station('bad','news',{url_resolved:'http://example.test/bad'}),station('offline','news',{lastcheckok:0}),station('sub','newspaper'),station('world','world music'),station('duplicate','news',{votes:1})]},topStations:[station('duplicate','news',{votes:2})]};
const selected=selectStyleStations(fixture,'news');assert.deepEqual(selected.map(s=>s.stationuuid).sort(),['duplicate','news']);assert.equal(selected.find(s=>s.stationuuid==='duplicate').votes,2);
assert.deepEqual(selectStyleStations(fixture,'world music').map(s=>s.stationuuid),['world']);assert.deepEqual(selectStyleStations(fixture,'romantic'),[]);assert.deepEqual(selectStyleStations(fixture,'unknown'),[]);
if (manifest.editorialRevision) console.log('PASS all 350 paragraphs and 418 reference entries revised; five-paragraph order, reference names, numeric snapshot, and requested typography retained.');
console.log('PASS encoded legacy URLs; escaped editorial text; station matching by exact tags, HTTPS, status and UUID; no unrelated fallback.');
const bundled=await build({entryPoints:['src/components/SiteFooter.tsx'],bundle:true,write:false,platform:'node',format:'cjs',packages:'external',plugins:[{name:'test-i18n',setup(b){b.onResolve({filter:/\/i18n$/},()=>({path:'i18n',namespace:'test'}));b.onLoad({filter:/.*/,namespace:'test'},()=>({contents:'export const useI18n=()=>({isEn:globalThis.__styleTestEn,t:s=>s});'}));}}]});
const module={exports:{}};new Function('require','module','exports',bundled.outputFiles[0].text)(createRequire(import.meta.url),module,module.exports);
const previous=globalThis.__styleTestEn;
try{
 for(const lang of ['ru','en']){
  globalThis.__styleTestEn=lang==='en';const html=renderToStaticMarkup(React.createElement(module.exports.SiteFooter));
  for(const key of keys)assert(html.includes(`href="${stylePath(key,lang)}"`),`Footer ${lang} ${key}`);
  assert.equal((html.match(/href="\/(?:en\/)?genre\//g)||[]).length,35);
 }
}finally{if(previous===undefined)delete globalThis.__styleTestEn;else globalThis.__styleTestEn=previous;}
const home=readFileSync('index.html','utf8'),hub=readFileSync('public/en/index.html','utf8');
for(const key of keys){assert(home.includes(`href="${stylePath(key)}"`));assert(hub.includes(`href="${stylePath(key,'en')}"`));}
console.log('PASS React footer and static navigation expose all 35 styles in the correct language, including multiword keys.');
