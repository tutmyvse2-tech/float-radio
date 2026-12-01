const { BUILTIN_STATIONS, searchRadioBrowserStations } = window.FloatRadioData;

let appState = null;
let activeTab = 'all';
let remoteResults = null;
let isSearching = false;

const elBubbleToggle = document.getElementById('bubble-toggle');
const elNpLetter = document.getElementById('np-letter');
const elNpImg = document.getElementById('np-img');
const elNpDot = document.getElementById('np-dot');
const elNpStatus = document.getElementById('np-status');
const elNpStation = document.getElementById('np-station');
const elNpTrack = document.getElementById('np-track');
const elNpFav = document.getElementById('np-fav');
const elBtnPrev = document.getElementById('btn-prev');
const elBtnPlay = document.getElementById('btn-play');
const elBtnNext = document.getElementById('btn-next');
const elBtnMute = document.getElementById('btn-mute');
const elVolSlider = document.getElementById('vol-slider');
const elSearchInput = document.getElementById('search-input');
const elSearchBtn = document.getElementById('search-btn');
const elStationList = document.getElementById('station-list');
const elFavCount = document.getElementById('fav-count');
const elTabs = document.querySelectorAll('.tab');

function sendMsg(msg, cb) {
  chrome.runtime.sendMessage(msg, (res) => {
    if (chrome.runtime.lastError) return;
    if (cb && res) cb(res);
  });
}

function renderState(state) {
  if (!state) return;
  appState = state;

  elBubbleToggle.checked = Boolean(state.bubbleEnabled);

  const st = state.station || BUILTIN_STATIONS[0];
  const isPlaying = state.status === 'playing';
  const isLoading = state.status === 'loading';
  const isError = state.status === 'error';

  elNpDot.classList.toggle('live', isPlaying);
  elNpStatus.textContent = isPlaying
    ? 'В эфире'
    : isLoading
    ? 'Подключение...'
    : isError
    ? 'Поток недоступен'
    : 'На паузе';

  elNpStation.textContent = st.name;
  elNpTrack.textContent = state.track
    ? `${state.track.artist} — ${state.track.title}`
    : st.genre || 'Прямой эфир';

  elNpLetter.textContent = (st.name || 'F').charAt(0).toUpperCase();
  if (st.favicon) {
    elNpImg.style.display = 'block';
    elNpImg.src = st.favicon;
  } else {
    elNpImg.style.display = 'none';
  }

  const isFav = Array.isArray(state.favorites) && state.favorites.some((f) => f.url === st.url);
  elNpFav.classList.toggle('active', isFav);
  elFavCount.textContent = String((state.favorites || []).length);

  elVolSlider.value = String(state.muted ? 0 : state.volume ?? 0.8);
  elBtnMute.style.color = state.muted || state.volume === 0 ? '#f87171' : '';

  if (isLoading) {
    elBtnPlay.innerHTML =
      '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><path d="M21 12a9 9 0 1 1-6.219-8.56"/></svg>';
  } else if (isPlaying) {
    elBtnPlay.innerHTML =
      '<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="4" width="4" height="16"/><rect x="14" y="4" width="4" height="16"/></svg>';
  } else {
    elBtnPlay.innerHTML =
      '<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" style="margin-left:2px;"><polygon points="6 4 20 12 6 20 6 4"/></svg>';
  }

  renderList();
}

