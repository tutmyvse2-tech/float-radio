import { stationSearchVariants, normalizedStationName, withoutFrequency } from '../utils/stationSearch';
import CURATED_STATIONS from '../data/curatedStations.json';
/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Station, CountryItem, GenreItem } from '../types';
import { RU_NAME, CC_EN, getCountryFlag, getTagRussianLabel } from '../data/builtinStations';

const API_MIRRORS = [
  'https://de1.api.radio-browser.info',
  'https://de2.api.radio-browser.info',
  'https://all.api.radio-browser.info'
];

export function isHttpsUrl(url?: string | null): boolean {
  return Boolean(url && /^https:\/\//i.test(url.trim()));
}

let currentMirrorIndex = 0;

async function fetchFromMirrors<T>(endpoint: string, params?: Record<string, string>, signal?: AbortSignal): Promise<T> {
  const qs = params ? '?' + new URLSearchParams(params).toString() : '';
  const startMirrorIndex = currentMirrorIndex;
  let lastError: Error = new Error('Каталог радиостанций временно недоступен');
  for (let i = 0; i < API_MIRRORS.length; i++) {
    if (signal?.aborted) throw new DOMException('Search cancelled', 'AbortError');
    const mirrorIdx = (startMirrorIndex + i) % API_MIRRORS.length;
    const controller = new AbortController();
    const forwardAbort = () => controller.abort();
    signal?.addEventListener('abort', forwardAbort, {once:true});
    if (signal?.aborted) controller.abort();
    let rejectAbort: () => void = () => {};
    const cancelled = new Promise<never>((_resolve,reject)=>{
      rejectAbort = () => reject(new DOMException('Catalogue request cancelled or timed out', 'AbortError'));
      controller.signal.addEventListener('abort', rejectAbort, {once:true});
      if (controller.signal.aborted) rejectAbort();
    });
    // Covers both connection and JSON body. At most three 4-second attempts.
    const timer = setTimeout(() => controller.abort(), 4000);
    try {
      const payload = await Promise.race([(async()=>{
        const response = await fetch(`${API_MIRRORS[mirrorIdx]}${endpoint}${qs}`, {
          headers: {Accept:'application/json'}, signal:controller.signal
        });
        if (!response.ok) throw new Error(`Catalogue HTTP ${response.status}`);
        const value: unknown = await response.json();
        if (!Array.isArray(value)) throw new Error('Invalid catalogue response');
        return value;
      })(), cancelled]);
      if (signal?.aborted) throw new DOMException('Search cancelled', 'AbortError');
      currentMirrorIndex = mirrorIdx;
      return payload as T;
    } catch (err) {
      if (signal?.aborted) throw new DOMException('Search cancelled', 'AbortError');
      lastError = err instanceof Error ? err : new Error('Catalogue request failed');
    } finally {
      clearTimeout(timer);
      signal?.removeEventListener('abort', forwardAbort);
      controller.signal.removeEventListener('abort', rejectAbort);
    }
  }
  throw lastError;
}

export interface SearchStationParams {
  name?: string;
  tag?: string;
  countrycode?: string;
  limit?: number;
  offset?: number;
  order?: 'clickcount' | 'votes' | 'bitrate' | 'name';
  signal?: AbortSignal;
}

interface RawStation {
  stationuuid: string;
  name: string;
  url_resolved?: string;
  url: string;
  homepage?: string;
  favicon?: string;
  tags?: string;
  countrycode?: string;
  country?: string;
  language?: string;
  bitrate?: number;
  codec?: string;
  votes?: number;
  clickcount?: number;
}

export async function searchStations(options: SearchStationParams): Promise<Station[]> {
  const queryParams: Record<string, string> = {
    limit: String(options.limit || 60),
    offset: String(options.offset || 0),
    hidebroken: 'true',
    is_https: 'true',
    order: options.order || 'clickcount',
    reverse: 'true'
  };

  if (options.name?.trim()) queryParams.name = options.name.trim();
  if (options.tag?.trim()) queryParams.tag = options.tag.trim();
  if (options.countrycode?.trim()) queryParams.countrycode = options.countrycode.trim();

  let raw = await fetchFromMirrors<RawStation[]>('/json/stations/search', queryParams, options.signal);
  let simplified = false;
  if (options.name?.trim() && raw.length === 0 && !options.offset) {
    const wanted = normalizedStationName(withoutFrequency(options.name) || options.name);
    for (const variant of stationSearchVariants(options.name).slice(1)) {
      const candidates = await fetchFromMirrors<RawStation[]>('/json/stations/search', { ...queryParams, name: variant }, options.signal);
      raw = candidates.filter(s => { const n = normalizedStationName(withoutFrequency(s.name) || s.name); return n.includes(wanted) || (n.length >= 5 && wanted.includes(n)); });
      if (raw.length) { simplified = true; break; }
    }
  }

  const stations: Station[] = [];
  for (const s of raw || []) {
    const resolved = s.url_resolved?.trim() || '';
    const primary = s.url?.trim() || '';
    const streamUrl = isHttpsUrl(resolved) ? resolved : isHttpsUrl(primary) ? primary : '';
    if (!streamUrl) continue;

    const countryCode = (s.countrycode || '').toUpperCase();
    const countryRu = RU_NAME[s.country || ''] || (countryCode ? CC_EN[countryCode] : '');
    const faviconUrl = s.favicon?.trim() || '';

    stations.push({
      id: s.stationuuid || `station-${Math.random().toString(36).slice(2, 9)}`,
      stationuuid: s.stationuuid || undefined,
      searchMatch: simplified ? 'similar' : undefined,
      name: s.name ? s.name.trim() : 'Радиостанция',
      url: streamUrl,
      homepage: s.homepage?.trim() || undefined,
      language: s.language?.trim() || undefined,
      genre: (s.tags || '')
        .split(',')
        .map(t => t.trim())
        .filter(Boolean)
        .slice(0, 3)
        .map(getTagRussianLabel)
        .join(', '),
      genreTags: (s.tags || '')
        .split(',')
        .map(t => t.trim())
        .filter(Boolean)
        .slice(0, 3)
        .join(', ') || undefined,
      country: countryCode,
      countryName: countryRu || s.country || '',
      favicon: isHttpsUrl(faviconUrl) ? faviconUrl : '',
      bitrate: Number(s.bitrate) || 0,
      codec: s.codec || 'MP3',
      listeners: s.clickcount || 0,
      votes: s.votes || 0
    });
  }

  if (options.name?.trim()) {
    const exact = normalizedStationName(options.name);
    stations.sort((a,b) => Number(normalizedStationName(b.name) === exact) - Number(normalizedStationName(a.name) === exact));
  }
  return stations;
}

export async function fetchStationByUuid(stationuuid: string): Promise<Station | null> {
  const cleanUuid = stationuuid.trim();
  if (!cleanUuid) return null;
  const curated = CURATED_STATIONS.find(station => station.stationuuid === cleanUuid);
  if (curated) return { ...curated };

  const raw = await fetchFromMirrors<RawStation[]>(
    `/json/stations/byuuid/${encodeURIComponent(cleanUuid)}`
  );
  const s = raw?.[0];
  if (!s) return null;

  const resolved = s.url_resolved?.trim() || '';
  const primary = s.url?.trim() || '';
  const streamUrl = isHttpsUrl(resolved) ? resolved : isHttpsUrl(primary) ? primary : '';
  if (!streamUrl) return null;

  const countryCode = (s.countrycode || '').toUpperCase();
  const countryRu = RU_NAME[s.country || ''] || (countryCode ? CC_EN[countryCode] : '');
  const faviconUrl = s.favicon?.trim() || '';

  return {
    id: s.stationuuid || cleanUuid,
    stationuuid: s.stationuuid || cleanUuid,
    name: s.name ? s.name.trim() : 'Радиостанция',
    url: streamUrl,
    homepage: s.homepage?.trim() || undefined,
    language: s.language?.trim() || undefined,
    genre: (s.tags || '')
      .split(',')
      .map(t => t.trim())
      .filter(Boolean)
      .slice(0, 3)
      .map(getTagRussianLabel)
      .join(', '),
    genreTags: (s.tags || '')
      .split(',')
      .map(t => t.trim())
      .filter(Boolean)
      .slice(0, 3)
      .join(', ') || undefined,
    country: countryCode,
    countryName: countryRu || s.country || '',
    favicon: isHttpsUrl(faviconUrl) ? faviconUrl : '',
    bitrate: Number(s.bitrate) || 0,
    codec: s.codec || 'MP3',
    listeners: s.clickcount || 0,
    votes: s.votes || 0
  };
}

export async function fetchCountries(): Promise<CountryItem[]> {
  interface RawCountry {
    name: string;
    iso_3166_1: string;
    stationcount: number;
  }

  const raw = await fetchFromMirrors<RawCountry[]>('/json/countries');
  const items: CountryItem[] = [];

  for (const c of raw || []) {
    if (!c.iso_3166_1 || !c.stationcount) continue;
    const code = c.iso_3166_1.toUpperCase();
    const ru = RU_NAME[c.name] || (CC_EN[code] ? RU_NAME[CC_EN[code]] : c.name);

    items.push({
      code,
      nameEn: c.name,
      nameRu: ru || c.name,
      stationCount: c.stationcount,
      flag: getCountryFlag(code)
    });
  }

  return items;
}

export async function fetchTopGenres(): Promise<GenreItem[]> {
  interface RawTag {
    name: string;
    stationcount: number;
  }

  const raw = await fetchFromMirrors<RawTag[]>('/json/tags', {
    order: 'stationcount',
    reverse: 'true',
    limit: '300',
    hidebroken: 'true'
  });

  return (raw || [])
    .filter(t => t.name && t.name.length <= 32 && t.stationcount > 10)
    .map(t => ({
      tag: t.name.toLowerCase().trim(),
      nameRu: getTagRussianLabel(t.name),
      count: t.stationcount
    }));
}

/**
 * Direct short ICY title fetch (where CORS allows)
 */
export async function fetchIcyTitleDirect(streamUrl: string): Promise<string> {
  if (!isHttpsUrl(streamUrl)) return '';
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 6000);

  try {
    const res = await fetch(streamUrl, {
      headers: { 'Icy-MetaData': '1' },
      signal: controller.signal,
      cache: 'no-store'
    });

    const metaInt = parseInt(res.headers.get('icy-metaint') || res.headers.get('Icy-MetaInt') || '0', 10);
    if (!metaInt || !res.body) return '';

    const reader = res.body.getReader();
    const chunks: Uint8Array[] = [];
    let total = 0;
    let title = '';

    while (total < metaInt + 4096) {
      const step = await reader.read();
      if (step.done) break;
      chunks.push(step.value);
      total += step.value.length;

      if (total >= metaInt) {
        const out = new Uint8Array(total);
        let off = 0;
        for (const c of chunks) {
          out.set(c, off);
          off += c.length;
        }

        const len = out[metaInt] * 16;
        if (len > 0 && out.length >= metaInt + 1 + len) {
          const meta = new TextDecoder('utf-8').decode(out.subarray(metaInt + 1, metaInt + 1 + len));
          const match = /StreamTitle\s*=\s*'([^']*)'/.exec(meta);
          title = match ? match[1].trim() : '';
          break;
        }
      }
    }

    try { await reader.cancel(); } catch { /* ignore */ }
    return title;
  } catch {
    return '';
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Probes an audio stream URL using an isolated muted HTMLAudioElement
 * to verify real browser playback capability before listing a station.
 */
export function probeAudioStream(url: string, timeoutMs = 5000): Promise<boolean> {
  return new Promise(resolve => {
    if (!isHttpsUrl(url)) {
      resolve(false);
      return;
    }

    const audio = new Audio();
    audio.muted = true;
    audio.volume = 0;
    audio.preload = 'auto';

    let settled = false;
    const cleanup = (ok: boolean) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      audio.removeEventListener('loadedmetadata', onSuccess);
      audio.removeEventListener('loadeddata', onSuccess);
      audio.removeEventListener('canplay', onSuccess);
      audio.removeEventListener('canplaythrough', onSuccess);
      audio.removeEventListener('error', onFail);
      try {
        audio.pause();
        audio.removeAttribute('src');
        audio.load();
      } catch {
        // ignore cleanup error
      }
      resolve(ok);
    };

    const onSuccess = () => cleanup(true);
    const onFail = () => cleanup(false);

    const timer = setTimeout(() => cleanup(false), timeoutMs);

    audio.addEventListener('loadedmetadata', onSuccess, { once: true });
    audio.addEventListener('loadeddata', onSuccess, { once: true });
    audio.addEventListener('canplay', onSuccess, { once: true });
    audio.addEventListener('canplaythrough', onSuccess, { once: true });
    audio.addEventListener('error', onFail, { once: true });

    try {
      audio.src = url;
      audio.load();
    } catch {
      cleanup(false);
    }
  });
}

