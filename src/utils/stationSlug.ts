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

export function getStationSeoHref(
  station: Pick<Station, 'id' | 'stationuuid' | 'name' | 'isCustom' | 'm3u'>
): string | null {
  if (station.isCustom || station.m3u) return null;
  const uuid = getStationUuid(station);
  if (!uuid) return null;

  // Builtin Groove Salad matches exact sitemap slug somafm-groove-salad-128k-mp3-960cf833
  if (uuid === '960cf833-0601-11e8-ae97-52543be04c81') {
    return '/station/somafm-groove-salad-128k-mp3-960cf833/';
  }

  if (UUID_PREFIX_RE.test(uuid) || /^[0-9a-f]{8}$/i.test(uuid)) {
    return `/station/${slugifyStationName(station.name)}-${uuid.slice(0, 8)}/`;
  }

  return `/station/${slugifyStationName(station.name)}-${slugifyStationName(uuid).slice(0, 8)}/`;
}

export function getStationPlayHref(station: Pick<Station, 'id' | 'stationuuid'>): string {
  const uuid = getStationUuid(station);
  return `/?play=${encodeURIComponent(uuid)}`;
}

export function getSafeHomepageUrl(url?: string | null): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  if (!/^https?:\/\/[^\s/$.?#].[^\s]*$/i.test(trimmed)) return null;
  return trimmed;
}
