import assert from 'node:assert/strict';
import fs from 'node:fs';
const ru=fs.readFileSync('dist/index.html','utf8'),en=fs.readFileSync('dist/en/index.html','utf8');
assert(/<html lang="en"/.test(en));assert(en.includes('hreflang="x-default" href="https://float-radio.com/en/"'));assert(en.includes('id="root"'));assert(en.includes('id="seo-shell" lang="en"'));assert(en.includes('/en/country/us/'));assert(en.includes('/en/genre/jazz/'));assert(!en.includes('src="/src/main.tsx"'));
const entry=html=>[...html.matchAll(/<script\b[^>]*type="module"[^>]*src="([^"]+)"/g)].map(m=>m[1]);
assert(entry(ru).length>0);assert.deepEqual(entry(en),entry(ru));assert(entry(en).every(url=>url.startsWith('/assets/')));
assert(!en.includes('http-equiv="refresh"'));assert(!en.includes('location.replace('));assert(!en.includes('fr_lang_check'));
console.log('PASS /en/ is the SAME full app entry/assets as /, no redirect, English SEO fallback and country/genre links.');