const STREAM_CACHE_TTL_MS = 3 * 60 * 1000;
const streamProbeCache = new Map<string, { ok: boolean; checkedAt: number }>();
const inFlightProbes = new Map<string, Promise<boolean>>();
let activeProbes = 0;
const probeWaiters: Array<() => void> = [];
async function limitedProbe(url: string, timeoutMs: number): Promise<boolean> {
  await new Promise<void>(resolve => {
    const start = () => { activeProbes++; resolve(); };
    if (activeProbes < 4) start(); else probeWaiters.push(start);
  });
  try { return await probeAudioStream(url, timeoutMs); }
  finally { activeProbes--; probeWaiters.shift()?.(); }
}

export function getCachedStreamStatus(url: string): 'ok' | 'offline' | undefined {
  const entry = streamProbeCache.get(url);
  if (!entry) return undefined;
  if (Date.now() - entry.checkedAt > STREAM_CACHE_TTL_MS) {
    streamProbeCache.delete(url);
    return undefined;
  }
  return entry.ok ? 'ok' : 'offline';
}

/**
 * Cached and deduplicated audio stream probe.
 */
export function probeAudioStreamCached(
  url: string,
  timeoutMs = 4000,
  forceRecheck = false
): Promise<boolean> {
  if (!url) return Promise.resolve(false);

  if (!forceRecheck) {
    const cached = streamProbeCache.get(url);
    if (cached && Date.now() - cached.checkedAt <= STREAM_CACHE_TTL_MS) {
      return Promise.resolve(cached.ok);
    }
  }

  const existing = inFlightProbes.get(url);
  if (existing) return existing;

  const promise = limitedProbe(url, timeoutMs)
    .then(ok => {
      streamProbeCache.set(url, { ok, checkedAt: Date.now() });
      return ok;
    })
    .finally(() => {
      inFlightProbes.delete(url);
    });

  inFlightProbes.set(url, promise);
  return promise;
}

