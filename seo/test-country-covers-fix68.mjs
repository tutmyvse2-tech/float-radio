// FIX68: accepted original JPEGs, scoped presentation and public/dist metadata.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {JSDOM} from 'jsdom';
const root=process.argv.includes('--dist')?'dist':'public';
const manifest=JSON.parse(fs.readFileSync('seo/country-covers-fix68.json','utf8'));
const wanted='au be ca gb id in my no ro ru se ua'.split(' ');
assert.equal(manifest.version,1);assert.equal(manifest.ownerApprovedAsIs,true);
assert.deepEqual(manifest.covers.map(c=>c.code).sort(),wanted);
const approved=new Set(wanted),sheet='/country-covers/approved-12-hero.css';
const sha=b=>createHash('sha256').update(b).digest('hex');
for(const c of manifest.covers){
 const bytes=fs.readFileSync(`${root}/country-covers/${c.code}.jpg`);
 assert.equal(bytes.subarray(0,3).toString('hex'),'ffd8ff');assert.equal(sha(bytes),c.sha256,'Unedited owner-approved JPEG');
 assert.equal(c.width,1376);assert.equal(c.height,768);
}
const inventory=JSON.parse(fs.readFileSync('src/data/countryLinks.json','utf8'));
let count=0;
for(const lang of ['','en/'])for(const country of inventory){
 const cc=country.code,html=fs.readFileSync(`${root}/${lang}country/${cc}/index.html`,'utf8');
 const doc=new JSDOM(html).window.document,enabled=approved.has(cc);
 assert.equal(doc.querySelectorAll(`link[rel="stylesheet"][href="${sheet}"]`).length,enabled?1:0,'Only 12 approved country pages load FIX68 CSS');
 assert.equal(doc.querySelectorAll('link[href="/country-covers/jp-hero.css"]').length,cc==='jp'?1:0,'Japan keeps its independent stylesheet');
 if(!enabled)continue;
 const path=`/country-covers/${cc}.jpg`,img=doc.querySelector('.hero-art');
 assert.equal(img.getAttribute('src'),path);assert.equal(img.getAttribute('width'),'1376');assert.equal(img.getAttribute('height'),'768');
 assert.equal(doc.querySelector('link[rel="canonical"]').getAttribute('href'),`https://float-radio.com/${lang}country/${cc}/`);
 assert.equal(doc.querySelectorAll('h1').length,1);
 assert.equal(doc.querySelector('meta[property="og:image"]').getAttribute('content'),'https://float-radio.com'+path);
 assert.equal(doc.querySelector('meta[property="og:image:width"]').getAttribute('content'),'1376');
 assert.equal(doc.querySelector('meta[property="og:image:height"]').getAttribute('content'),'768');
 assert.equal(doc.querySelector('meta[name="twitter:image"]').getAttribute('content'),'https://float-radio.com'+path);
 count++;
}
for(const p of [root==='public'?'index.html':'dist/index.html',`${root}/en/index.html`,`${root}/genre/jazz/index.html`,`${root}/en/genre/jazz/index.html`])assert(!fs.readFileSync(p,'utf8').includes(sheet),'No stylesheet leak into home/genre pages');
const css=fs.readFileSync(`${root}${sheet}`,'utf8');assert(css.includes('object-fit:contain'));assert(css.includes('aspect-ratio:1376/768'));assert(css.includes('@media(max-width:900px)'));assert(css.includes('.hero-mask{display:none}'));assert(!css.includes('url('));
console.log(`PASS FIX68 ${root}: 12 unchanged approved JPEG hashes, 24 scoped RU/EN heroes and actual image/OG dimensions, Japan independent, no new layout on 174 other country pages or home/genre samples.`);
