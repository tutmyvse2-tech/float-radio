import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { build } from 'esbuild';
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { JSDOM } from 'jsdom';

const require = createRequire(import.meta.url);
async function loadService(entry) {
  const result = await build({
    entryPoints: [entry], bundle: true, write: false,
    platform: 'node', format: 'cjs', packages: 'external'
  });
  const mod = { exports: {} };
  new Function('require', 'module', 'exports', result.outputFiles[0].text)(require, mod, mod.exports);
  return mod.exports;
}

let live = 0;
let maximum = 0;
let created = 0;
class TestAudio extends EventTarget {
  src = '';
  muted = false;
  volume = 0;
  preload = '';
  running = false;
  constructor() { super(); created++; }
  load() {
    if (!this.src || this.running) return;
    this.running = true;
    live++;
    maximum = Math.max(maximum, live);
    const src = this.src;
    const delay = src.includes('/slow') ? 30 : 5;
    setTimeout(() => this.dispatchEvent(new Event(src.includes('/bad') ? 'error' : 'canplay')), delay);
  }
  pause() {
    if (this.running) { live--; this.running = false; }
  }
  removeAttribute(name) { if (name === 'src') this.src = ''; }
}
globalThis.Audio = TestAudio;
const api = await loadService('src/services/radioApi.ts');

const same = api.probeAudioStreamCached('https://audio.invalid/same');
assert.equal(api.probeAudioStreamCached('https://audio.invalid/same'), same, 'deduplicates an in-flight probe');
const jobs = Array.from({ length: 18 }, (_, i) => api.probeAudioStreamCached(`https://audio.invalid/${i}`));
assert.deepEqual(await Promise.all(jobs), Array(18).fill(true));
assert.equal(await same, true);
assert.equal(maximum, 4, 'shared probe cap remains four');
assert.equal(live, 0, 'audio elements are cleaned up');
const beforeCacheHit = created;
assert.equal(await api.probeAudioStreamCached('https://audio.invalid/same'), true);
assert.equal(created, beforeCacheHit, 'fresh success is served from cache');
assert.equal(await api.probeAudioStreamCached('https://audio.invalid/bad'), false);
assert.equal(await api.probeAudioStreamCached('http://audio.invalid/insecure'), false);

const confirmedUrl = 'https://audio.invalid/bad-confirmed-by-playback';
assert.equal(await api.probeAudioStreamCached(confirmedUrl), false);
assert.equal(api.getCachedStreamStatus(confirmedUrl), 'offline');
api.recordStreamPlaybackSuccess(confirmedUrl);
assert.equal(api.getCachedStreamStatus(confirmedUrl), 'ok', 'real playback overrides a stale failed probe');

const raceUrl = 'https://audio.invalid/bad-slow-playback-race';
const racingProbe = api.probeAudioStreamCached(raceUrl);
await new Promise(resolve => setTimeout(resolve, 5));
api.recordStreamPlaybackSuccess(raceUrl);
assert.equal(await racingProbe, true, 'a probe already in flight cannot overwrite a later confirmed playback');
assert.equal(api.getCachedStreamStatus(raceUrl), 'ok');
assert.equal(live, 0);

const realNow = Date.now;
let now = 1_800_000_000_000;
Date.now = () => now;
try {
  const successUrl = 'https://audio.invalid/cache-success';
  assert.equal(await api.probeAudioStreamCached(successUrl), true);
  assert.equal(api.getCachedStreamStatus(successUrl), 'ok');
  const afterSuccessProbe = created;
  now += 4 * 60 * 1000;
  assert.equal(api.getCachedStreamStatus(successUrl), 'ok', 'success remains fresh before five minutes');
  assert.equal(await api.probeAudioStreamCached(successUrl), true);
  assert.equal(created, afterSuccessProbe);
  now += 2 * 60 * 1000;
  assert.equal(api.getCachedStreamStatus(successUrl), undefined, 'success expires after five minutes');
  await api.probeAudioStreamCached(successUrl);
  assert.equal(created, afterSuccessProbe + 1);

  const failureUrl = 'https://audio.invalid/bad-cache-failure';
  assert.equal(await api.probeAudioStreamCached(failureUrl), false);
  assert.equal(api.getCachedStreamStatus(failureUrl), 'offline');
  const afterFailureProbe = created;
  now += 59 * 1000;
  assert.equal(api.getCachedStreamStatus(failureUrl), 'offline', 'failure remains fresh before one minute');
  assert.equal(await api.probeAudioStreamCached(failureUrl), false);
  assert.equal(created, afterFailureProbe);
  now += 2 * 1000;
  assert.equal(api.getCachedStreamStatus(failureUrl), undefined, 'failure expires after one minute');
  await api.probeAudioStreamCached(failureUrl);
  assert.equal(created, afterFailureProbe + 1);
} finally {
  Date.now = realNow;
}

