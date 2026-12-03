/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Station, TrackMetadata } from '../types';
import { isHttpsUrl } from './radioApi';

export interface AiTrackInfoResult {
  summary: string;
  album?: string;
  year?: string;
  genre?: string;
}

export interface AiRecommendResult {
  stations: Station[];
  tags: string[];
  queries: string[];
}

const CACHE_TTL_MS = 6 * 60 * 60 * 1000;
const TRACK_CACHE_PREFIX = 'float_ai_track_v2:';
const STATION_CACHE_PREFIX = 'float_ai_station_v2:';

const CYRILLIC_RE = /[А-Яа-яЁё]/;

const trackInfoCache = new Map<string, AiTrackInfoResult | null>();
const stationDescCache = new Map<string, string | null>();

function readLocalCache<T>(key: string): T | undefined {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return undefined;
    const parsed = JSON.parse(raw) as { expiresAt: number; value: T };
    if (!parsed || typeof parsed.expiresAt !== 'number' || Date.now() > parsed.expiresAt) {
      localStorage.removeItem(key);
      return undefined;
    }
    return parsed.value;
  } catch {
    return undefined;
  }
}

function writeLocalCache<T>(key: string, value: T): void {
  try {
    localStorage.setItem(
      key,
      JSON.stringify({
        expiresAt: Date.now() + CACHE_TTL_MS,
        value
      })
    );
  } catch {
    // ignore storage quota errors
  }
}

async function postAiProxy(
  endpoint: '/api/ai/track-info' | '/api/ai/describe-station' | '/api/ai/recommend',
  payload: Record<string, unknown>,
  options?: { signal?: AbortSignal; timeoutMs?: number }
): Promise<Record<string, unknown> | null> {
  const controller = new AbortController();
  const timeoutMs = options?.timeoutMs ?? 6000;
  const timeoutId = window.setTimeout(() => controller.abort(), timeoutMs);

  const externalSignal = options?.signal;
  const onExternalAbort = () => controller.abort();
  if (externalSignal) {
    if (externalSignal.aborted) {
      window.clearTimeout(timeoutId);
      return null;
    }
    externalSignal.addEventListener('abort', onExternalAbort, { once: true });
  }

  try {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json'
      },
      body: JSON.stringify(payload),
      signal: controller.signal
    });

    if (!res.ok) return null;

    const contentType = res.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) return null;

    const json = (await res.json()) as Record<string, unknown>;
    if (!json || json.available === false || json.ok === false || json.error) {
      return null;
    }

    // Support both `{ ok: true, data: { ... } }` (Cloudflare Pages Function) and flat JSON objects
    const inner = json.data;
    if (inner && typeof inner === 'object' && !Array.isArray(inner)) {
      return inner as Record<string, unknown>;
    }
    return json;
  } catch {
    return null;
  } finally {
    window.clearTimeout(timeoutId);
    externalSignal?.removeEventListener('abort', onExternalAbort);
  }
}

function extractTextField(obj: Record<string, unknown>, keys: string[]): string {
  for (const key of keys) {
    const val = obj[key];
    if (typeof val === 'string' && val.trim()) {
      return val.trim();
    }
    if (typeof val === 'number' && !Number.isNaN(val)) {
      return String(val);
    }
  }
  return '';
}

export async function fetchAiTrackInfo(
  track: TrackMetadata,
  station?: Station | null,
  lang: 'ru' | 'en' = 'ru',
  signal?: AbortSignal
): Promise<AiTrackInfoResult | null> {
  const artist = (track.artist || '').trim();
  const title = (track.title || '').trim();
  if (!title) return null;

  const cacheKey = `${lang}:${artist.toLowerCase()}::${title.toLowerCase()}`;
  if (trackInfoCache.has(cacheKey)) {
    return trackInfoCache.get(cacheKey) || null;
  }

  const stored = readLocalCache<AiTrackInfoResult | null>(`${TRACK_CACHE_PREFIX}${cacheKey}`);
  if (stored !== undefined) {
    trackInfoCache.set(cacheKey, stored);
    return stored;
  }

  const rawTrack = track.raw?.trim() || (artist ? `${artist} - ${title}` : title);
  const data = await postAiProxy(
    '/api/ai/track-info',
    {
      station: station?.name || '',
      track: rawTrack,
      lang
    },
    { signal, timeoutMs: 6000 }
  );

  if (!data) {
    return null;
  }

  const summary = extractTextField(data, [
    'description',
    'summary',
    'description_ru',
    'info',
    'description',
    'text',
    'trackInfo',
    'result'
  ]);
  const album = extractTextField(data, ['album']);
  const year = extractTextField(data, ['year', 'releaseYear']);
  const genre = extractTextField(data, ['genre', 'style']);

  const safeSummary =
    summary && lang === 'en' && CYRILLIC_RE.test(summary) ? '' : summary;

  if (!safeSummary && !album && !year && !genre) {
    return null;
  }

  const result: AiTrackInfoResult = {
    summary: safeSummary,
    ...(album ? { album } : {}),
    ...(year ? { year } : {}),
    ...(genre ? { genre } : {})
  };
  trackInfoCache.set(cacheKey, result);
  writeLocalCache(`${TRACK_CACHE_PREFIX}${cacheKey}`, result);
  return result;
}

