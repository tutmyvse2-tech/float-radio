// Offline release gate: generated HTML, sitemap, local assets and language pairs.
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
const SITE = 'https://float-radio.com';
const decode = (s) => s.replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'");
const attrs = (tag) => Object.fromEntries([...tag.matchAll(/([\w:-]+)\s*=\s*(["'])([\s\S]*?)\2/g)].map((m) => [m[1].toLowerCase(), decode(m[3])]));
function walk(dir) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { withFileTypes: true }).flatMap((d) => d.isDirectory() ? walk(path.join(dir, d.name)) : [path.join(dir, d.name)]);
}
export function verifySeoLinks() {
  const files = ['index.html', 'public/en/index.html', 'public/404.html', 'public/en/404.html', ...['country','genre','station','about','en/country','en/genre','en/station','en/about','privacy','en/privacy'].flatMap((d) => walk('public/' + d).filter((f) => f.endsWith('.html')))];
  const errors = new Set(), records = new Map(), exists = new Map(); let links = 0;
  function resolve(url) {
    const pathname = decodeURIComponent(url.pathname);
    if (pathname === '/') return 'index.html';
    const pub = 'public' + pathname;
    if (existsSync(pub) && statSync(pub).isFile()) return pub;
    if (existsSync(pub + '/index.html')) return pub + '/index.html';
    // Vite source entry in index.html, not an asset copied to public.
    if (pathname.startsWith('/src/') && existsSync('.' + pathname)) return '.' + pathname;
    return null;
  }
  for (const file of new Set(files)) {
    if (!existsSync(file)) { errors.add('Missing page: ' + file); continue; }
    const html = readFileSync(file, 'utf8');
    const canonTag = [...html.matchAll(/<link\b[^>]*>/gi)].map((m) => attrs(m[0])).find((a) => a.rel === 'canonical');
    const canonical = canonTag?.href;
    const own = canonical || SITE + '/' + file.replace(/^public\//, '').replace(/index\.html$/, '');
    const alternate = {};
    for (const m of html.matchAll(/<(?:a|link|img|script|form)\b[^>]*>/gi)) {
      const a = attrs(m[0]);
      if (a.hreflang && a.rel === 'alternate') alternate[a.hreflang] = a.href;
      for (const raw of [a.href, a.src, a.action].filter(Boolean)) {
        if (raw.startsWith('#') || /^(?:mailto|tel|data|javascript):/i.test(raw)) continue;
        let u; try { u = new URL(raw, own); } catch { errors.add(`Invalid URL ${raw} in ${file}`); continue; }
        if (u.origin !== SITE) continue;
        links++;
        const key = u.pathname;
        if (!exists.has(key)) exists.set(key, resolve(u));
        if (!exists.get(key)) errors.add(`Missing target ${key} (from ${file})`);
      }
    }
    if (canonical) records.set(canonical, { file, alternate, html });
  }
  const xml = readFileSync('public/sitemap.xml', 'utf8');
  const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => decode(m[1]));
  if (new Set(locs).size !== locs.length) errors.add('Duplicate sitemap URLs');
  for (const loc of locs) {
    if (!loc.startsWith(SITE + '/')) errors.add('Foreign sitemap origin: ' + loc);
    const r = records.get(loc);
    if (!r) errors.add('Sitemap URL has no matching canonical HTML: ' + loc);
    else {
      if (/<meta\b[^>]*name=["']robots["'][^>]*content=["'][^"']*noindex/i.test(r.html)) errors.add('Noindex in sitemap: ' + loc);
      if ((r.html.match(/<h1\b/gi) || []).length !== 1) errors.add('Expected one H1: ' + loc);
      if (loc.includes('/en/') && !/<html\b[^>]*lang=["']en["']/i.test(r.html)) errors.add('Wrong EN language: ' + loc);
    }
  }
  for (const [canonical, r] of records) {
    if (r.alternate.en && r.alternate['x-default'] !== r.alternate.en) errors.add(`x-default is not the English fallback: ${canonical} -> ${r.alternate['x-default']}`);
    for (const [lang, target] of Object.entries(r.alternate)) {
      if (lang === 'x-default') continue;
      const other = records.get(target);
      if (!other || !Object.values(other.alternate).includes(canonical)) errors.add(`Nonreciprocal hreflang: ${canonical} -> ${target}`);
      if (other && other.alternate['x-default'] !== r.alternate['x-default']) errors.add(`Inconsistent x-default: ${canonical} vs ${target}`);
    }
  }
  // The source file must not introduce redirect chains or override a real canonical page.
  const redirects = new Map();
  for (const line of readFileSync('public/_redirects', 'utf8').split('\n').map((s) => s.trim()).filter((s) => s && !s.startsWith('#'))) {
    const [from,to,status] = line.split(/\s+/);
    if (status !== '301') errors.add('Unexpected redirect status: ' + line);
    if (from.startsWith('https://www.float-radio.com/')) continue;
    redirects.set(from,to);
    if (!resolve(new URL(to, SITE))) errors.add('Redirect target missing: ' + line);
  }
  for (const [from,to] of redirects) if (from === to || redirects.has(to)) errors.add('Redirect chain or loop: ' + from);
  if (redirects.size > 1999) errors.add('Too many static Cloudflare Pages redirects');
  if (errors.size) throw new Error(`SEO release gate: ${errors.size} errors\n` + [...errors].slice(0, 25).join('\n'));
  const stats = { htmlFiles: new Set(files).size, sitemapUrls: locs.length, checkedReferences: links, localPaths: exists.size, redirects: redirects.size + 1 };
  console.log('SEO release gate passed:', JSON.stringify(stats));
  return stats;
}
if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) verifySeoLinks();