const candidates = Array.from({ length: 30 }, (_, i) => ({
  id: `target-${i}`, url: `https://audio.invalid/target-${i}`, name: `Target ${i}`
}));
const started = [];
const batches = [];
const limited = await api.verifyStationsProgressive(candidates, {
  concurrency: 2,
  stopAfterVerified: 10,
  onProbeStart: batch => started.push(...batch.map(station => station.url)),
  onVerifiedBatch: (verified, statuses) => batches.push({ verified: verified.length, count: Object.keys(statuses).length })
});
assert.equal(limited.verified.length, 10);
assert.equal(started.length, 10, 'stopAfterVerified avoids checking the remaining 20 candidates');
assert.equal(Object.keys(limited.statusMap).length, 10);
assert.equal(batches.length, 5);

const defaultStarted = [];
const defaultRun = await api.verifyStationsProgressive(candidates.slice(0, 5), {
  concurrency: 2,
  onProbeStart: batch => defaultStarted.push(...batch.map(station => station.url))
});
assert.equal(defaultRun.verified.length, 5);
assert.equal(defaultStarted.length, 5, 'default keeps full verification behavior for existing player callers');
console.log('PASS stream probe service: dedup, shared concurrency, cleanup, TTLs, playback-success override/race handling, bounded initial verification, unchanged default verification.');