/**
 * Verifies a list of candidate stations in parallel batches before displaying them.
 * Calls `onVerifiedBatch` progressively so verified stations appear quickly.
 */
export async function verifyStationsProgressive(
  candidates: Station[],
  options?: {
    concurrency?: number;
    timeoutMs?: number;
    signal?: AbortSignal;
    forceRecheck?: boolean;
    onVerifiedBatch?: (
      verifiedSoFar: Station[],
      batchStatuses: Record<string, 'ok' | 'offline'>
    ) => void;
  }
): Promise<{ verified: Station[]; statusMap: Record<string, 'ok' | 'offline'> }> {
  const concurrency = options?.concurrency ?? 6;
  const timeoutMs = options?.timeoutMs ?? 4500;
  const signal = options?.signal;
  const forceRecheck = options?.forceRecheck ?? false;

  const seen = new Set<string>();
  const ordered: Station[] = [];
  for (const st of candidates) {
    if (!isHttpsUrl(st.url) || seen.has(st.url)) continue;
    seen.add(st.url);
    ordered.push(st);
  }

  const verified: Station[] = [];
  const statusMap: Record<string, 'ok' | 'offline'> = {};

  for (let i = 0; i < ordered.length; i += concurrency) {
    if (signal?.aborted) break;

    const chunk = ordered.slice(i, i + concurrency);
    const results = await Promise.all(
      chunk.map(async st => {
        if (signal?.aborted) return { station: st, ok: false };
        const ok = await probeAudioStreamCached(st.url, timeoutMs, forceRecheck);
        return { station: st, ok };
      })
    );

    if (signal?.aborted) break;

    const batchStatuses: Record<string, 'ok' | 'offline'> = {};
    for (const res of results) {
      const status: 'ok' | 'offline' = res.ok ? 'ok' : 'offline';
      statusMap[res.station.url] = status;
      batchStatuses[res.station.url] = status;
      if (res.ok) {
        verified.push(res.station);
      }
    }

    options?.onVerifiedBatch?.([...verified], batchStatuses);
  }

  return { verified, statusMap };
}

