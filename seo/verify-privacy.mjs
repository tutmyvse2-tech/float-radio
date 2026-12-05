import { readFileSync, existsSync, readdirSync } from 'node:fs';
import path from 'node:path';
const dist = process.argv.includes('--dist');
function walk(dir) { return existsSync(dir) ? readdirSync(dir,{withFileTypes:true}).flatMap(d => d.isDirectory()?walk(path.join(dir,d.name)):[path.join(dir,d.name)]) : []; }
const files = dist ? walk('dist').filter(f=>f.endsWith('.html') && !/[\\/]admin[\\/]/.test(f)) : ['index.html',...walk('public').filter(f=>f.endsWith('.html') && !/[\\/]admin[\\/]/.test(f))];
const errors = [];let count=0;
for (const file of files) {
  const html = readFileSync(file,'utf8');
  if (/mc\.yandex\.(?:ru|com)|\bym\(\s*114808337/.test(html)) errors.push(`${file}: unconditional analytics reference`);
  if ((html.match(/src="\/privacy-consent\.js"/g)||[]).length!==1) errors.push(`${file}: missing or duplicate consent gate`);
  if ((html.match(/<footer\b[^>]*\bdata-fr-legal-footer(?:\s|=|>)/g)||[]).length!==1) errors.push(`${file}: missing/duplicate static legal footer`);
  if (!html.includes('data-fr-consent-open')) errors.push(`${file}: no way to change analytics choice`);
  count++;
}
const base = dist ? 'dist' : 'public';
for (const rel of ['about/index.html','en/about/index.html']) {
  const html=readFileSync(base+'/'+rel,'utf8');
  if (!html.includes('id="contacts"')||!html.includes('id="dmca"')) errors.push(`${rel}: missing legal anchors`);
}
for (const rel of ['privacy/index.html','en/privacy/index.html']) {
  if (!existsSync(base+'/'+rel)) {errors.push('Missing draft '+rel);continue;}
  if (!/name="robots" content="noindex,follow"/.test(readFileSync(base+'/'+rel,'utf8'))) errors.push('Pending-owner draft must be noindex: '+rel);
}
const consent=readFileSync(base+'/privacy-consent.js','utf8');
for (const token of ['webvisor: false','clickmap: false','trackLinks: false','sendTitle: false','defer: true','if (!granted() || started || loading) return;',"var regionMode = 'pending';","fetch('/api/privacy-region'","regionMode === 'outside'","finish('required')","cache: 'no-store'"]) if(!consent.includes(token)) errors.push('Missing consent safeguard: '+token);
if (!existsSync('functions/api/privacy-region.js')) errors.push('Missing Cloudflare region function');
const xml=readFileSync(base+'/sitemap.xml','utf8');
if(/<loc>[^<]*\/privacy\//.test(xml))errors.push('Pending-owner privacy drafts must not be listed in sitemap');
if(errors.length)throw new Error(errors.slice(0,20).join('\n'));
console.log(`Privacy release gate passed: ${count} HTML files, no unconditional Metrica, legal links/anchors and draft exclusions valid.`);

for (const file of walk((dist?'dist':'public')+'/admin').filter(f=>f.endsWith('.html'))) {
 const html=readFileSync(file,'utf8');
 if(/privacy-consent\.js|mc\.yandex|\bym\(/.test(html)||!html.includes('noindex,nofollow')) errors.push(file+': admin privacy violation');
}
if(errors.length) { console.error(errors.join('\n')); process.exit(1); }
