// Same application/assets on / and /en/. Never redirect or duplicate the player.
import fs from 'node:fs';
import {STYLE_CATALOG,stylePath} from './genre-content.mjs';
const dist=process.argv.includes('--dist'), input=dist?'dist/index.html':'index.html', output=dist?'dist/en/index.html':'public/en/index.html';
const metadata=JSON.parse(fs.readFileSync(new URL('./home-metadata.json',import.meta.url),'utf8')).en;
const texts=JSON.parse(fs.readFileSync('seo/texts.en.json','utf8'));
const esc=s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
let html=fs.readFileSync(input,'utf8');
html=html.replace(/<html lang="ru"/,'<html lang="en"').replace(/<title>[\s\S]*?<\/title>/,()=>`<title>${esc(metadata.title)}</title>`);
for(const [attr,key,value] of [
 ['name','description',metadata.description],['property','og:title',metadata.title],['property','og:description',metadata.description],['name','twitter:title',metadata.title],['name','twitter:description',metadata.description],['property','og:url','https://float-radio.com/en/'],['property','og:locale','en_US'],['property','og:locale:alternate','ru_RU'],
]) html=html.replace(new RegExp(`<meta ${attr}="${key}" content="[^"]*"\\s*\\/?>`),()=>`<meta ${attr}="${key}" content="${esc(value)}" />`);
html=html.replace('<link rel="canonical" href="https://float-radio.com/"','<link rel="canonical" href="https://float-radio.com/en/"');
html=html.replace('<link rel="alternate" hreflang="x-default" href="https://float-radio.com/"','<link rel="alternate" hreflang="x-default" href="https://float-radio.com/en/"');
html=html.replace(/\s*<meta name="keywords"[^>]*>/,'');
html=html.replace(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g,(whole,text)=>{const data=JSON.parse(text);if(data['@type']==='WebSite'&&data.url==='https://float-radio.com/')return '';if(data['@type']!=='WebApplication')return whole;data.name=metadata.title;data.description=metadata.description;data.inLanguage='en';data.url='https://float-radio.com/en/';delete data.keywords;if(data.offers)data.offers.priceCurrency='USD';return `<script type="application/ld+json">${JSON.stringify(data).replace(/</g,'\\u003c')}</script>`;});
// Searchable English fallback is replaced by the real React application on mount.
// Only use approved homepage facts; retain links to existing English SEO pages.
const countries=Object.entries(texts.countries||{}).filter(([code])=>fs.existsSync(`public/en/country/${code}/index.html`)).map(([code,data])=>`<a class="chip" href="/en/country/${esc(code)}/">${esc(data.name||code.toUpperCase())}</a>`).join('\n');
const genres=Object.entries(STYLE_CATALOG).map(([slug,data])=>`<a class="chip" href="${esc(stylePath(slug,'en'))}">${esc(texts.genres?.[slug]?.label||data.labelEn||slug)}</a>`).join('\n');
const shell=`<div id="root"><div class="shell" id="seo-shell" lang="en"><h1>${esc(metadata.title)}</h1><p class="lead">${esc(metadata.description)} Listen in the background while you work or study, with a floating player close at hand.</p><h2>Radio by country</h2><div class="chips">${countries}</div><h2>Radio by genre</h2><div class="chips">${genres}</div></div></div>\n    `;
const rootStart=html.indexOf('<div id="root">');
if(rootStart<0)throw Error('English home: source application root not found');
const bodyEntry=html.indexOf('<script type="module"',rootStart), legal=html.indexOf('<!-- FR LEGAL START -->',rootStart);
const boundary=[bodyEntry,legal,html.indexOf('</body>',rootStart)].filter(i=>i>=0).sort((a,b)=>a-b)[0];
const rootEnd=html.lastIndexOf('</div>',boundary);
if(rootEnd<rootStart)throw Error('English home: closing application root not found');
html=html.slice(0,rootStart)+shell+html.slice(rootEnd+6);
if(dist&&html.includes('src="/src/main.tsx"'))throw Error('English home: source entry leaked into dist');
fs.mkdirSync(output.slice(0,output.lastIndexOf('/')),{recursive:true});fs.writeFileSync(output,html);
console.log(`PASS ${output}: full shared React app, English fallback/metadata, absolute assets; no redirects.`);
