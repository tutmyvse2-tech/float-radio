// Local deterministic checks; no provider or web calls.
import assert from 'node:assert/strict';
import fs from 'node:fs';
const metadata=JSON.parse(fs.readFileSync(new URL('./home-metadata.json',import.meta.url),'utf8'));
// FIX51: owner-approved English homepage copy; RU and non-home pages stay unchanged.
assert.deepEqual(metadata.en, {
 title: 'Float Radio — Online Radio by Country and Genre',
 description: 'Listen to internet radio in your browser with Float Radio. Find stations by country and genre, save favorites, and switch between English and Russian.',
});
assert.equal(metadata.en.title.length,47);
assert.equal(metadata.en.description.length,150);
const dist=process.argv.includes('--dist');
const decode=s=>s.replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&amp;/g,'&');
for(const lang of ['ru','en']){
 const expected=metadata[lang];assert(expected.title.length>0&&expected.title.length<=80);assert(expected.description.length>0&&expected.description.length<=180);
 const file=dist?(lang==='ru'?'dist/index.html':'dist/en/index.html'):(lang==='ru'?'index.html':'public/en/index.html');
 const html=fs.readFileSync(file,'utf8'),head=html.split('</head>')[0];
 const title=[...head.matchAll(/<title>([\s\S]*?)<\/title>/g)];assert.equal(title.length,1,file+' title unique');assert.equal(decode(title[0][1]),expected.title);
 function tag(attribute,key,value){const items=[...head.matchAll(new RegExp(`<meta ${attribute}="${key}" content="([^"]*)"[^>]*>`,'g'))];assert.equal(items.length,1,file+' '+key+' unique');assert.equal(decode(items[0][1]),value,file+' '+key);}
 tag('name','description',expected.description);tag('property','og:title',expected.title);tag('property','og:description',expected.description);tag('name','twitter:title',expected.title);tag('name','twitter:description',expected.description);
 const canonical=lang==='ru'?'https://float-radio.com/':'https://float-radio.com/en/';
 assert(head.includes(`<link rel="canonical" href="${canonical}"`));assert(head.includes('hreflang="ru" href="https://float-radio.com/"'));assert(head.includes('hreflang="en" href="https://float-radio.com/en/"'));assert(head.includes('hreflang="x-default" href="https://float-radio.com/en/"'));
 tag('property','og:url',canonical);
 const blocks=[...head.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].flatMap(x=>{const value=JSON.parse(x[1]);return Array.isArray(value)?value:[value]});
 const app=blocks.filter(x=>x['@type']==='WebApplication'&&x.url===canonical);assert.equal(app.length,1);assert.equal(app[0].description,expected.description);assert.equal(app[0].inLanguage,lang);
 const websites=blocks.filter(x=>x['@type']==='WebSite');
 if(lang==='ru'){
  assert.equal(websites.length,1,'site-name schema appears once on the domain homepage');
  assert.equal(websites[0].name,'Float Radio');assert.equal(websites[0].url,'https://float-radio.com/');
 }else assert.equal(websites.length,0,'domain-level site-name schema is omitted from the /en/ subdirectory');
 assert(!expected.title.includes('M3U')&&!expected.description.includes('M3U'));
}
console.log('PASS homepage metadata '+(dist?'dist':'source/generated')+': approved RU/EN title+description, OG/Twitter/JSON-LD parity, lengths, unique tags and unchanged canonical/hreflang. No AI calls.');