function renderList() {
  if (isSearching) {
    elStationList.innerHTML = '<div class="empty-msg">Поиск станций в мировом каталоге...</div>';
    return;
  }

  const q = elSearchInput.value.trim().toLowerCase();
  let items = [];

  if (activeTab === 'favorites') {
    items = (appState?.favorites || []).filter(
      (s) => !q || s.name.toLowerCase().includes(q) || (s.genre || '').toLowerCase().includes(q)
    );
  } else if (remoteResults !== null) {
    items = remoteResults;
  } else {
    items = BUILTIN_STATIONS.filter(
      (s) => !q || s.name.toLowerCase().includes(q) || (s.genre || '').toLowerCase().includes(q)
    );
  }

  if (!items.length) {
    elStationList.innerHTML =
      activeTab === 'favorites'
        ? '<div class="empty-msg">Избранных станций пока нет</div>'
        : '<div class="empty-msg">Станции не найдены</div>';
    return;
  }

  elStationList.innerHTML = '';
  for (const st of items) {
    const isActive = appState?.station?.url === st.url;
    const row = document.createElement('div');
    row.className = `station-item${isActive ? ' active' : ''}`;

    const logo = document.createElement('div');
    logo.className = 'st-logo';
    logo.textContent = (st.name || 'R').charAt(0).toUpperCase();
    if (st.favicon) {
      const img = document.createElement('img');
      img.src = st.favicon;
      img.alt = '';
      img.referrerPolicy = 'no-referrer';
      img.addEventListener('error', () => {
        img.style.display = 'none';
      });
      logo.appendChild(img);
    }

    const info = document.createElement('div');
    info.className = 'st-info';

    const nameEl = document.createElement('div');
    nameEl.className = 'st-name';
    nameEl.textContent = st.name;

    const subEl = document.createElement('div');
    subEl.className = 'st-sub';
    const metaParts = [st.countryName || st.country, st.genre, st.bitrate ? `${st.bitrate} kbps` : ''].filter(Boolean);
    subEl.textContent = metaParts.join(' · ') || 'Интернет-радио';

    info.appendChild(nameEl);
    info.appendChild(subEl);

    row.appendChild(logo);
    row.appendChild(info);

    row.addEventListener('click', () => {
      sendMsg({ type: 'PLAY_STATION', station: st, queue: items }, (res) => renderState(res.state));
    });

    elStationList.appendChild(row);
  }
}

elNpImg.addEventListener('error', () => {
  elNpImg.style.display = 'none';
});

elBubbleToggle.addEventListener('change', () => {
  sendMsg({ type: 'SET_BUBBLE_ENABLED', enabled: elBubbleToggle.checked }, (res) =>
    renderState(res.state)
  );
});

elBtnPlay.addEventListener('click', () => {
  sendMsg({ type: 'TOGGLE_PLAY' }, (res) => renderState(res.state));
});

elBtnPrev.addEventListener('click', () => {
  sendMsg({ type: 'PREV_STATION' }, (res) => renderState(res.state));
});

elBtnNext.addEventListener('click', () => {
  sendMsg({ type: 'NEXT_STATION' }, (res) => renderState(res.state));
});

elBtnMute.addEventListener('click', () => {
  sendMsg({ type: 'TOGGLE_MUTE' }, (res) => renderState(res.state));
});

elVolSlider.addEventListener('input', () => {
  sendMsg({ type: 'SET_VOLUME', volume: parseFloat(elVolSlider.value) });
});

elNpFav.addEventListener('click', () => {
  sendMsg({ type: 'TOGGLE_FAVORITE' }, (res) => renderState(res.state));
});

elTabs.forEach((tabBtn) => {
  tabBtn.addEventListener('click', () => {
    activeTab = tabBtn.dataset.tab;
    elTabs.forEach((b) => b.classList.toggle('active', b === tabBtn));
    renderList();
  });
});

async function runSearch() {
  const q = elSearchInput.value.trim();
  if (!q) {
    remoteResults = null;
    renderList();
    return;
  }
  activeTab = 'all';
  elTabs.forEach((b) => b.classList.toggle('active', b.dataset.tab === 'all'));
  isSearching = true;
  renderList();
  remoteResults = await searchRadioBrowserStations(q, 30);
  isSearching = false;
  renderList();
}

elSearchBtn.addEventListener('click', runSearch);
elSearchInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') runSearch();
});

chrome.runtime.onMessage.addListener((msg) => {
  if (msg?.type === 'STATE_UPDATED' && msg.state) {
    renderState(msg.state);
  }
});

sendMsg({ type: 'GET_STATE' }, (res) => renderState(res.state));
