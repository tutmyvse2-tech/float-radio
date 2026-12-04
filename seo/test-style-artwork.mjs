// Verify the uploaded artwork survives builds and matches RU, EN and featured cards.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { STYLE_CATALOG, stylePath } from './genre-content.mjs';
const load = file => JSON.parse(fs.readFileSync(file, 'utf8'));
const manifest = load('seo/style-artwork-manifest.json');
const artwork = load('src/data/styleArtwork.json');
const digest = value => createHash('sha256').update(value).digest('hex');
const featured = fs.readFileSync('src/components/FeaturedStations.tsx', 'utf8');
assert.equal(manifest.items.length, 35);
assert.equal(manifest.pending.length, 0);
assert.deepEqual(Object.keys(artwork), manifest.items.map(item => item.key));
assert.equal(new Set(Object.values(artwork)).size, 35);
assert.deepEqual(new Set([...Object.keys(artwork), ...manifest.pending]), new Set(Object.keys(STYLE_CATALOG)));
assert.equal((featured.match(/id: 'featured-/g) || []).length, 18, 'Do not add or remove featured slots');
assert(!/import card\w+Img from/.test(featured), 'Old featured artwork imports remain');
assert(featured.includes("import STYLE_ARTWORK from '../data/styleArtwork.json'"));
let checkedPages = 0;
for (const [index, item] of manifest.items.entries()) {
  assert.equal(artwork[item.key], item.publicPath);
  assert.equal(STYLE_CATALOG[item.key].img, item.publicPath);
  const image = fs.readFileSync('public' + item.publicPath);
  assert.equal(digest(image), item.sha256, `${item.sourceFile}: original bytes changed`);
  assert.equal(image.length, item.bytes);
  assert.equal(image.readUInt16BE(0), 0xffd8, 'Expected JPEG');
  assert(item.width > 0 && item.height > 0);
  assert(Math.abs(item.width / item.height - 16 / 9) < 0.01);
  for (const lang of ['ru', 'en']) {
    const filename = 'public' + decodeURIComponent(stylePath(item.key, lang)) + 'index.html';
    const html = fs.readFileSync(filename, 'utf8');
    assert(html.includes(`class="hero-art" src="${item.publicPath}"`), `${filename}: wrong hero`);
    assert(html.includes(`property="og:image" content="https://float-radio.com${item.publicPath}"`), `${filename}: wrong social image`);
    assert(html.includes(`property="og:image:width" content="${item.width}"`));
    assert(html.includes(`property="og:image:height" content="${item.height}"`));
    checkedPages++;
  }
  if (index < 18) {
    const playerTag = item.key === 'hip-hop' ? 'hip hop' : item.key;
    const block = featured.match(new RegExp(`tag: '${playerTag}',[\\s\\S]*?image: ([^\\n]+)`));
    assert(block, item.key);
    assert.equal(block[1].trim(), `STYLE_ARTWORK['${item.key}'],`, `${item.key}: wrong card image`);
  }
}
assert.deepEqual(Object.keys(artwork), Object.keys(STYLE_CATALOG), 'Every style needs its own supplied image');
console.log(`PASS original bytes for all 35 uploaded JPEGs; 35 matching RU/EN hero and social images (${checkedPages} pages).`);
console.log('PASS 18 existing featured cards use matching supplied art; no featured slots changed; all 35 styles have their own supplied images; no outstanding covers.');
