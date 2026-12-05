// Shared catalog and URL rules. All page generators must use the same UUID map.
import { existsSync, readFileSync } from 'node:fs';

export const slugifyStation = (name) => String(name).toLowerCase().trim()
  .normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
  .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'station';
const https = (url) => typeof url === 'string' && /^https:\/\//i.test(url.trim());

export function loadStationCatalog(file = 'seo/stations.json') {
  const data = JSON.parse(readFileSync(file, 'utf8'));
  const byUuid = new Map();
  for (const s of [...(data.topStations || []), ...Object.values(data.countries || {}).flat(), ...Object.values(data.genres || {}).flat()]) {
    if (!s?.name || !s.stationuuid || (!https(s.url_resolved) && !https(s.url))) continue;
    const prev = byUuid.get(s.stationuuid);
    if (!prev || Number(s.votes || 0) > Number(prev.votes || 0)) byUuid.set(s.stationuuid, s);
  }
  // Manually checked HTTPS endpoints absent from the upstream HTTPS index.
  // Existing cached UUIDs are retained; curated entries override only that UUID.
  const curated = JSON.parse(readFileSync('src/data/curatedStations.json', 'utf8'));
  for (const s of curated) if (s.stationuuid && https(s.url)) {
    byUuid.set(s.stationuuid, { ...s, url_resolved: s.url, countrycode: s.country,
      country: s.country === 'PL' ? 'Poland' : s.countryName, tags: s.genreTags || '', lastcheckok: 1 });
  }
  return [...byUuid.values()];
}

export function buildStationSlugs(stations) {
  const slugs = new Map(), used = new Set();
  for (const s of [...stations].sort((a, b) => Number(b.votes || 0) - Number(a.votes || 0))) {
    const base = `${slugifyStation(s.name)}-${String(s.stationuuid).slice(0, 8)}`;
    let slug = base, n = 2;
    while (used.has(slug)) slug = `${base}-${n++}`;
    used.add(slug); slugs.set(s.stationuuid, slug);
  }
  return slugs;
}

export function stationHref(station, slugs, lang = 'ru') {
  const slug = slugs.get(station.stationuuid);
  return slug ? `${lang === 'en' ? '/en' : ''}/station/${slug}/`
    : `/?play=${encodeURIComponent(station.stationuuid)}&lang=${lang}`;
}

export function countryHref(code, lang = 'ru') {
  const cc = String(code || '').toLowerCase();
  if (!/^[a-z]{2}$/.test(cc)) return null;
  const page = `${lang === 'en' ? '/en' : ''}/country/${cc}/`;
  return existsSync(`public${page}index.html`) ? page : `/?country=${cc.toUpperCase()}&lang=${lang}`;
}
