/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useSyncExternalStore } from 'react';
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

export function getStationUuid(station: Pick<Station, 'id' | 'stationuuid'>): string {
  if (station.stationuuid && station.stationuuid.trim()) {
    return station.stationuuid.trim();
  }
  return station.id;
}

/** Published SEO pages only: never infer a page from a live API station name.
 * The generator writes this map; missing/loading/failed entries have no SEO link.
 */
type StationSlugMap = Readonly<Record<string, string>>;
let slugMap: StationSlugMap | null = null;
let slugMapPromise: Promise<StationSlugMap | null> | null = null;
const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
};
const getSnapshot = () => slugMap;
const getServerSnapshot = () => null;

function validateSlugMap(value: unknown): StationSlugMap | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const valid: Record<string, string> = Object.create(null);
  for (const [id, slug] of Object.entries(value)) {
    if (/^[0-9a-f]{8}$/.test(id) && typeof slug === 'string'
      && /^[a-z0-9][a-z0-9-]*$/.test(slug)) valid[id] = slug;
  }
  return Object.freeze(valid);
}

export function loadStationSlugMap(): Promise<StationSlugMap | null> {
  if (slugMapPromise) return slugMapPromise;
  if (typeof fetch !== 'function') return Promise.resolve(null);
  slugMapPromise = fetch('/_station-slugs.json', { cache: 'force-cache' })
    .then(res => res.ok ? res.json() : null)
    .then(validateSlugMap)
    .catch(() => null)
    .then(map => {
      slugMap = map;
      for (const listener of listeners) listener();
      return map;
    });
  return slugMapPromise;
}

/** React consumers update when the shared map arrives, without user interaction. */
export function useStationSlugMap(): StationSlugMap | null {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}

void loadStationSlugMap();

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

  return null;
}

export function getStationPlayHref(
  station: Pick<Station, 'id' | 'stationuuid'> & Partial<Pick<Station,'country'>>,
  isEn = false
): string {
  const uuid = getStationUuid(station);
  const country=/^[A-Z]{2}$/i.test(station.country||'')?`&country=${station.country!.toUpperCase()}`:'';
  return `/?play=${encodeURIComponent(uuid)}&lang=${isEn?'en':'ru'}${country}`;
}

export function getSafeHomepageUrl(url?: string | null): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  if (!/^https?:\/\/[^\s/$.?#].[^\s]*$/i.test(trimmed)) return null;
  return trimmed;
}
