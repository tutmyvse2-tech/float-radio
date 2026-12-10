// Deterministic runtime tests: real observer/analytics and React RadioProvider.
// Media, auth, catalogue and network boundaries are mocked. No real streams/API calls.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {createRequire} from 'node:module';
import {build, transformSync} from 'esbuild';
import {JSDOM} from 'jsdom';
import React, {act} from 'react';
import {createRoot} from 'react-dom/client';
const require = createRequire(import.meta.url);
const load = (file, globals = {}) => {
  const module = {exports: {}};
  vm.runInNewContext(transformSync(fs.readFileSync(file, 'utf8'), {loader: 'ts', format: 'cjs', target: 'es2022'}).code,
    {module, exports: module.exports, ...globals});
  return module.exports;
};
const {observePlaybackStarted} = load('src/services/playbackStarted.ts');
let consent = true, calls = [];
const win = {FloatPrivacy: {granted: () => consent}, ym: (...args) => calls.push(args)};
const {trackGoal, YM_COUNTER_ID} = load('src/services/analytics.ts', {window: win});

class Media extends EventTarget {
  paused = true; ended = false; error = null; readyState = 0;
  src = 'https://audio.example/a'; currentSrc = '';
  emit(type) { this.dispatchEvent(new Event(type)); }
  request() { this.paused = false; this.emit('play'); }
  playing() { this.currentSrc = this.src; this.readyState = 3; this.emit('playing'); }
}
const fixture = () => {
  consent = true; calls = [];
  const audio = new Media();
  return {audio, stop: observePlaybackStarted(audio, () => trackGoal('playback_started'))};
};
let e = fixture();
e.audio.request();
for (const event of ['waiting', 'canplay', 'loadeddata', 'timeupdate']) e.audio.emit(event);
assert.equal(calls.length, 0);
e.audio.readyState = 2; e.audio.emit('playing'); assert.equal(calls.length, 0);
e.audio.error = {}; e.audio.readyState = 3; e.audio.emit('playing'); assert.equal(calls.length, 0);
e.audio.error = null; e.audio.ended = true; e.audio.emit('playing'); assert.equal(calls.length, 0);
e.audio.ended = false; e.audio.paused = true; e.audio.emit('playing'); assert.equal(calls.length, 0);
e.audio.paused = false; e.audio.playing();
assert.deepEqual(calls, [[YM_COUNTER_ID, 'reachGoal', 'playback_started']]);
for (const event of ['playing', 'waiting', 'playing', 'stalled', 'canplay', 'playing', 'timeupdate']) e.audio.emit(event);
assert.equal(calls.length, 1);
console.log('PASS start only on valid playing; no goal on request/loading/error/ended/paused/insufficient data; buffer recovery deduplicated.');
e.audio.paused = true; e.audio.emit('pause');
e.audio.request(); e.audio.playing(); assert.equal(calls.length, 2);
e.audio.playing(); assert.equal(calls.length, 2);
e.audio.src = 'https://audio.example/b'; e.audio.currentSrc = ''; e.audio.readyState = 0;
e.audio.request(); assert.equal(calls.length, 2); e.audio.playing(); assert.equal(calls.length, 3);
// Native source change/autoplay can be observed without assuming a UI handler.
e.audio.src = 'https://audio.example/c'; e.audio.playing(); assert.equal(calls.length, 4);
e.stop(); e.stop(); e.audio.request(); e.audio.playing(); assert.equal(calls.length, 4);
console.log('PASS pause/resume, station changes and cleanup; listener never needs player controls.');

e = fixture(); consent = false; e.audio.request(); e.audio.playing(); assert.equal(calls.length, 0);
consent = true; e.audio.emit('waiting'); e.audio.playing(); assert.equal(calls.length, 0);
e.audio.paused = true; e.audio.emit('pause'); e.audio.request(); e.audio.playing(); assert.equal(calls.length, 1);
consent = false; e.audio.request(); e.audio.playing(); assert.equal(calls.length, 1);
e.stop();
console.log('PASS consent denial/withdrawal and no retrospective event after late consent.');

e = fixture(); win.ym = undefined; e.audio.request(); e.audio.playing();
win.ym = (...args) => calls.push(args); e.audio.playing(); assert.equal(calls.length, 0);
e.audio.request(); e.audio.playing(); assert.equal(calls.length, 1); e.stop();
e = fixture(); win.ym = () => { throw Error('blocked tracker'); };
e.audio.request(); assert.doesNotThrow(() => e.audio.playing()); e.stop();
let reports = 0; const throwing = new Media(); const stopThrowing = observePlaybackStarted(throwing, () => {reports++; throw Error('report');});
throwing.request(); assert.doesNotThrow(() => throwing.playing()); throwing.playing(); assert.equal(reports, 1); stopThrowing();
win.ym = (...args) => calls.push(args);
console.log('PASS missing/blocked/throwing analytics is fail-safe and does not replay old starts.');

