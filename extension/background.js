importScripts('stations.js');

const { BUILTIN_STATIONS } = self.FloatRadioData;

const STORAGE_KEY = 'float_radio_ext_state_v1';

const DEFAULT_STATE = {
  station: BUILTIN_STATIONS[0],
  status: 'idle',
  volume: 0.8,
  muted: false,
  track: null,
  bubbleEnabled: true,
  bubblePosition: { right: 24, bottom: 24 },
  favorites: [],
  queue: BUILTIN_STATIONS,
  audioLevels: [16, 22, 18, 20]
};

let state = { ...DEFAULT_STATE };
let stateLoaded = false;
let offscreenCreating = null;

async function loadState() {
  if (stateLoaded) return state;
  try {
    const res = await chrome.storage.local.get(STORAGE_KEY);
    if (res && res[STORAGE_KEY]) {
      const saved = res[STORAGE_KEY];
      state = {
        ...DEFAULT_STATE,
        ...saved,
        // Always reset transient playback state on fresh service worker startup
        status: 'idle',
        track: null,
        queue: Array.isArray(saved.queue) && saved.queue.length ? saved.queue : BUILTIN_STATIONS,
        favorites: Array.isArray(saved.favorites) ? saved.favorites : [],
        bubblePosition:
          saved.bubblePosition &&
          typeof saved.bubblePosition.right === 'number' &&
          typeof saved.bubblePosition.bottom === 'number'
            ? saved.bubblePosition
            : DEFAULT_STATE.bubblePosition
      };
    }
  } catch {
    // ignore storage read error
  }
  stateLoaded = true;
  updateActionBadge();
  return state;
}

async function saveState() {
  try {
    const { audioLevels, ...persistable } = state;
    await chrome.storage.local.set({ [STORAGE_KEY]: persistable });
  } catch {
    // ignore
  }
}

function updateActionBadge() {
  try {
    if (state.status === 'playing') {
      chrome.action.setBadgeText({ text: 'ON' });
      chrome.action.setBadgeBackgroundColor({ color: '#38e2d4' });
    } else if (state.status === 'loading') {
      chrome.action.setBadgeText({ text: '...' });
      chrome.action.setBadgeBackgroundColor({ color: '#0ea5e9' });
    } else {
      chrome.action.setBadgeText({ text: '' });
    }
  } catch {
    // ignore
  }
}

async function hasOffscreenDocument() {
  if (chrome.runtime.getContexts) {
    const contexts = await chrome.runtime.getContexts({
      contextTypes: ['OFFSCREEN_DOCUMENT']
    });
    return contexts.length > 0;
  }
  const matchedClients = await clients.matchAll();
  return matchedClients.some((c) => c.url.endsWith('/offscreen.html'));
}

async function ensureOffscreenDocument() {
  if (await hasOffscreenDocument()) return;
  if (offscreenCreating) {
    await offscreenCreating;
    return;
  }
  offscreenCreating = chrome.offscreen
    .createDocument({
      url: 'offscreen.html',
      reasons: ['AUDIO_PLAYBACK'],
      justification: 'Continuous internet radio playback across browser tabs'
    })
    .finally(() => {
      offscreenCreating = null;
    });
  await offscreenCreating;
}

function broadcastState(type = 'STATE_UPDATED') {
  const payload = { type, state };
  try {
    chrome.runtime.sendMessage(payload).catch(() => {});
  } catch {
    // ignore if popup closed
  }
  chrome.tabs.query({}, (tabs) => {
    for (const tab of tabs || []) {
      if (tab.id != null) {
        chrome.tabs.sendMessage(tab.id, payload).catch(() => {});
      }
    }
  });
}

function broadcastLevels(levels) {
  state.audioLevels = levels;
  const payload = { type: 'LEVELS_UPDATED', levels };
  try {
    chrome.runtime.sendMessage(payload).catch(() => {});
  } catch {
    // ignore
  }
  chrome.tabs.query({}, (tabs) => {
    for (const tab of tabs || []) {
      if (tab.id != null) {
        chrome.tabs.sendMessage(tab.id, payload).catch(() => {});
      }
    }
  });
}

async function playStation(station) {
  await loadState();
  if (!station || !station.url) return;

  if (state.station?.url === station.url && (state.status === 'playing' || state.status === 'loading')) {
    await ensureOffscreenDocument();
    chrome.runtime.sendMessage({ type: 'OFFSCREEN_PAUSE' }).catch(() => {});
    state.status = 'paused';
    updateActionBadge();
    await saveState();
    broadcastState();
    return;
  }

  state.station = station;
  state.track = null;
  state.status = 'loading';
  updateActionBadge();
  await saveState();
  broadcastState();

  await ensureOffscreenDocument();
  chrome.runtime
    .sendMessage({
      type: 'OFFSCREEN_PLAY',
      station,
      volume: state.volume,
      muted: state.muted
    })
    .catch(() => {});
}

