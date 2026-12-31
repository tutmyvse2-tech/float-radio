import assert from 'node:assert/strict';
import fs from 'node:fs';

const html = fs.readFileSync('index.html', 'utf8');
const hero = fs.readFileSync('src/components/SearchAndFilters.tsx', 'utf8');
const stationList = fs.readFileSync('src/components/StationList.tsx', 'utf8');
const mobileAsset = 'public/assets/hero-radio-768.webp';
const desktopAsset = 'public/assets/hero-radio-1376.webp';

assert.match(html, /rel="preload"[\s\S]*?as="image"[\s\S]*?href="\/assets\/hero-radio-1376\.webp"/);
assert.match(html, /imagesrcset="\/assets\/hero-radio-768\.webp 768w, \/assets\/hero-radio-1376\.webp 1376w"/);
assert.match(html, /imagesizes="\(min-width: 768px\) 64vw, 100vw"/);
assert.match(html, /type="image\/webp"[\s\S]*?fetchpriority="high"/);
assert(hero.includes("const HERO_RADIO_IMAGE = '/assets/hero-radio-1376.webp';"));
assert(hero.includes("const HERO_RADIO_IMAGESET = '/assets/hero-radio-768.webp 768w, /assets/hero-radio-1376.webp 1376w';"));
assert(hero.includes('fetchPriority="high"'));
assert(hero.includes('loading="eager"'));
assert(hero.includes('width={1376}') && hero.includes('height={768}'));
assert(stationList.includes('loading="lazy"'));
assert(stationList.includes('decoding="async"'));
assert(stationList.includes('fetchPriority="low"'));
assert(stationList.includes('width={44}') && stationList.includes('height={44}'));

const originalBytes = 562_826;
for (const asset of [mobileAsset, desktopAsset]) {
  assert(fs.existsSync(asset), `${asset} exists`);
  const bytes = fs.readFileSync(asset);
  assert(bytes.subarray(0, 4).toString() === 'RIFF');
  assert(bytes.subarray(8, 12).toString() === 'WEBP');
  assert(bytes.length < originalBytes * 0.15, `${asset} is at least 85% smaller than the original JPEG`);
}

const optimizedFavicons = [
  {
    source: 'https://armisa.it/assets/favicon/android-chrome-512x512.png',
    asset: 'public/assets/station-icons/radio-armisa.webp',
    maxBytes: 3_000,
  },
  {
    source: 'https://lh3.googleusercontent.com/d/1EOvcpUDvnCzHE0D9fgaoxP-FgmVAYOil',
    asset: 'public/assets/station-icons/pulse-1027.webp',
    maxBytes: 2_500,
  },
];
for (const { source, asset, maxBytes } of optimizedFavicons) {
  const publicPath = `/${asset.replace(/^public\//, '')}`;
  assert(stationList.includes(source), `station favicon override includes ${source}`);
  assert(stationList.includes(publicPath), `station favicon override points to ${publicPath}`);
  assert(fs.existsSync(asset), `${asset} exists`);
  const bytes = fs.readFileSync(asset);
  assert(bytes.subarray(0, 4).toString() === 'RIFF' && bytes.subarray(8, 12).toString() === 'WEBP');
  assert(bytes.length < maxBytes, `${asset} remains a compact local WebP`);
}
console.log('PASS LCP image policy: responsive hero preload, eager/high-priority hero, lazy station avatars, and local compact replacements for oversized external favicons.');