consent = true; calls = [];
for (const goal of ['play', 'playback_started', 'favorite', 'search', 'share']) trackGoal(goal, {query: 'private', station_id: 'secret'});
trackGoal('listen_30s'); trackGoal('arbitrary');
assert.equal(calls.length, 5); assert(calls.every(args => args.length === 3));
assert(!JSON.stringify(calls).includes('private')); assert(!JSON.stringify(calls).includes('secret'));
assert.equal(YM_COUNTER_ID, 114808337);
console.log('PASS exact new allowlist entry, existing goals retained, no arbitrary/30-second goal, no event parameters.');

const contextSource = fs.readFileSync('src/context/RadioContext.tsx', 'utf8');
assert.equal((contextSource.match(/observePlaybackStarted\(audio,/g) || []).length, 1);
assert.equal((contextSource.match(/stopPlaybackStarted\(\)/g) || []).length, 1);
assert.equal((contextSource.match(/trackGoal\('play',/g) || []).length, 3);
assert.equal((contextSource.match(/trackGoal\('playback_started'\)/g) || []).length, 1);
assert(contextSource.indexOf('stopPlaybackStarted();') < contextSource.indexOf("audio.removeEventListener('playing', onPlay)"));

const mocks = {
  auth: 'export const onAuthStateChanged=(_,cb)=>{cb(null);return()=>{}};',
  firebase: 'export const auth={};export const signInWithGooglePopup=async()=>null;export const signOutFirebase=async()=>{};',
  likes: 'export const subscribeUserLikedTrackKeys=()=>()=>{};export const subscribeUserLikedStationKeys=()=>()=>{};',
  api: "export const isHttpsUrl=u=>typeof u==='string'&&u.startsWith('https://');export const fetchIcyTitleDirect=async()=>null;",
  builtin: 'export const BUILTIN_STATIONS=[{id:"a",name:"Station A",url:"https://audio.example/a",genre:"Test"},{id:"b",name:"Station B",url:"https://audio.example/b",genre:"Test"}];'
};
const bundle = await build({entryPoints: ['src/context/RadioContext.tsx'], bundle: true, write: false,
  platform: 'node', format: 'cjs', packages: 'external', plugins: [{name: 'offline-player-boundaries', setup(b) {
    b.onResolve({filter: /^firebase\/auth$/}, () => ({path: 'auth', namespace: 'mock'}));
    b.onResolve({filter: /^\.\.\/firebase$/}, () => ({path: 'firebase', namespace: 'mock'}));
    b.onResolve({filter: /services\/(trackLikesDb|stationLikesDb)$/}, () => ({path: 'likes', namespace: 'mock'}));
    b.onResolve({filter: /services\/radioApi$/}, () => ({path: 'api', namespace: 'mock'}));
    b.onResolve({filter: /data\/builtinStations$/}, () => ({path: 'builtin', namespace: 'mock'}));
    b.onLoad({filter: /.*/, namespace: 'mock'}, args => ({contents: mocks[args.path]}));
  }}]});
const mod = {exports: {}};
new Function('require', 'module', 'exports', bundle.outputFiles[0].text)(require, mod, mod.exports);
const {RadioProvider, useRadio} = mod.exports;
const originalFetch = globalThis.fetch;
globalThis.fetch = () => { throw Error('Network forbidden in playback test'); };
try {
  for (const lang of ['ru', 'en']) {
    const dom = new JSDOM('<html><head><meta name="theme-color"></head><body><div id="root"></div></body></html>', {url: 'https://float-radio.com/' + (lang === 'en' ? 'en/' : '')});
    dom.window.document.documentElement.lang = lang;
    const mediaActions = new Map(), audioInstances = [], events = [];
    let allow = true, radio;
    const nav = dom.window.navigator;
    Object.defineProperty(nav, 'mediaSession', {value: {setActionHandler: (name, handler) => mediaActions.set(name, handler)}});
    Object.defineProperty(globalThis, 'navigator', {value: nav, configurable: true});
    Object.assign(globalThis, {window: dom.window, document: dom.window.document, location: dom.window.location,
      localStorage: dom.window.localStorage, IS_REACT_ACT_ENVIRONMENT: true,
      requestAnimationFrame: () => 1, cancelAnimationFrame: () => {},
      MediaMetadata: class {constructor(value) {Object.assign(this, value);}}
    });
    window.matchMedia = () => ({matches: false, addEventListener() {}, removeEventListener() {}});
    window.FloatPrivacy = {granted: () => allow};
    window.ym = (...args) => events.push(args);
    class FakeAudio extends dom.window.EventTarget {
      paused = true; ended = false; error = null; readyState = 0; currentSrc = ''; _src = '';
      volume = 1; muted = false; playCalls = 0; pauseCalls = 0; rejectPlay = false;
      constructor() {super(); audioInstances.push(this);}
      set src(value) {this._src = value; this.currentSrc = ''; this.readyState = 0; this.paused = true;}
      get src() {return this._src;}
      emit(type) {this.dispatchEvent(new dom.window.Event(type));}
      play() {
        this.playCalls++;
        if (this.rejectPlay) return Promise.reject(Error('stream blocked'));
        const wasPaused = this.paused; this.paused = false;
        if (wasPaused) this.emit('play');
        return Promise.resolve();
      }
      pause() {this.pauseCalls++; this.paused = true; this.emit('pause');}
      playing() {this.currentSrc = this.src; this.readyState = 3; this.emit('playing');}
    }
    globalThis.Audio = FakeAudio;
    function Probe() {radio = useRadio(); return null;}
    const root = createRoot(document.getElementById('root'));
    await act(async () => root.render(React.createElement(React.StrictMode, null,
      React.createElement(RadioProvider, null, React.createElement(Probe)))));
    const audio = audioInstances.at(-1);
    const goalCount = name => events.filter(args => args[1] === 'reachGoal' && args[2] === name).length;
    const station = {id: 'a', name: 'Station A', url: 'https://audio.example/a', genre: 'Test'};
    assert.equal(goalCount('playback_started'), 0);
    await act(async () => radio.playStation(station));
    assert.equal(goalCount('play'), 1);
    assert.equal(goalCount('playback_started'), 0, 'fulfilled play promise must not count');
    const initialCalls = audio.playCalls;
    await act(async () => audio.playing());
    assert.equal(goalCount('playback_started'), 1);
    await act(async () => {audio.emit('waiting'); audio.playing(); audio.playing();});
    assert.equal(goalCount('playback_started'), 1);
    assert.equal(audio.playCalls, initialCalls, 'analytics must not restart audio');
    await act(async () => radio.setVolume(.4));
    await act(async () => radio.toggleMute());
    await act(async () => radio.setTheme('light'));
    await act(async () => radio.setActiveQueue([station]));
    assert.equal(goalCount('playback_started'), 1);
    assert.equal(audioInstances.at(-1), audio);
    await act(async () => radio.togglePlay()); // pause
    await act(async () => radio.togglePlay()); // resume, promise alone insufficient
    assert.equal(goalCount('playback_started'), 1);
    await act(async () => audio.playing());
    assert.equal(goalCount('playback_started'), 2);
    await act(async () => radio.playStation({...station, id: 'b', name: 'Station B', url: 'https://audio.example/b'}));
    assert.equal(goalCount('playback_started'), 2);
    await act(async () => audio.playing());
    assert.equal(goalCount('playback_started'), 3);
    await act(async () => mediaActions.get('pause')());
    await act(async () => mediaActions.get('play')());
    await act(async () => audio.playing());
    assert.equal(goalCount('playback_started'), 4);
    allow = false;
    await act(async () => radio.playStation({...station, id: 'c', url: 'https://audio.example/c'}));
    await act(async () => audio.playing());
    assert.equal(goalCount('playback_started'), 4);
    allow = true;
    await act(async () => audio.playing());
    assert.equal(goalCount('playback_started'), 4, 'no retroactive goal on buffer/consent change');
    audio.rejectPlay = true;
    await act(async () => radio.playStation({...station, id: 'd', url: 'https://audio.example/d'}));
    assert.equal(goalCount('playback_started'), 4, 'failed start must not count');
    assert.equal(radio.status, 'error');
    assert(events.every(args => args[0] === YM_COUNTER_ID && args.length === 3));
    // FIX71: an empty country queue must not silently play a built-in world station.
    await act(async()=>radio.setActiveQueue([]));
    const emptyQueueCalls=audio.playCalls;
    await act(async()=>{radio.nextStation();radio.prevStation();});
    assert.equal(audio.playCalls,emptyQueueCalls);
    const countryQueue=[{...station,id:'cn-1',country:'CN',url:'https://audio.example/cn-1'},{...station,id:'cn-2',country:'CN',url:'https://audio.example/cn-2'}];
    audio.rejectPlay=false;
    await act(async()=>radio.setActiveQueue(countryQueue));
    await act(async()=>radio.playStation(countryQueue[0]));
    await act(async()=>radio.nextStation());assert.equal(radio.currentStation.id,'cn-2');
    await act(async()=>radio.prevStation());assert.equal(radio.currentStation.id,'cn-1');
    assert.equal(audioInstances.at(-1),audio);
    console.log(`PASS FIX71 ${lang} real RadioProvider: empty next/prev is a no-op, country next/prev stays in the exact queue and reuses the same audio.`);
    const countBeforeUnmount = events.length;
    await act(async () => root.unmount());
    audio.paused = false; audio.emit('play'); audio.playing();
    assert.equal(events.length, countBeforeUnmount, 'cleanup must remove observer');
    assert.equal(audioInstances.length, 2, 'only normal StrictMode audio lifecycle');
    dom.window.close();
    console.log(`PASS ${lang.toUpperCase()} real RadioProvider/StrictMode integration: request vs playing, pause/resume, station switch, media-session, buffering, no audio recreation/control interference, privacy, failed play, cleanup.`);
  }
} finally {
  globalThis.fetch = originalFetch;
}
console.log('All playback-started tests passed (deterministic mocked media/network boundaries; not a real-device audio test).');
