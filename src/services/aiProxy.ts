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

const trackInfoCache = new Map<string, AiTrackInfoResult | null>();
const stationDescCache = new Map<string, string | null>();

async function postAiProxy<T>(
  endpoint: '/api/ai/track-info' | '/api/ai/describe-station' | '/api/ai/recommend',
  payload: Record<string, unknown>,
  options?: { signal?: AbortSignal; timeoutMs?: number }
): Promise<T | null> {
  const controller = new AbortController();
  const timeoutMs = options?.timeoutMs ?? 5000;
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

    const data = (await res.json()) as T & { ok?: boolean; error?: unknown; available?: boolean };
    if (!data || data.available === false || data.ok === false || data.error) {
      return null;
    }
    return data;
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
  }
  return '';
}

export async function fetchAiTrackInfo(
  track: TrackMetadata,
  station?: Station | null,
  signal?: AbortSignal
): Promise<AiTrackInfoResult | null> {
  const artist = (track.artist || '').trim();
  const title = (track.title || '').trim();
  if (!title) return null;

  const cacheKey = `${artist.toLowerCase()}::${title.toLowerCase()}`;
  if (trackInfoCache.has(cacheKey)) {
    return trackInfoCache.get(cacheKey) || null;
  }

  const data = await postAiProxy<Record<string, unknown>>(
    '/api/ai/track-info',
    {
      artist,
      title,
      raw: track.raw,
      stationName: station?.name || '',
      genre: station?.genre || ''
    },
    { signal, timeoutMs: 5000 }
  );

  if (!data) {
    return null;
  }

  const summary = extractTextField(data, ['summary', 'info', 'description', 'text', 'trackInfo', 'result']);
  const album = extractTextField(data, ['album']);
  const year = extractTextField(data, ['year', 'releaseYear']);
  const genre = extractTextField(data, ['genre', 'style']);

  if (!summary && !album && !year && !genre) {
    trackInfoCache.set(cacheKey, null);
    return null;
  }

  const result: AiTrackInfoResult = {
    summary,
    ...(album ? { album } : {}),
    ...(year ? { year } : {}),
    ...(genre ? { genre } : {})
  };
  trackInfoCache.set(cacheKey, result);
  return result;
}

export async function fetchAiStationDescription(
  station: Station,
  signal?: AbortSignal
): Promise<string | null> {
  const cacheKey = station.url || station.id;
  if (!cacheKey) return null;
  if (stationDescCache.has(cacheKey)) {
    return stationDescCache.get(cacheKey) || null;
  }

  const data = await postAiProxy<Record<string, unknown>>(
    '/api/ai/describe-station',
    {
      id: station.id,
      name: station.name,
      genre: station.genre,
      country: station.countryName || station.country,
      countryCode: station.country,
      bitrate: station.bitrate,
      codec: station.codec,
      url: station.url
    },
    { signal, timeoutMs: 5000 }
  );

  if (!data) {
    return null;
  }

  const description = extractTextField(data, ['description', 'summary', 'info', 'text', 'result']);
  const resolved = description || null;
  stationDescCache.set(cacheKey, resolved);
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
  const data = await postAiProxy<Record<string, unknown>>(
    '/api/ai/recommend',
    {
      station: {
        id: params.station.id,
        name: params.station.name,
        genre: params.station.genre,
        country: params.station.country,
        countryName: params.station.countryName
      },
      track: params.track
        ? {
            artist: params.track.artist,
            title: params.track.title
          }
        : null,
      favorites: (params.favorites || []).slice(0, 8).map(s => ({
        name: s.name,
        genre: s.genre,
        country: s.country
      })),
      history: (params.history || []).slice(0, 8).map(s => ({
        name: s.name,
        genre: s.genre,
        country: s.country
      })),
      excludeUrls: params.excludeUrls || []
    },
    { signal, timeoutMs: 4500 }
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
    .slice(0, 4);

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