export async function fetchAiStationDescription(
  station: Station,
  lang: 'ru' | 'en' = 'ru',
  signal?: AbortSignal
): Promise<string | null> {
  const cacheKey = `${lang}:${station.url || station.id}`;
  if (!cacheKey) return null;
  if (stationDescCache.has(cacheKey)) {
    return stationDescCache.get(cacheKey) || null;
  }

  const stored = readLocalCache<string | null>(`${STATION_CACHE_PREFIX}${cacheKey}`);
  if (stored !== undefined) {
    stationDescCache.set(cacheKey, stored);
    return stored;
  }

  // `language` is reused by the proxy as the output language (ru/en)
  const data = await postAiProxy(
    '/api/ai/describe-station',
    {
      name: station.name,
      tags: station.genre || '',
      country: station.countryName || station.country || '',
      language: lang
    },
    { signal, timeoutMs: 6000 }
  );

  if (!data) {
    return null;
  }

  const description = extractTextField(data, [
    'description',
    'summary',
    'info',
    'text',
    'result',
    'description_ru',
    'short_ru'
  ]);
  if (description && lang === 'en' && CYRILLIC_RE.test(description)) {
    // Proxy answered in Russian — do not show a Russian sentence in the English UI
    return null;
  }
  const resolved = description || null;
  if (resolved) {
    stationDescCache.set(cacheKey, resolved);
    writeLocalCache(`${STATION_CACHE_PREFIX}${cacheKey}`, resolved);
  }
  return resolved;
}

function normalizeRecommendedStation(raw: unknown): Station | null {
  if (!raw || typeof raw !== 'object') return null;
  const item = raw as Record<string, unknown>;
  const rawUrl =
    typeof item.url === 'string'
      ? item.url.trim()
      : typeof item.streamUrl === 'string'
      ? item.streamUrl.trim()
      : '';
  if (!isHttpsUrl(rawUrl)) return null;

  const rawName = typeof item.name === 'string' ? item.name.trim() : '';
  if (!rawName) return null;

  const rawFavicon = typeof item.favicon === 'string' ? item.favicon.trim() : '';

  return {
    id:
      typeof item.id === 'string' && item.id.trim()
        ? item.id.trim()
        : `ai-${Math.random().toString(36).slice(2, 9)}`,
    name: rawName,
    url: rawUrl,
    genre: typeof item.genre === 'string' ? item.genre.trim() : 'Радиоэфир',
    country: typeof item.country === 'string' ? item.country.trim().toUpperCase() : '',
    countryName: typeof item.countryName === 'string' ? item.countryName.trim() : '',
    favicon: isHttpsUrl(rawFavicon) ? rawFavicon : '',
    bitrate: Number(item.bitrate) || 0,
    codec: typeof item.codec === 'string' ? item.codec : 'MP3',
    listeners: Number(item.listeners) || 0
  };
}

export async function fetchAiRecommendations(
  params: {
    station: Station;
    track?: TrackMetadata | null;
    favorites?: Station[];
    history?: Station[];
    excludeUrls?: string[];
  },
  signal?: AbortSignal
): Promise<AiRecommendResult | null> {
  const favoritesStr = (params.favorites || [])
    .slice(0, 8)
    .map(s => `${s.name}${s.genre ? ` (${s.genre})` : ''}`)
    .join(', ');

  const data = await postAiProxy(
    '/api/ai/recommend',
    {
      mood: params.station.genre || params.station.name || '',
      favorites: favoritesStr
    },
    { signal, timeoutMs: 5000 }
  );

  if (!data) return null;

  const rawStations = Array.isArray(data.stations)
    ? data.stations
    : Array.isArray(data.recommendations)
    ? data.recommendations
    : Array.isArray(data.items)
    ? data.items
    : [];

  const stations = rawStations
    .map(normalizeRecommendedStation)
    .filter((s): s is Station => Boolean(s));

  const rawTags = Array.isArray(data.tags)
    ? data.tags
    : Array.isArray(data.genres)
    ? data.genres
    : [];
  const tags = rawTags
    .filter((t): t is string => typeof t === 'string' && Boolean(t.trim()))
    .map(t => t.trim().toLowerCase())
    .slice(0, 5);

  const rawQueries = Array.isArray(data.queries)
    ? data.queries
    : Array.isArray(data.stationNames)
    ? data.stationNames
    : [];
  const queries = rawQueries
    .filter((q): q is string => typeof q === 'string' && Boolean(q.trim()))
    .map(q => q.trim())
    .slice(0, 4);

  if (stations.length === 0 && tags.length === 0 && queries.length === 0) {
    return null;
  }

  return { stations, tags, queries };
}