/**
 * Loads up to `targetCount` stations for a music style/genre, verifying each
 * stream with live diagnostics. Whenever a station has no active stream,
 * automatically pulls and diagnoses replacement stations from that genre.
 */
export async function fetchVerifiedStationsByGenre(
  tag: string,
  targetCount = 10,
  fallbackCandidates: Station[] = [],
  onProgress?: (verified: Station[], testedCount: number, nextOffset: number) => void,
  signal?: AbortSignal,
  options?: {
    startOffset?: number;
    excludeUrls?: string[];
  }
): Promise<{ stations: Station[]; nextOffset: number }> {
  const verified: Station[] = [];
  const seenUrls = new Set<string>(options?.excludeUrls || []);
  const queue: Station[] = [];
  const apiCandidates: Station[] = [];
  let testedCount = 0;
  let offset = options?.startOffset || 0;
  let apiExhausted = false;
  const pageSize = 25;
  const maxPages = 3;
  let pageCount = 0;

  const enqueueCandidates = (items: Station[], fromApi = false) => {
    for (const st of items) {
      if (!isHttpsUrl(st.url) || seenUrls.has(st.url)) continue;
      seenUrls.add(st.url);
      queue.push(st);
      if (fromApi) {
        apiCandidates.push(st);
      }
    }
  };

  const fetchNextBatch = async () => {
    if (apiExhausted || pageCount >= maxPages) return;
    pageCount += 1;
    try {
      const batch = await searchStations({
        tag,
        limit: pageSize,
        offset,
        order: 'clickcount'
      });
      offset += batch.length;
      if (batch.length < pageSize) {
        apiExhausted = true;
      }
      enqueueCandidates(batch, true);
    } catch {
      apiExhausted = true;
    }
  };

  await fetchNextBatch();

  // If we refreshed past the end of API results, wrap around to offset 0 cleanly
  if (queue.length === 0 && (options?.startOffset || 0) > 0) {
    offset = 0;
    apiExhausted = false;
    seenUrls.clear();
    await fetchNextBatch();
  }

  if (queue.length < targetCount && fallbackCandidates.length > 0) {
    enqueueCandidates(fallbackCandidates);
  }

  while (verified.length < targetCount && !signal?.aborted) {
    if (queue.length === 0) {
      if (!apiExhausted && pageCount < maxPages) {
        await fetchNextBatch();
      }
      if (queue.length === 0 && fallbackCandidates.length > 0) {
        enqueueCandidates(fallbackCandidates);
      }
      if (queue.length === 0) {
        break;
      }
    }

    const needed = targetCount - verified.length;
    const chunkSize = Math.min(4, Math.max(1, needed), queue.length);
    const chunk = queue.splice(0, chunkSize);

    const results = await Promise.all(
      chunk.map(async st => {
        if (signal?.aborted) return { station: st, ok: false };
        const ok = await probeAudioStreamCached(st.url, 4500);
        return { station: st, ok };
      })
    );

    if (signal?.aborted) break;

    testedCount += results.length;
    let added = false;
    for (const res of results) {
      if (res.ok && verified.length < targetCount) {
        verified.push(res.station);
        added = true;
      }
    }

    if (added) {
      onProgress?.([...verified], testedCount, offset);
    }
  }

  // Ensure genre cards never drop to 0/10: fill remaining slots with HTTPS fallback & API candidates
  const finalList = [...verified];
  const finalUrls = new Set(finalList.map(s => s.url));
  for (const st of [...fallbackCandidates, ...apiCandidates]) {
    if (finalList.length >= targetCount) break;
    if (!isHttpsUrl(st.url) || finalUrls.has(st.url)) continue;
    finalUrls.add(st.url);
    finalList.push(st);
  }

  return {
    stations: finalList.slice(0, targetCount),
    nextOffset: apiExhausted ? 0 : offset
  };
}


