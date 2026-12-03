/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Station } from '../types';

export function slugifyStationName(name: string): string {
  return (
    String(name || '')
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 60) || 'station'
  );
}

const UUID_PREFIX_RE = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

export function getStationUuid(station: Pick<Station, 'id' | 'stationuuid'>): string {
  if (station.stationuuid && station.stationuuid.trim()) {
    return station.stationuuid.trim();
  }
  return station.id;
}

/**
 * Карта «первые 8 символов uuid → слаг страницы».
 *
 * Её пишет seo/generate-station-pages.mjs в public/_station-slugs.json.
 * Зачем: slug строится из названия станции, и две разные станции с одинаковым
 * названием и одинаковым id8 дали бы один адрес — вторая затёрла бы первую.
 * Генератор разводит такие случаи суффиксом -2, -3, а клиент берёт готовый слаг
 * из карты. Если карты нет (не сгенерирована) — работает старый алгоритм.
 */
let slugMapPromise: Promise<Record<string, string> | null> | null = null;

export function loadStationSlugMap(): Promise<Record<string, string> | null> {
  if (slugMapPromise) return slugMapPromise;
  if (typeof fetch !== 'function') return Promise.resolve(null);
  slugMapPromise = fetch('/_station-slugs.json', { cache: 'force-cache' })
    .then(res => (res.ok ? (res.json() as Promise<Record<string, string>>) : null))
    .catch(() => null);
  return slugMapPromise;
}

/** Синхронно доступная карта — заполняется после loadStationSlugMap() */
let slugMap: Record<string, string> | null = null;
loadStationSlugMap().then(map => {
  slugMap = map;
});

export function getStationSeoHref(
  station: Pick<Station, 'id' | 'stationuuid' | 'name' | 'isCustom' | 'm3u'>,
  isEn = false
): string | null {
  if (station.isCustom || station.m3u) return null;
  const uuid = getStationUuid(station);
  if (!uuid) return null;

  const prefix = isEn ? '/en/station' : '/station';
  const id8 = uuid.slice(0, 8).toLowerCase();
  const mapped = slugMap ? slugMap[id8] : undefined;
  if (mapped) return `${prefix}/${mapped}/`;

  // Builtin Groove Salad — исторический эталонный слаг
  if (uuid === '960cf833-0601-11e8-ae97-52543be04c81') {
    return `${prefix}/somafm-groove-salad-128k-mp3-960cf833/`;
  }

  if (UUID_PREFIX_RE.test(uuid) || /^[0-9a-f]{8}$/i.test(uuid)) {
    return `${prefix}/${slugifyStationName(station.name)}-${id8}/`;
  }

  return `${prefix}/${slugifyStationName(station.name)}-${slugifyStationName(uuid).slice(0, 8)}/`;
}

export function getStationPlayHref(
  station: Pick<Station, 'id' | 'stationuuid'>,
  isEn = false
): string {
  const uuid = getStationUuid(station);
  return isEn
    ? `/?play=${encodeURIComponent(uuid)}&lang=en`
    : `/?play=${encodeURIComponent(uuid)}`;
}

export function getSafeHomepageUrl(url?: string | null): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  if (!/^https?:\/\/[^\s/$.?#].[^\s]*$/i.test(trimmed)) return null;
  return trimmed;
}
