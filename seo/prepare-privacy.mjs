// Run after all page generators, and again on dist after Vite/home-shell.
import { readFileSync, writeFileSync, readdirSync, existsSync } from 'node:fs';
import path from 'node:path';
const dist = process.argv.includes('--dist');
function walk(dir) {
  return existsSync(dir) ? readdirSync(dir, { withFileTypes: true }).flatMap((d) => d.isDirectory() ? walk(path.join(dir,d.name)) : [path.join(dir,d.name)]) : [];
}
const files = dist ? walk('dist').filter((f) => f.endsWith('.html') && !/[\\/]admin[\\/]/.test(f)) : ['index.html', ...walk('public').filter((f) => f.endsWith('.html') && !/[\\/]admin[\\/]/.test(f))];
let count = 0;
for (const file of files) {
  let html = readFileSync(file, 'utf8');
  // Defense-in-depth: strip old embedded counters from any legacy generated template.
  html = html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, (tag) => /mc\.yandex\.(?:ru|com)|\bym\(\s*114808337/.test(tag) ? '' : tag);
  html = html.replace(/<noscript\b[^>]*>[\s\S]*?<\/noscript>/gi, (tag) => /mc\.yandex\.(?:ru|com)/.test(tag) ? '' : tag);
  html = html.replace(/<(?:link|img)\b[^>]*(?:mc\.yandex\.(?:ru|com))[^>]*>/gi, '');
  html = html.replace(/\n?<!-- FR LEGAL START -->[\s\S]*?<!-- FR LEGAL END -->\n?/g, '');
  html = html.replace(/<script\b[^>]*src=["']\/privacy-consent\.js["'][^>]*>\s*<\/script>\n?/g, '');
  const en = /<html\b[^>]*lang=["']en(?:-[^"']*)?["']/i.test(html), prefix = en ? '/en' : '';
  const labels = en ? ['About','Contacts','DMCA','Privacy (draft)','Analytics settings'] : ['О проекте','Контакты','DMCA','Приватность (черновик)','Настройки аналитики'];
  const urls = [prefix+'/about/',prefix+'/about/#contacts',prefix+'/about/#dmca',prefix+'/privacy/',prefix+'/privacy/#choices'];
  const links = urls.map((url,i) => `<a href="${url}"${i===4?' data-fr-consent-open':''} style="color:#14f1d9;text-decoration:underline">${labels[i]}</a>`).join(' ');
  const footer = `\n<!-- FR LEGAL START --><footer data-fr-legal-footer aria-label="${en?'Legal information':'Юридическая информация'}" style="font:13px/1.7 system-ui,sans-serif;background:#050b18;color:#c7d3e2;border-top:1px solid #243044;padding:22px 20px 100px;display:flex;justify-content:center;gap:16px;flex-wrap:wrap">${links}</footer><!-- FR LEGAL END -->\n`;
  // Defer the local gate only. No remote analytics URL exists in the HTML response.
  html = html.replace('</head>', '<script src="/privacy-consent.js" defer></script>\n</head>');
  html = html.replace('</body>', footer + '</body>');
  writeFileSync(file, html); count++;
}
console.log(`Privacy gate + static legal links: ${count} HTML files (${dist ? 'dist' : 'source/public'})`);
