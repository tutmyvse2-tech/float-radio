(function () {
  if (window.__floatRadioBubbleInjected) return;
  window.__floatRadioBubbleInjected = true;

  let currentState = null;
  let popoverOpen = false;
  let isDragging = false;
  let hasMoved = false;
  let dragStart = { x: 0, y: 0, right: 24, bottom: 24 };

  const host = document.createElement('div');
  host.id = 'float-radio-extension-host';
  host.style.cssText =
    'position:fixed;inset:0;width:0;height:0;overflow:visible;z-index:2147483647;pointer-events:none;';

  const shadow = host.attachShadow({ mode: 'closed' });

  const style = document.createElement('style');
  style.textContent = `
    :host { all: initial; }
    * { box-sizing: border-box; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Inter, sans-serif; }

    .fr-wrap {
      position: fixed;
      right: 24px;
      bottom: 24px;
      display: flex;
      flex-direction: column;
      align-items: center;
      pointer-events: auto;
      user-select: none;
      touch-action: none;
      z-index: 2147483647;
      filter: drop-shadow(0 12px 28px rgba(0, 0, 0, 0.55));
    }

    .fr-wrap.hidden {
      display: none !important;
    }

    .fr-cluster {
      position: relative;
      display: flex;
      align-items: center;
      gap: 8px;
    }

    .fr-close {
      position: absolute;
      top: -8px;
      right: -6px;
      width: 20px;
      height: 20px;
      border-radius: 999px;
      border: 1px solid rgba(148, 163, 184, 0.28);
      background: rgba(13, 24, 41, 0.94);
      color: #94a3b8;
      font-size: 13px;
      line-height: 1;
      display: flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      opacity: 0;
      transform: scale(0.85);
      transition: opacity 0.15s ease, transform 0.15s ease, color 0.15s ease, border-color 0.15s ease;
      z-index: 5;
      padding: 0;
    }

    .fr-wrap:hover .fr-close {
      opacity: 1;
      transform: scale(1);
    }

    .fr-close:hover {
      color: #f87171;
      border-color: rgba(248, 113, 113, 0.55);
    }

    .fr-sat {
      width: 34px;
      height: 34px;
      border-radius: 999px;
      border: 1px solid rgba(148, 163, 184, 0.22);
      background: rgba(13, 24, 41, 0.9);
      color: #94a3b8;
      display: flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      backdrop-filter: blur(12px);
      -webkit-backdrop-filter: blur(12px);
      transition: transform 0.14s ease, color 0.15s ease, border-color 0.15s ease, box-shadow 0.15s ease;
      padding: 0;
    }

    .fr-sat:hover {
      color: #38e2d4;
      border-color: rgba(56, 226, 212, 0.65);
      box-shadow: 0 0 14px rgba(56, 226, 212, 0.35);
    }

    .fr-sat:active {
      transform: scale(0.9);
    }

    .fr-main {
      position: relative;
      width: 62px;
      height: 62px;
      border-radius: 999px;
      border: 2px solid #38e2d4;
      background: #0d1829;
      padding: 4px;
      cursor: grab;
      box-shadow: 0 10px 25px rgba(0, 0, 0, 0.48), 0 0 20px rgba(56, 226, 212, 0.28);
      transition: transform 0.18s ease, box-shadow 0.18s ease;
    }

    .fr-main:hover {
      transform: scale(1.05);
    }

    .fr-main.dragging {
      cursor: grabbing;
      transform: scale(1.03);
    }

    .fr-halo {
      position: absolute;
      inset: -5px;
      border-radius: 999px;
      background: rgba(56, 226, 212, 0.28);
      filter: blur(6px);
      opacity: 0;
      pointer-events: none;
      z-index: -1;
      transition: opacity 0.2s ease;
    }

    .fr-main.playing .fr-halo {
      opacity: 1;
      animation: fr-pulse 1.9s ease-in-out infinite;
    }

    @keyframes fr-pulse {
      0%, 100% { transform: scale(1); opacity: 0.55; }
      50% { transform: scale(1.08); opacity: 0.95; }
    }

    .fr-avatar {
      position: relative;
      width: 100%;
      height: 100%;
      border-radius: 999px;
      background: #132238;
      overflow: hidden;
      display: flex;
      align-items: center;
      justify-content: center;
      color: #cbd5e1;
      font-weight: 700;
      font-size: 16px;
    }

    .fr-avatar img {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      object-fit: cover;
      pointer-events: none;
    }

    .fr-eq {
      position: absolute;
      left: 0;
      right: 0;
      bottom: 6px;
      height: 13px;
      display: none;
      align-items: flex-end;
      justify-content: center;
      gap: 2.5px;
      pointer-events: none;
    }

    .fr-main.playing .fr-eq {
      display: flex;
    }

    .fr-main.playing:hover .fr-eq {
      opacity: 0;
    }

    .fr-eq-bar {
      width: 3.5px;
      height: 40%;
      border-radius: 999px;
      background: #38e2d4;
      box-shadow: 0 0 6px rgba(56, 226, 212, 0.85);
      transition: height 0.12s ease;
    }

    .fr-overlay {
      position: absolute;
      inset: 0;
      border-radius: 999px;
      background: rgba(2, 6, 23, 0.44);
      display: flex;
      align-items: center;
      justify-content: center;
      color: #ffffff;
      opacity: 1;
      transition: opacity 0.15s ease;
      pointer-events: none;
    }

    .fr-main.playing .fr-overlay {
      opacity: 0;
    }

    .fr-main.playing:hover .fr-overlay {
      opacity: 1;
    }

    .fr-spin {
      animation: fr-spin 0.9s linear infinite;
      color: #38e2d4;
    }

    @keyframes fr-spin {
      from { transform: rotate(0deg); }
      to { transform: rotate(360deg); }
    }

    .fr-badge {
      margin-top: 6px;
      padding: 4px 11px;
      max-width: 195px;
      border-radius: 999px;
      border: 1px solid rgba(148, 163, 184, 0.22);
      background: rgba(13, 24, 41, 0.94);
      color: #f1f5f9;
      font-size: 11px;
      font-weight: 600;
      display: flex;
      align-items: center;
      gap: 6px;
      cursor: pointer;
      backdrop-filter: blur(12px);
      -webkit-backdrop-filter: blur(12px);
      transition: border-color 0.15s ease;
    }

    .fr-badge:hover {
      border-color: rgba(56, 226, 212, 0.65);
    }

    .fr-dot {
      width: 6px;
      height: 6px;
      border-radius: 999px;
      background: rgba(148, 163, 184, 0.5);
      flex-shrink: 0;
    }

    .fr-dot.live {
      background: #38e2d4;
      box-shadow: 0 0 8px #38e2d4;
      animation: fr-pulse 1.5s infinite;
    }

    .fr-badge-text {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .fr-popover {
      position: absolute;
      bottom: calc(100% + 10px);
      right: 0;
      width: 248px;
      border-radius: 16px;
      border: 1px solid rgba(148, 163, 184, 0.22);
      background: rgba(9, 18, 32, 0.96);
      color: #f1f5f9;
      padding: 12px;
      box-shadow: 0 18px 40px rgba(0, 0, 0, 0.55);
      backdrop-filter: blur(16px);
      -webkit-backdrop-filter: blur(16px);
      display: none;
      flex-direction: column;
      gap: 10px;
    }

    .fr-popover.open {
      display: flex;
    }

    .fr-pop-head {
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      gap: 8px;
    }

    .fr-pop-title {
      font-size: 12px;
      font-weight: 700;
      color: #f8fafc;
      line-height: 1.3;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .fr-pop-sub {
      font-size: 11px;
      color: #38e2d4;
      margin-top: 2px;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .fr-pop-actions {
      display: flex;
      align-items: center;
      gap: 4px;
      flex-shrink: 0;
    }

    .fr-icon-btn {
      width: 26px;
      height: 26px;
      border-radius: 8px;
      border: 1px solid rgba(148, 163, 184, 0.18);
      background: rgba(19, 34, 56, 0.9);
      color: #94a3b8;
      display: flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      padding: 0;
    }

    .fr-icon-btn:hover {
      color: #f8fafc;
      border-color: rgba(56, 226, 212, 0.5);
    }

    .fr-icon-btn.fav {
      color: #fbbf24;
      border-color: rgba(251, 191, 36, 0.45);
    }

    .fr-vol-row {
      display: flex;
      align-items: center;
      gap: 8px;
    }

    .fr-vol-slider {
      flex: 1;
      height: 4px;
      border-radius: 999px;
      accent-color: #38e2d4;
      cursor: pointer;
    }

    .fr-pop-hint {
      font-size: 10px;
      color: #64748b;
      text-align: center;
    }
  `;

  const wrap = document.createElement('div');
  wrap.className = 'fr-wrap hidden';
  wrap.innerHTML = `
    <div class="fr-popover" id="fr-popover">
      <div class="fr-pop-head">
        <div style="min-width:0;flex:1;">
          <div class="fr-pop-title" id="fr-pop-station">Float Radio</div>
          <div class="fr-pop-sub" id="fr-pop-track">Прямой эфир</div>
        </div>
        <div class="fr-pop-actions">
          <button type="button" class="fr-icon-btn" id="fr-pop-fav" title="В избранное">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>
          </button>
          <button type="button" class="fr-icon-btn" id="fr-pop-hide" title="Скрыть пузырь со всех сайтов">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>
          </button>
        </div>
      </div>
      <div class="fr-vol-row">
        <button type="button" class="fr-icon-btn" id="fr-pop-mute" title="Звук">
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/></svg>
        </button>
        <input type="range" min="0" max="1" step="0.01" value="0.8" class="fr-vol-slider" id="fr-pop-vol" aria-label="Громкость" />
      </div>
      <div class="fr-pop-hint">Перетащите пузырь в любое место экрана</div>
    </div>

    <div class="fr-cluster">
      <button type="button" class="fr-close" id="fr-close" title="Скрыть пузырь (можно включить в иконке расширения)">×</button>

      <button type="button" class="fr-sat" id="fr-prev" title="Предыдущая станция" aria-label="Предыдущая станция">
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><polygon points="19 20 9 12 19 4 19 20"/><line x1="5" x2="5" y1="19" y2="5"/></svg>
      </button>

      <div class="fr-main" id="fr-main" title="Клик: Старт/Пауза · Перетащите для перемещения · ПКМ: мини-панель">
        <div class="fr-halo"></div>
        <div class="fr-avatar" id="fr-avatar">
          <span id="fr-letter">F</span>
          <img id="fr-img" alt="" referrerpolicy="no-referrer" style="display:none;" />
          <div class="fr-eq" id="fr-eq">
            <div class="fr-eq-bar"></div>
            <div class="fr-eq-bar"></div>
            <div class="fr-eq-bar"></div>
            <div class="fr-eq-bar"></div>
          </div>
          <div class="fr-overlay" id="fr-overlay"></div>
        </div>
      </div>

      <button type="button" class="fr-sat" id="fr-next" title="Следующая станция" aria-label="Следующая станция">
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><polygon points="5 4 15 12 5 20 5 4"/><line x1="19" x2="19" y1="5" y2="19"/></svg>
      </button>
    </div>

    <div class="fr-badge" id="fr-badge" title="Нажмите для мини-настроек">
      <span class="fr-dot" id="fr-dot"></span>
      <span class="fr-badge-text" id="fr-badge-text">Float Radio</span>
    </div>
  `;

  shadow.appendChild(style);
  shadow.appendChild(wrap);

  function mountHost() {
    if (!document.documentElement) return;
    if (!document.documentElement.contains(host)) {
      document.documentElement.appendChild(host);
    }
  }
  mountHost();

  const elMain = shadow.getElementById('fr-main');
  const elPrev = shadow.getElementById('fr-prev');
  const elNext = shadow.getElementById('fr-next');
  const elClose = shadow.getElementById('fr-close');
  const elImg = shadow.getElementById('fr-img');
  const elLetter = shadow.getElementById('fr-letter');
  const elOverlay = shadow.getElementById('fr-overlay');
  const elEqBars = shadow.querySelectorAll('.fr-eq-bar');
  const elBadge = shadow.getElementById('fr-badge');
  const elDot = shadow.getElementById('fr-dot');
  const elBadgeText = shadow.getElementById('fr-badge-text');
  const elPopover = shadow.getElementById('fr-popover');
  const elPopStation = shadow.getElementById('fr-pop-station');
  const elPopTrack = shadow.getElementById('fr-pop-track');
  const elPopFav = shadow.getElementById('fr-pop-fav');
  const elPopHide = shadow.getElementById('fr-pop-hide');
  const elPopMute = shadow.getElementById('fr-pop-mute');
  const elPopVol = shadow.getElementById('fr-pop-vol');

  function sendMsg(msg, cb) {
    try {
      chrome.runtime.sendMessage(msg, (res) => {
        if (chrome.runtime.lastError) return;
        if (cb && res) cb(res);
      });
    } catch {
      // extension reloaded or context invalidated
    }
  }

  function clampPosition(pos) {
    const maxR = Math.max(12, window.innerWidth - 190);
    const maxB = Math.max(12, window.innerHeight - 130);
    return {
      right: Math.max(12, Math.min(maxR, pos.right)),
      bottom: Math.max(12, Math.min(maxB, pos.bottom))
    };
  }

  function applyPosition(pos) {
    const clamped = clampPosition(pos || { right: 24, bottom: 24 });
    wrap.style.right = `${clamped.right}px`;
    wrap.style.bottom = `${clamped.bottom}px`;
  }

  function renderLevels(levels) {
    if (!Array.isArray(levels)) return;
    elEqBars.forEach((bar, i) => {
      const val = Math.max(20, Math.min(100, Number(levels[i]) || 30));
      bar.style.height = `${val}%`;
    });
  }

  function renderState(state) {
    if (!state) return;
    currentState = state;
    mountHost();

    if (!state.bubbleEnabled) {
      wrap.classList.add('hidden');
      popoverOpen = false;
      elPopover.classList.remove('open');
      return;
    }

    wrap.classList.remove('hidden');
    if (!isDragging && state.bubblePosition) {
      applyPosition(state.bubblePosition);
    }

    const st = state.station;
    const isPlaying = state.status === 'playing';
    const isLoading = state.status === 'loading';

    elMain.classList.toggle('playing', isPlaying);
    elDot.classList.toggle('live', isPlaying);

    if (st) {
      elLetter.textContent = (st.name || 'F').charAt(0).toUpperCase();
      if (st.favicon) {
        if (elImg.getAttribute('src') !== st.favicon) {
          elImg.style.display = 'block';
          elImg.src = st.favicon;
        }
      } else {
        elImg.style.display = 'none';
      }
      const trackStr = state.track ? `${state.track.artist} — ${state.track.title}` : '';
      elBadgeText.textContent = trackStr || st.name;
      elPopStation.textContent = st.name;
      elPopTrack.textContent = trackStr || st.genre || 'Прямой эфир';
    } else {
      elLetter.textContent = '♪';
      elImg.style.display = 'none';
      elBadgeText.textContent = 'Float Radio';
    }

    if (isLoading) {
      elOverlay.innerHTML =
        '<svg class="fr-spin" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><path d="M21 12a9 9 0 1 1-6.219-8.56"/></svg>';
    } else if (isPlaying) {
      elOverlay.innerHTML =
        '<svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="4" width="4" height="16"/><rect x="14" y="4" width="4" height="16"/></svg>';
    } else {
      elOverlay.innerHTML =
        '<svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" style="margin-left:2px;"><polygon points="6 4 20 12 6 20 6 4"/></svg>';
    }

    const isFav = Boolean(st && Array.isArray(state.favorites) && state.favorites.some((f) => f.url === st.url));
    elPopFav.classList.toggle('fav', isFav);

    elPopVol.value = String(state.muted ? 0 : state.volume ?? 0.8);
    elPopMute.style.color = state.muted || state.volume === 0 ? '#f87171' : '';

    if (state.audioLevels) {
      renderLevels(state.audioLevels);
    }
  }

  elImg.addEventListener('error', () => {
    elImg.style.display = 'none';
  });

  // Dragging & Click Play/Pause
  elMain.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    isDragging = true;
    hasMoved = false;
    const pos = currentState?.bubblePosition || { right: 24, bottom: 24 };
    dragStart = {
      x: e.clientX,
      y: e.clientY,
      right: pos.right,
      bottom: pos.bottom
    };
    elMain.classList.add('dragging');
    try {
      elMain.setPointerCapture(e.pointerId);
    } catch {
      // ignore
    }
  });

  elMain.addEventListener('pointermove', (e) => {
    if (!isDragging) return;
    const dx = e.clientX - dragStart.x;
    const dy = e.clientY - dragStart.y;
    if (Math.abs(dx) > 4 || Math.abs(dy) > 4) {
      hasMoved = true;
    }
    const nextPos = clampPosition({
      right: dragStart.right - dx,
      bottom: dragStart.bottom - dy
    });
    if (currentState) currentState.bubblePosition = nextPos;
    applyPosition(nextPos);
  });

  function finishDrag(e) {
    if (!isDragging) return;
    isDragging = false;
    elMain.classList.remove('dragging');
    if (hasMoved) {
      const pos = currentState?.bubblePosition || { right: 24, bottom: 24 };
      sendMsg({ type: 'SET_BUBBLE_POSITION', position: pos });
    } else if (e.button === 0 || e.pointerType === 'touch') {
      sendMsg({ type: 'TOGGLE_PLAY' }, (res) => renderState(res.state));
    }
  }

  elMain.addEventListener('pointerup', finishDrag);
  elMain.addEventListener('pointercancel', finishDrag);

  elMain.addEventListener('contextmenu', (e) => {
    e.preventDefault();
    popoverOpen = !popoverOpen;
    elPopover.classList.toggle('open', popoverOpen);
  });

  elBadge.addEventListener('click', (e) => {
    e.stopPropagation();
    popoverOpen = !popoverOpen;
    elPopover.classList.toggle('open', popoverOpen);
  });

  elPrev.addEventListener('click', (e) => {
    e.stopPropagation();
    sendMsg({ type: 'PREV_STATION' }, (res) => renderState(res.state));
  });

  elNext.addEventListener('click', (e) => {
    e.stopPropagation();
    sendMsg({ type: 'NEXT_STATION' }, (res) => renderState(res.state));
  });

  elClose.addEventListener('click', (e) => {
    e.stopPropagation();
    sendMsg({ type: 'SET_BUBBLE_ENABLED', enabled: false }, (res) => renderState(res.state));
  });

  elPopHide.addEventListener('click', (e) => {
    e.stopPropagation();
    sendMsg({ type: 'SET_BUBBLE_ENABLED', enabled: false }, (res) => renderState(res.state));
  });

  elPopFav.addEventListener('click', (e) => {
    e.stopPropagation();
    sendMsg({ type: 'TOGGLE_FAVORITE' }, (res) => renderState(res.state));
  });

  elPopMute.addEventListener('click', (e) => {
    e.stopPropagation();
    sendMsg({ type: 'TOGGLE_MUTE' }, (res) => renderState(res.state));
  });

  elPopVol.addEventListener('input', (e) => {
    e.stopPropagation();
    const vol = parseFloat(e.target.value);
    sendMsg({ type: 'SET_VOLUME', volume: vol });
  });

  window.addEventListener('resize', () => {
    if (currentState?.bubblePosition) {
      applyPosition(currentState.bubblePosition);
    }
  });

  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) {
      sendMsg({ type: 'GET_STATE' }, (res) => renderState(res.state));
    }
  });

  try {
    chrome.runtime.onMessage.addListener((msg) => {
      if (!msg || !msg.type) return;
      if (msg.type === 'STATE_UPDATED' && msg.state) {
        renderState(msg.state);
      } else if (msg.type === 'LEVELS_UPDATED' && msg.levels) {
        renderLevels(msg.levels);
      }
    });
  } catch {
    // ignore
  }

  sendMsg({ type: 'GET_STATE' }, (res) => renderState(res.state));
})();
