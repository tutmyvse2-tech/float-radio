// Keep useful incoming legacy URLs without redirecting deleted stations to unrelated content.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { loadStationCatalog, buildStationSlugs } from './station-catalog.mjs';
const stations = loadStationCatalog(), slugs = buildStationSlugs(stations);
const byShortId = new Map(stations.map((s) => [String(s.stationuuid).slice(0, 8), s]));
const redirects = new Map();
function add(from, to) {
  if (from === to || existsSync(`public${from}index.html`)) return;
  redirects.set(from, to);
}
const oldSlug = (name) => String(name).toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'station';
for (const s of stations) {
  for (const prefix of ['', '/en']) add(`${prefix}/station/${oldSlug(s.name)}-${String(s.stationuuid).slice(0, 8)}/`, `${prefix}/station/${slugs.get(s.stationuuid)}/`);
}
const legacy = JSON.parse(readFileSync('seo/legacy-station-paths.json', 'utf8'));
for (const oldPath of legacy) {
  const id = oldPath.match(/-([a-f0-9]{8})\/$/)?.[1];
  const s = byShortId.get(id);
  if (s) for (const prefix of ['', '/en']) add(prefix + oldPath, `${prefix}/station/${slugs.get(s.stationuuid)}/`);
}
const file = 'public/_redirects';
const original = existsSync(file) ? readFileSync(file, 'utf8') : '';
const base = original.replace(/\n?# BEGIN GENERATED SEO REDIRECTS[\s\S]*?# END GENERATED SEO REDIRECTS\n?/g, '\n').trimEnd();
const rules = [
  '# BEGIN GENERATED SEO REDIRECTS',
  'https://www.float-radio.com/* https://float-radio.com/:splat 301',
  '/genre/drum+and+bass/ /genre/drum%20and%20bass/ 301',
  '/genre/drum+and+bass /genre/drum%20and%20bass/ 301',
  ...[...redirects].sort(([a], [b]) => a.localeCompare(b)).map(([from, to]) => `${from} ${to} 301`),
  '# END GENERATED SEO REDIRECTS'
];
writeFileSync(file, base + '\n\n' + rules.join('\n') + '\n');
console.log(`URL redirects: ${redirects.size} legacy station paths + drum-and-bass + www`);