const mockModules = {
  '../context/StationDetailsContext': `export const useStationDetails=()=>({open:()=>{}});`,
  '../i18n': `export const useI18n=()=>({t:value=>value,isEn:false,lang:'ru'});`,
  '../context/RadioContext': `export const useRadio=()=>globalThis.__streamProbeRadio||({currentStation:null,status:'paused',playStation:()=>{},toggleFavorite:()=>{},isFavorite:()=>false});`,
  '../data/builtinStations': `export const getCountryFlag=()=>'';`,
  '../utils/localize': `export const stationGenre=station=>station.genre||'';export const localizeCountryName=station=>station.countryName||'';`,
  '../utils/stationSlug': `export const useStationSlugMap=()=>{};export const getStationSeoHref=()=>null;export const getStationPlayHref=()=>'/play';export const getSafeHomepageUrl=()=>null;`
};
const stationListBundle = await build({
  entryPoints: ['src/components/StationList.tsx'], bundle: true, write: false,
  platform: 'node', format: 'cjs', packages: 'external',
  plugins: [{
    name: 'station-list-test-mocks',
    setup(builder) {
      builder.onResolve({ filter: /^\.\.\// }, args => Object.hasOwn(mockModules, args.path)
        ? { path: args.path, namespace: 'station-list-mock' }
        : undefined);
      builder.onLoad({ filter: /.*/, namespace: 'station-list-mock' }, args => ({
        contents: mockModules[args.path], loader: 'ts'
      }));
    }
  }]
});
const icons = Object.fromEntries(['Star','Loader2','Signal','Play','Pause','Radio','RefreshCw','ExternalLink'].map(name => [name, () => null]));
const stationListRequire = specifier => specifier === 'lucide-react' ? icons : require(specifier);
const stationListModule = { exports: {} };
new Function('require', 'module', 'exports', stationListBundle.outputFiles[0].text)(stationListRequire, stationListModule, stationListModule.exports);
const StationList = stationListModule.exports.StationList;

class TestIntersectionObserver {
  static instances = [];
  constructor(callback, options) {
    this.callback = callback;
    this.options = options;
    this.targets = new Set();
    this.disconnected = false;
    TestIntersectionObserver.instances.push(this);
  }
  observe(target) { this.targets.add(target); }
  disconnect() { this.disconnected = true; this.targets.clear(); }
  enter(target, isIntersecting = true) {
    this.callback([{ target, isIntersecting }], this);
  }
}
const dom = new JSDOM('<main class="station-scroll-container"><div id="root"></div></main>', { url: 'https://float-radio.test/' });
dom.window.HTMLElement.prototype.scrollIntoView = () => {};
const previous = {
  window: globalThis.window, document: globalThis.document,
  HTMLElement: globalThis.HTMLElement, IntersectionObserver: globalThis.IntersectionObserver,
  IS_REACT_ACT_ENVIRONMENT: globalThis.IS_REACT_ACT_ENVIRONMENT,
  __streamProbeRadio: globalThis.__streamProbeRadio
};
Object.assign(globalThis, {
  window: dom.window, document: dom.window.document,
  HTMLElement: dom.window.HTMLElement,
  IntersectionObserver: TestIntersectionObserver,
  IS_REACT_ACT_ENVIRONMENT: true
});
try {
  const rootElement = document.getElementById('root');
  const scrollRoot = document.querySelector('.station-scroll-container');
  const root = createRoot(rootElement);
  const stations = Array.from({ length: 20 }, (_, i) => ({
    id: `visible-${i}`, url: `https://audio.invalid/visible-${i}`,
    name: `Visible ${i}`, genre: 'jazz', country: '', favicon: '', bitrate: 128
  }));
  const probed = [];
  const props = {
    stations, isLoading: false, hasMore: false, onLoadMore: () => {},
    listTitle: 'Stations', streamStatuses: {}, isVerifyingStreams: false,
    onProbeStation: station => probed.push(station.id)
  };
  await act(async () => root.render(React.createElement(StationList, props)));
  const observer = TestIntersectionObserver.instances.at(-1);
  assert(observer, 'visible-probe observer is created for the live catalogue');
  assert.equal(observer.options.root, scrollRoot, 'observer is scoped to the catalogue scroller');
  assert.equal(observer.options.rootMargin, '0px', 'no off-screen prefetch margin');
  assert.equal(observer.targets.size, 20);
  assert.deepEqual(probed, [], 'mounting the 20-row list does not probe every station');
  const rows = [...document.querySelectorAll('[data-stream-probe-index]')];
  observer.enter(rows[3], false);
  assert.deepEqual(probed, [], 'off-screen rows do not start a probe');
  observer.enter(rows[3], true);
  observer.enter(rows[9], true);
  assert.deepEqual(probed, ['visible-3', 'visible-9']);
  await act(async () => root.render(React.createElement(StationList, { ...props, onProbeStation: undefined })));
  assert.equal(observer.disconnected, true, 'observer is cleaned up when probing is disabled');
  assert.equal(TestIntersectionObserver.instances.length, 1);

  const playingStation = stations[3];
  globalThis.__streamProbeRadio = {
    currentStation: playingStation, status: 'playing', playStation: () => {},
    toggleFavorite: () => {}, isFavorite: () => false
  };
  await act(async () => root.render(React.createElement(StationList, {
    ...props, stations: [playingStation], onProbeStation: undefined,
    streamStatuses: { [playingStation.url]: 'offline' }
  })));
  assert.equal(
    document.querySelector('[aria-label="Проверка не подтвердила доступность потока"]'),
    null,
    'the currently playing station never shows a stale unavailable indicator'
  );
  await act(async () => root.unmount());
  dom.window.close();
  console.log('PASS StationList: viewport-only probes, observer cleanup, and no stale unavailable icon for a confirmed playing station.');
} finally {
  for (const [key, value] of Object.entries(previous)) {
    if (value === undefined) delete globalThis[key];
    else globalThis[key] = value;
  }
}

const appSource = fs.readFileSync('src/App.tsx', 'utf8');
assert(!appSource.includes('verifyStationsProgressive'), 'catalogue mount no longer bulk-verifies the full API page');
assert(appSource.includes('getCachedStreamStatus(url)'), 'visible checks reuse fresh status cache');
assert(appSource.includes("onProbeStation={sourceTab === 'all' ? probeVisibleStation : undefined}"));
assert(appSource.includes('url !== currentlyPlayingUrl && !getCachedStreamStatus(url)'), 'saved lists skip the active station and reuse fresh cache hits');
assert(appSource.includes('recordStreamPlaybackSuccess(url)'), 'actual playing state overrides false-negative diagnostics');
assert(appSource.includes("status === 'playing' && isHttpsUrl(currentStation?.url)"), 'currently playing URLs are excluded from saved-list probes');
assert(appSource.includes('probeAudioStreamCached(url, 4000, true)'), 'manual refresh still forces a new probe for other stations');
console.log('PASS App policy: viewport probes, cache reuse, confirmed-playback override, and manual refresh semantics.');
