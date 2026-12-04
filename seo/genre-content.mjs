// Shared style inventory and safe editorial rendering for RU and EN generators.
import { readFileSync } from 'node:fs';
export const STYLE_CATALOG = JSON.parse(readFileSync(new URL('./style-catalog.json', import.meta.url), 'utf8'));
export const stylePath = (key, lang = 'ru') => `${lang === 'en' ? '/en' : ''}/genre/${encodeURIComponent(key)}/`;
const escape = value => String(value ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
export function renderStyleReferences(info, lang = 'ru') {
  if (!Array.isArray(info.representatives) || !info.representatives.length) return '';
  const en = lang === 'en';
  return `<section class="block prose editorial-references" data-style-references>
    <h2>${en ? 'Names and reference points' : 'Имена и ориентиры'}</h2>
    <p>${en ? 'Examples mentioned in this editorial guide; not a promise of current airplay on the listed stations.' : 'Примеры из редакционного обзора, а не обещание присутствия в текущем эфире перечисленных станций.'}</p>
    <ul>${info.representatives.map(line => `<li>${escape(line)}</li>`).join('\n')}</ul>
  </section>`;
}
export function selectStyleStations(data, key) {
  const config = STYLE_CATALOG[key];
  if (!config) return [];
  // Reuse the project's stored metadata. A new page must not trigger an API
  // scrape during every default build or invent unrelated fallback stations.
  const records = [...(data.genres?.[key] || []), ...(data.topStations || []),
    ...Object.values(data.countries || {}).flat(), ...Object.values(data.genres || {}).flat()];
  const byUuid = new Map();
  for (const record of records) {
    if (!record?.name || !record.stationuuid || record.lastcheckok === 0) continue;
    const url = [record.url_resolved, record.url].find(value => typeof value === 'string' && /^https:\/\//i.test(value.trim()));
    if (!url) continue;
    const tags = String(record.tags || '').toLowerCase().split(',').map(tag => tag.trim()).filter(Boolean);
    if (!tags.some(tag => config.exactTags.includes(tag))) continue;
    if (tags.length > 26 || ['christmas','xmas','holiday','advent','noël','weihnacht','anime'].some(word => String(record.name).toLowerCase().includes(word) || tags.some(tag => tag.includes(word)))) continue;
    const previous = byUuid.get(record.stationuuid);
    if (!previous || Number(record.votes || 0) > Number(previous.votes || 0)) byUuid.set(record.stationuuid, { ...record, url_resolved: url });
  }
  return [...byUuid.values()].sort((a,b) => Number(b.votes || 0) - Number(a.votes || 0) || String(a.stationuuid).localeCompare(String(b.stationuuid)));
}
