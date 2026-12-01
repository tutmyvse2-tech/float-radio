const audio = document.getElementById('radio-audio');

let currentStation = null;
let currentStatus = 'idle';
let retryCount = 0;
let retryTimer = null;
let icyTimer = null;
let levelsTimer = null;

function sendBg(type, payload = {}) {
  try {
    chrome.runtime.sendMessage({ type, ...payload }).catch(() => {});
  } catch {
    // ignore
  }
}

function setStatus(status) {
  currentStatus = status;
  sendBg('OFFSCREEN_STATUS', { status });
  updateMediaPlaybackState(status);
  manageTimers();
}

function updateMediaSessionMetadata(station, track) {
  if (!('mediaSession' in navigator) || !station) return;
  try {
    navigator.mediaSession.metadata = new MediaMetadata({
      title: track?.title || station.name,
      artist: track?.artist || station.genre || 'Float Radio',
      album: station.name,
      artwork: station.favicon
        ? [{ src: station.favicon, sizes: '512x512', type: 'image/png' }]
        : []
    });
  } catch {
    // ignore
  }
}

function updateMediaPlaybackState(status) {
  if (!('mediaSession' in navigator)) return;
  try {
    navigator.mediaSession.playbackState = status === 'playing' ? 'playing' : 'paused';
  } catch {
    // ignore
  }
}

async function fetchIcyTitle(streamUrl) {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 6000);
  try {
    const res = await fetch(streamUrl, {
      headers: { 'Icy-MetaData': '1' },
      signal: controller.signal,
      cache: 'no-store'
    });
    const metaInt = parseInt(res.headers.get('icy-metaint') || res.headers.get('Icy-MetaInt') || '0', 10);
    if (!metaInt || !res.body) return '';

    const reader = res.body.getReader();
    const chunks = [];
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
        for (const chunk of chunks) {
          out.set(chunk, off);
          off += chunk.length;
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

    try {
      await reader.cancel();
    } catch {
      // ignore
    }
    return title;
  } catch {
    return '';
  } finally {
    clearTimeout(timeoutId);
  }
}

async function pollIcyOnce() {
  if (!currentStation || currentStatus !== 'playing') return;
  const raw = await fetchIcyTitle(currentStation.url);
  if (!raw) return;

  const parts = raw.split(/ - | – | — /);
  const track =
    parts.length >= 2
      ? {
          raw,
          artist: parts[0].trim(),
          title: parts.slice(1).join(' - ').trim(),
          timestamp: Date.now()
        }
      : {
          raw,
          artist: currentStation.name,
          title: raw.trim(),
          timestamp: Date.now()
        };

  updateMediaSessionMetadata(currentStation, track);
  sendBg('OFFSCREEN_TRACK', { track });
}

function manageTimers() {
  if (currentStatus === 'playing') {
    if (!levelsTimer) {
      levelsTimer = setInterval(() => {
        const levels = [
          Math.floor(24 + Math.random() * 72),
          Math.floor(32 + Math.random() * 68),
          Math.floor(38 + Math.random() * 62),
          Math.floor(22 + Math.random() * 74)
        ];
        sendBg('OFFSCREEN_LEVELS', { levels });
      }, 160);
    }
    if (!icyTimer) {
      pollIcyOnce();
      icyTimer = setInterval(pollIcyOnce, 25000);
    }
  } else {
    if (levelsTimer) {
      clearInterval(levelsTimer);
      levelsTimer = null;
    }
    if (icyTimer) {
      clearInterval(icyTimer);
      icyTimer = null;
    }
  }
}

audio.addEventListener('playing', () => {
  retryCount = 0;
  setStatus('playing');
});

audio.addEventListener('pause', () => {
  if (currentStatus !== 'loading' && currentStatus !== 'error') {
    setStatus('paused');
  }
});

audio.addEventListener('waiting', () => {
  if (currentStatus === 'playing') {
    setStatus('loading');
  }
});

audio.addEventListener('error', () => {
  if (retryCount < 2 && currentStation) {
    retryCount += 1;
    clearTimeout(retryTimer);
    retryTimer = setTimeout(() => {
      if (currentStation) {
        audio.src = currentStation.url;
        audio.play().catch(() => setStatus('error'));
      }
    }, 1400);
  } else {
    setStatus('error');
  }
});

if ('mediaSession' in navigator) {
  try {
    navigator.mediaSession.setActionHandler('play', () => sendBg('TOGGLE_PLAY'));
    navigator.mediaSession.setActionHandler('pause', () => sendBg('TOGGLE_PLAY'));
    navigator.mediaSession.setActionHandler('nexttrack', () => sendBg('NEXT_STATION'));
    navigator.mediaSession.setActionHandler('previoustrack', () => sendBg('PREV_STATION'));
  } catch {
    // ignore
  }
}

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (!message || !message.type) return;

  if (message.type === 'OFFSCREEN_PLAY') {
    clearTimeout(retryTimer);
    retryCount = 0;
    currentStation = message.station;
    if (typeof message.volume === 'number') audio.volume = message.volume;
    if (typeof message.muted === 'boolean') audio.muted = message.muted;

    setStatus('loading');
    updateMediaSessionMetadata(currentStation, null);
    audio.src = currentStation.url;
    audio
      .play()
      .then(() => {
        setStatus('playing');
        sendResponse({ ok: true });
      })
      .catch(() => {
        setStatus('error');
        sendResponse({ ok: false });
      });
    return true;
  }

  if (message.type === 'OFFSCREEN_PAUSE') {
    clearTimeout(retryTimer);
    audio.pause();
    setStatus('paused');
    sendResponse({ ok: true });
    return;
  }

  if (message.type === 'OFFSCREEN_RESUME') {
    if (!currentStation && message.station) {
      currentStation = message.station;
    }
    if (currentStation && (!audio.src || audio.src !== currentStation.url)) {
      audio.src = currentStation.url;
    }
    setStatus('loading');
    audio
      .play()
      .then(() => {
        setStatus('playing');
        sendResponse({ ok: true });
      })
      .catch(() => {
        setStatus('error');
        sendResponse({ ok: false });
      });
    return true;
  }

  if (message.type === 'OFFSCREEN_VOLUME') {
    if (typeof message.volume === 'number') {
      audio.volume = Math.max(0, Math.min(1, message.volume));
    }
    if (typeof message.muted === 'boolean') {
      audio.muted = message.muted;
    }
    sendResponse({ ok: true });
  }
});
