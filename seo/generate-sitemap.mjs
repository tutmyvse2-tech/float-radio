// Sitemap reflects generated, indexable canonical files. No API or hard-coded inventories.
import { readFileSync, writeFileSync, existsSync, readdirSync } from 'node:fs';
import path from 'node:path';
const SITE = 'https://float-radio.com';
const urls = new Set();
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function add(file, pathname) {
  if (!existsSync(file)) throw new Error(`Missing sitemap target: ${file}`);
  const html = readFileSync(file, 'utf8');
  if (/<meta\b[^>]*name=["']robots["'][^>]*content=["'][^"']*noindex/i.test(html)) return;
  const loc = SITE + pathname;
  const canonical = html.match(/<link\b[^>]*rel=["']canonical["'][^>]*href=["']([^"']+)/i)?.[1];
  if (canonical !== loc) throw new Error(`Canonical mismatch: ${file}: ${canonical} != ${loc}`);
  urls.add(loc);
}
add('index.html', '/');
for (const rel of ['about', 'en', 'en/about']) {
  const file = `public/${rel}/index.html`;
  if (existsSync(file)) add(file, `/${rel}/`);
}
for (const rel of ['genre', 'country', 'station', 'en/genre', 'en/country', 'en/station']) {
  const dir = `public/${rel}`;
  if (!existsSync(dir)) continue;
  for (const entry of readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    const file = path.join(dir, entry.name, 'index.html');
    if (entry.isDirectory() && existsSync(file)) add(file, `/${rel}/${encodeURIComponent(entry.name)}/`);
  }
}
// Omit lastmod rather than advertise the build time as a content modification time.
const xml = '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
  [...urls].map((loc) => `  <url><loc>${esc(loc)}</loc></url>`).join('\n') + '\n</urlset>\n';
if (urls.size > 50000 || Buffer.byteLength(xml) > 50 * 1024 * 1024) throw new Error('Sitemap requires splitting');
writeFileSync('public/sitemap.xml', xml);
console.log(`sitemap.xml: ${urls.size} unique, existing canonical URLs; ${Buffer.byteLength(xml)} bytes`);