async function togglePlay() {
  await loadState();
  if (state.status === 'playing' || state.status === 'loading') {
    await ensureOffscreenDocument();
    chrome.runtime.sendMessage({ type: 'OFFSCREEN_PAUSE' }).catch(() => {});
    state.status = 'paused';
    updateActionBadge();
    await saveState();
    broadcastState();
  } else if (state.station) {
    state.status = 'loading';
    updateActionBadge();
    broadcastState();
    await ensureOffscreenDocument();
    chrome.runtime
      .sendMessage({
        type: 'OFFSCREEN_RESUME',
        station: state.station
      })
      .catch(() => {});
  } else if (state.queue.length > 0) {
    await playStation(state.queue[0]);
  }
}

async function stepStation(direction) {
  await loadState();
  const list = state.queue.length > 0 ? state.queue : BUILTIN_STATIONS;
  if (!list.length) return;
  const curIdx = state.station ? list.findIndex((s) => s.url === state.station.url) : -1;
  const nextIdx =
    direction > 0
      ? (curIdx + 1) % list.length
      : (curIdx - 1 + list.length) % list.length;
  await playStation(list[nextIdx]);
}

chrome.runtime.onInstalled.addListener(() => {
  loadState();
});

chrome.runtime.onStartup.addListener(() => {
  loadState();
});

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (!message || !message.type) return;

  (async () => {
    await loadState();

    switch (message.type) {
      case 'GET_STATE': {
        sendResponse({ state });
        return;
      }

      case 'PLAY_STATION': {
        if (Array.isArray(message.queue) && message.queue.length > 0) {
          state.queue = message.queue;
        }
        await playStation(message.station);
        sendResponse({ state });
        return;
      }

      case 'TOGGLE_PLAY': {
        await togglePlay();
        sendResponse({ state });
        return;
      }

      case 'NEXT_STATION': {
        await stepStation(1);
        sendResponse({ state });
        return;
      }

      case 'PREV_STATION': {
        await stepStation(-1);
        sendResponse({ state });
        return;
      }

      case 'SET_VOLUME': {
        const vol = Math.max(0, Math.min(1, Number(message.volume) || 0));
        state.volume = vol;
        if (vol > 0 && state.muted) state.muted = false;
        await saveState();
        if (await hasOffscreenDocument()) {
          chrome.runtime
            .sendMessage({ type: 'OFFSCREEN_VOLUME', volume: state.volume, muted: state.muted })
            .catch(() => {});
        }
        broadcastState();
        sendResponse({ state });
        return;
      }

      case 'TOGGLE_MUTE': {
        state.muted = !state.muted;
        await saveState();
        if (await hasOffscreenDocument()) {
          chrome.runtime
            .sendMessage({ type: 'OFFSCREEN_VOLUME', volume: state.volume, muted: state.muted })
            .catch(() => {});
        }
        broadcastState();
        sendResponse({ state });
        return;
      }

      case 'TOGGLE_FAVORITE': {
        const target = message.station || state.station;
        if (target && target.url) {
          const exists = state.favorites.some((f) => f.url === target.url);
          state.favorites = exists
            ? state.favorites.filter((f) => f.url !== target.url)
            : [target, ...state.favorites];
          await saveState();
          broadcastState();
        }
        sendResponse({ state });
        return;
      }

      case 'SET_BUBBLE_ENABLED': {
        state.bubbleEnabled = Boolean(message.enabled);
        await saveState();
        broadcastState();
        sendResponse({ state });
        return;
      }

      case 'SET_BUBBLE_POSITION': {
        if (
          message.position &&
          typeof message.position.right === 'number' &&
          typeof message.position.bottom === 'number'
        ) {
          state.bubblePosition = {
            right: Math.round(message.position.right),
            bottom: Math.round(message.position.bottom)
          };
          await saveState();
          broadcastState();
        }
        sendResponse({ state });
        return;
      }

      case 'OFFSCREEN_STATUS': {
        state.status = message.status || 'idle';
        if (state.status !== 'playing') {
          state.audioLevels = [14, 18, 16, 14];
        }
        updateActionBadge();
        await saveState();
        broadcastState();
        sendResponse({ ok: true });
        return;
      }

      case 'OFFSCREEN_TRACK': {
        state.track = message.track || null;
        broadcastState();
        sendResponse({ ok: true });
        return;
      }

      case 'OFFSCREEN_LEVELS': {
        if (Array.isArray(message.levels)) {
          broadcastLevels(message.levels);
        }
        sendResponse({ ok: true });
        return;
      }

      default:
        sendResponse({ ok: false });
    }
  })();

  return true;
});
