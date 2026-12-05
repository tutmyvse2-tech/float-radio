/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { createContext, useContext, useEffect, useRef, useState, useCallback } from 'react';
import { Station, PlaybackStatus, TrackMetadata, ThemeMode, EqualizerStyle, PlayerMoodId } from '../types';
import { BUILTIN_STATIONS } from '../data/builtinStations';
import { parseM3U } from '../services/m3uParser';
import { fetchIcyTitleDirect, isHttpsUrl } from '../services/radioApi';
import { onAuthStateChanged, User } from 'firebase/auth';
import { auth, signInWithGooglePopup, signOutFirebase } from '../firebase';
import { subscribeUserLikedTrackKeys } from '../services/trackLikesDb';
import { subscribeUserLikedStationKeys } from '../services/stationLikesDb';
import { trackGoal } from '../services/analytics';
import { translate } from '../i18n/core';

interface RadioContextType {
  currentStation: Station | null;
  status: PlaybackStatus;
  volume: number;
  muted: boolean;
  track: TrackMetadata | null;
  sleepMinutesLeft: number;
  favorites: Station[];
  history: Station[];
  m3uStations: Station[];
  customStations: Station[];
  activeQueue: Station[];
  isCollapsedToBubble: boolean;
  isDetached: boolean;
  isPipBubble: boolean;
  pipWindow: Window | null;
  theme: ThemeMode;
  toastMessage: string | null;
  audioLevels: number[];
  eqStyle: EqualizerStyle;
  playerMood: PlayerMoodId;
  authUser: User | null;
  authReady: boolean;
  likedTrackKeys: Set<string>;
  likedStationKeys: Set<string>;
  
  // Actions
  playStation: (station: Station) => void;
  togglePlay: () => void;
  nextStation: () => void;
  prevStation: () => void;
  setVolume: (val: number) => void;
  toggleMute: () => void;
  toggleFavorite: (station: Station) => void;
  isFavorite: (station: Station) => boolean;
  clearHistory: (range: 'day' | 'week' | 'month' | 'all') => void;
  setSleepTimer: (minutes: number) => void;
  importM3UText: (content: string, name?: string) => number;
  clearM3U: () => void;
  addCustomStation: (data: Omit<Station, 'id'>) => void;
  removeCustomStation: (id: string) => void;
  setActiveQueue: (queue: Station[]) => void;
  setIsCollapsedToBubble: (val: boolean) => void;
  setIsPipBubble: (val: boolean) => void;
  togglePipBubble: (toBubble?: boolean) => void;
  openPictureInPicture: (opts?: { bubble?: boolean }) => Promise<boolean>;
  restorePictureInPicture: () => void;
  setTheme: (t: ThemeMode) => void;
  setEqStyle: (style: EqualizerStyle) => void;
  setPlayerMood: (mood: PlayerMoodId) => void;
  signInWithGoogle: () => Promise<User | null>;
  signOutUser: () => Promise<void>;
  showToast: (msg: string) => void;
  retryPlayback: () => void;
}

const RadioContext = createContext<RadioContextType | null>(null);

const STORAGE_KEYS = {
  favorites: 'float_radio_fav_v4',
  m3u: 'float_radio_m3u_v4',
  custom: 'float_radio_custom_v4',
  history: 'float_radio_history_v4',
  volume: 'float_radio_volume_v4',
  theme: 'float_radio_theme_v4',
  eqStyle: 'float_radio_eq_style_v4',
  playerMood: 'float_radio_player_mood_v4'
};

function safeStorageGet<T>(key: string, fallback: T): T {
  try {
    const val = localStorage.getItem(key);
    return val ? JSON.parse(val) : fallback;
  } catch {
    return fallback;
  }
}

function safeStorageSet<T>(key: string, val: T) {
  try {
    localStorage.setItem(key, JSON.stringify(val));
  } catch {
    // storage quota or disabled
  }
}

export const RadioProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [currentStation, setCurrentStation] = useState<Station | null>(() => {
    const favs = safeStorageGet<Station[]>(STORAGE_KEYS.favorites, []).filter(s => isHttpsUrl(s?.url));
    return favs[0] || BUILTIN_STATIONS[0];
  });
  const [status, setStatus] = useState<PlaybackStatus>('idle');
  const [volume, setVolumeState] = useState<number>(() => {
    const v = safeStorageGet<number>(STORAGE_KEYS.volume, 0.8);
    return typeof v === 'number' && !isNaN(v) ? Math.max(0, Math.min(1, v)) : 0.8;
  });
  const [muted, setMuted] = useState(false);
  const [track, setTrack] = useState<TrackMetadata | null>(null);
  const [sleepTargetTime, setSleepTargetTime] = useState<number | null>(null);
  const [sleepMinutesLeft, setSleepMinutesLeft] = useState<number>(0);

  const [favorites, setFavorites] = useState<Station[]>(() =>
    safeStorageGet<Station[]>(STORAGE_KEYS.favorites, []).filter(s => isHttpsUrl(s?.url))
  );
  const [history, setHistory] = useState<Station[]>(() =>
    safeStorageGet<Station[]>(STORAGE_KEYS.history, []).filter(s => isHttpsUrl(s?.url))
  );
  const [m3uStations, setM3uStations] = useState<Station[]>(() =>
    safeStorageGet<Station[]>(STORAGE_KEYS.m3u, []).filter(s => isHttpsUrl(s?.url))
  );
  const [customStations, setCustomStations] = useState<Station[]>(() =>
    safeStorageGet<Station[]>(STORAGE_KEYS.custom, []).filter(s => isHttpsUrl(s?.url))
  );
  const [activeQueue, setActiveQueue] = useState<Station[]>(() =>
    BUILTIN_STATIONS.filter(s => isHttpsUrl(s.url))
  );

  const [isCollapsedToBubble, setIsCollapsedToBubble] = useState(false);
  const [isDetached, setIsDetached] = useState(false);
  const [isPipBubble, setIsPipBubble] = useState(false);
  const [pipWindow, setPipWindow] = useState<Window | null>(null);
  const [theme, setThemeState] = useState<ThemeMode>(() => safeStorageGet(STORAGE_KEYS.theme, 'dark'));
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [audioLevels, setAudioLevels] = useState<number[]>([15, 25, 40, 20]);
  const [eqStyle, setEqStyleState] = useState<EqualizerStyle>(() => {
    const saved = safeStorageGet<EqualizerStyle>(STORAGE_KEYS.eqStyle, 'led');
    const valid: EqualizerStyle[] = [
      'led',
      'waves',
      'aurora',
      'vu',
      'matrix',
      'oscilloscope',
      'analog',
      'constellation'
    ];
    return valid.includes(saved) ? saved : 'led';
  });
  const [playerMood, setPlayerMoodState] = useState<PlayerMoodId>(() => {
    const saved = safeStorageGet<PlayerMoodId>(STORAGE_KEYS.playerMood, 'ocean');
    const valid: PlayerMoodId[] = ['ocean', 'night_chill', 'aurora', 'pulse', 'sunset', 'cover'];
    return valid.includes(saved) ? saved : 'ocean';
  });
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [likedTrackKeys, setLikedTrackKeys] = useState<Set<string>>(() => new Set());
  const [likedStationKeys, setLikedStationKeys] = useState<Set<string>>(() => new Set());

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const pipWindowRef = useRef<Window | null>(null);
  const retryCountRef = useRef(0);
  const animationFrameRef = useRef<number | null>(null);
  const favoritesRef = useRef<Station[]>(favorites);
  favoritesRef.current = favorites;

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage(prev => (prev === msg ? null : prev));
    }, 3000);
  }, []);

  // Theme apply
  const setTheme = useCallback((t: ThemeMode) => {
    setThemeState(t);
    safeStorageSet(STORAGE_KEYS.theme, t);
    
    const isDark = t === 'dark' || (t === 'auto' && window.matchMedia('(prefers-color-scheme: dark)').matches);
    document.documentElement.setAttribute('data-theme', isDark ? 'dark' : 'light');
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', isDark ? '#050B18' : '#F1F6FC');
    }
    if (pipWindowRef.current && !pipWindowRef.current.closed && pipWindowRef.current.document) {
      pipWindowRef.current.document.documentElement.setAttribute('data-theme', isDark ? 'dark' : 'light');
    }
  }, []);

  const setEqStyle = useCallback((style: EqualizerStyle) => {
    setEqStyleState(style);
    safeStorageSet(STORAGE_KEYS.eqStyle, style);
  }, []);

  const setPlayerMood = useCallback((mood: PlayerMoodId) => {
    setPlayerMoodState(mood);
    safeStorageSet(STORAGE_KEYS.playerMood, mood);
  }, []);

  // Firebase Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, user => {
      setAuthUser(user);
      setAuthReady(true);
    });
    return () => unsub();
  }, []);

  // Subscribe to current user's liked tracks and liked stations separately when auth is ready
  useEffect(() => {
    if (!authReady || !authUser) {
      setLikedTrackKeys(new Set());
      setLikedStationKeys(new Set());
      return;
    }
    const unsubTracks = subscribeUserLikedTrackKeys(
      authUser.uid,
      keys => setLikedTrackKeys(keys),
      () => {}
    );
    const unsubStations = subscribeUserLikedStationKeys(
      authUser.uid,
      keys => setLikedStationKeys(keys),
      () => {}
    );
    return () => {
      unsubTracks();
      unsubStations();
    };
  }, [authReady, authUser]);

  const signInWithGoogle = useCallback(async () => {
    try {
      const user = await signInWithGooglePopup();
      if (user) {
        showToast(`Вход выполнен: ${user.displayName || user.email || 'Аккаунт Google'}`);
      }
      return user;
    } catch (err) {
      const code = (err as { code?: string })?.code;
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        showToast('Вход отменён');
      } else {
        showToast('Не удалось войти через Google');
      }
      return null;
    }
  }, [showToast]);

  const signOutUser = useCallback(async () => {
    try {
      await signOutFirebase();
      showToast('Вы вышли из аккаунта');
    } catch {
      showToast('Ошибка при выходе из аккаунта');
    }
  }, [showToast]);

  useEffect(() => {
    setTheme(theme);
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const listener = () => {
      if (theme === 'auto') setTheme('auto');
    };
    media.addEventListener('change', listener);
    return () => media.removeEventListener('change', listener);
  }, [theme, setTheme]);

  // Audio initialization
  useEffect(() => {
    const audio = new Audio();
    audio.preload = 'none';
    audio.volume = volume;
    audio.muted = muted;
    audioRef.current = audio;

    const onPlay = () => setStatus('playing');
    const onPause = () => setStatus(prev => (prev === 'loading' ? prev : 'paused'));
    const onWaiting = () => setStatus('loading');
    const onError = () => {
      setStatus('error');
      if (retryCountRef.current < 2 && currentStation) {
        retryCountRef.current += 1;
        setTimeout(() => {
          if (audioRef.current && currentStation) {
            audioRef.current.src = currentStation.url;
            audioRef.current.play().catch(() => setStatus('error'));
          }
        }, 1500);
      } else {
        showToast(`Поток недоступен: ${currentStation?.name || 'Станция'}`);
      }
    };

    audio.addEventListener('playing', onPlay);
    audio.addEventListener('pause', onPause);
    audio.addEventListener('waiting', onWaiting);
    audio.addEventListener('error', onError);

    return () => {
      audio.removeEventListener('playing', onPlay);
      audio.removeEventListener('pause', onPause);
      audio.removeEventListener('waiting', onWaiting);
      audio.removeEventListener('error', onError);
      audio.pause();
      audio.src = '';
    };
  }, []);

  // Visualizer loop simulation when playing
  useEffect(() => {
    if (status !== 'playing') {
      setAudioLevels([10, 15, 12, 18]);
      if (animationFrameRef.current) cancelAnimationFrame(animationFrameRef.current);
      return;
    }

    let lastTime = 0;
    const updateLevels = (time: number) => {
      if (time - lastTime > 120) {
        lastTime = time;
        setAudioLevels([
          Math.floor(20 + Math.random() * 75),
          Math.floor(30 + Math.random() * 70),
          Math.floor(40 + Math.random() * 60),
          Math.floor(25 + Math.random() * 65),
          Math.floor(15 + Math.random() * 80)
        ]);
      }
      animationFrameRef.current = requestAnimationFrame(updateLevels);
    };

    animationFrameRef.current = requestAnimationFrame(updateLevels);
    return () => {
      if (animationFrameRef.current) cancelAnimationFrame(animationFrameRef.current);
    };
  }, [status]);

  // ICY track polling
  useEffect(() => {
    if (!currentStation || status !== 'playing') {
      return;
    }

    let isMounted = true;
    const checkTrack = async () => {
      try {
        const titleStr = await fetchIcyTitleDirect(currentStation.url);
        if (titleStr && isMounted) {
          const parts = titleStr.split(/ - | – | — /);
          if (parts.length >= 2) {
            setTrack({
              raw: titleStr,
              artist: parts[0].trim(),
              title: parts.slice(1).join(' - ').trim(),
              timestamp: Date.now()
            });
          } else {
            setTrack({
              raw: titleStr,
              artist: currentStation.name,
              title: titleStr.trim(),
              timestamp: Date.now()
            });
          }
        }
      } catch {
        // silent fail for CORS-blocked icy headers
      }
    };

    checkTrack();
    const interval = setInterval(checkTrack, 25000);
    return () => {
      isMounted = false;
      clearInterval(interval);
    };
  }, [currentStation, status]);

  // MediaSession API setup
  useEffect(() => {
    if (!('mediaSession' in navigator) || !currentStation) return;

    try {
      const displayTitle = track?.title || currentStation.name;
      const displayArtist = track?.artist || currentStation.genre || 'Float Radio';

      navigator.mediaSession.metadata = new MediaMetadata({
        title: displayTitle,
        artist: displayArtist,
        album: currentStation.name,
        artwork: currentStation.favicon
          ? [{ src: currentStation.favicon, sizes: '512x512', type: 'image/png' }]
          : []
      });

      navigator.mediaSession.playbackState = status === 'playing' ? 'playing' : 'paused';
    } catch {
      // media session error guard
    }
  }, [currentStation, track, status]);

  // Set action handlers once
  useEffect(() => {
    if (!('mediaSession' in navigator)) return;

    try {
      navigator.mediaSession.setActionHandler('play', () => {
        if (audioRef.current) audioRef.current.play().catch(() => {});
      });
      navigator.mediaSession.setActionHandler('pause', () => {
        if (audioRef.current) audioRef.current.pause();
      });
      navigator.mediaSession.setActionHandler('stop', () => {
        if (audioRef.current) audioRef.current.pause();
      });
      navigator.mediaSession.setActionHandler('nexttrack', () => {
        nextStation();
      });
      navigator.mediaSession.setActionHandler('previoustrack', () => {
        prevStation();
      });
    } catch {
      // guard
    }
  }, [activeQueue, currentStation]);

  // Sleep timer interval
  useEffect(() => {
    if (!sleepTargetTime) {
      setSleepMinutesLeft(0);
      return;
    }

    const checkSleep = () => {
      const now = Date.now();
      const remaining = Math.max(0, sleepTargetTime - now);
      const minutes = Math.ceil(remaining / 60000);
      setSleepMinutesLeft(minutes);

      if (remaining <= 0) {
        if (audioRef.current) {
          audioRef.current.pause();
        }
        setStatus('paused');
        setSleepTargetTime(null);
        showToast('Таймер сна: воспроизведение остановлено');
      }
    };

    checkSleep();
    const timer = setInterval(checkSleep, 10000);
    return () => clearInterval(timer);
  }, [sleepTargetTime, showToast]);

  // Player controls
  const playStation = useCallback((st: Station) => {
    if (!audioRef.current) return;

    // Toggle play/pause if clicking the same station that is already active
    if (currentStation?.url === st.url) {
      if (status === 'playing' || status === 'loading') {
        audioRef.current.pause();
        setStatus('paused');
        return;
      }
      if (status === 'paused') {
        trackGoal('play', { station_id: st.id, station_name: st.name });
        setStatus('loading');
        audioRef.current
          .play()
          .then(() => setStatus('playing'))
          .catch(() => {
            setStatus('error');
            showToast(`Не удалось возобновить ${st.name}`);
          });
        return;
      }
    }

    retryCountRef.current = 0;
    trackGoal('play', { station_id: st.id, station_name: st.name });
    setCurrentStation(st);
    setTrack(null);
    setStatus('loading');

    audioRef.current.src = st.url;
    audioRef.current.volume = volume;
    audioRef.current.muted = muted;

    audioRef.current
      .play()
      .then(() => {
        setStatus('playing');
        // Add to history (max 50)
        setHistory(prev => {
          const filtered = prev.filter(item => item.url !== st.url);
          const stWithTime: Station = { ...st, playedAt: Date.now() };
          const updated = [stWithTime, ...filtered].slice(0, 50);
          safeStorageSet(STORAGE_KEYS.history, updated);
          return updated;
        });
      })
      .catch(() => {
        setStatus('error');
        showToast(`Не удалось подключиться к ${st.name}`);
      });
  }, [currentStation?.url, status, volume, muted, showToast]);

  const retryPlayback = useCallback(() => {
    if (currentStation) {
      playStation(currentStation);
    }
  }, [currentStation, playStation]);

  const togglePlay = useCallback(() => {
    if (!audioRef.current) return;

    if (status === 'playing') {
      audioRef.current.pause();
      setStatus('paused');
    } else if (currentStation) {
      if (!audioRef.current.src || audioRef.current.src !== currentStation.url) {
        playStation(currentStation);
      } else {
        trackGoal('play', { station_id: currentStation.id, station_name: currentStation.name });
        setStatus('loading');
        audioRef.current
          .play()
          .then(() => setStatus('playing'))
          .catch(() => {
            setStatus('error');
            showToast('Не удалось возобновить поток');
          });
      }
    } else if (activeQueue.length > 0) {
      playStation(activeQueue[0]);
    }
  }, [status, currentStation, activeQueue, playStation, showToast]);

  const nextStation = useCallback(() => {
    const list = activeQueue.length > 0 ? activeQueue : BUILTIN_STATIONS;
    if (!list.length) return;
    const curIdx = currentStation ? list.findIndex(s => s.url === currentStation.url) : -1;
    const nextIdx = (curIdx + 1) % list.length;
    playStation(list[nextIdx]);
  }, [activeQueue, currentStation, playStation]);

  const prevStation = useCallback(() => {
    const list = activeQueue.length > 0 ? activeQueue : BUILTIN_STATIONS;
    if (!list.length) return;
    const curIdx = currentStation ? list.findIndex(s => s.url === currentStation.url) : 0;
    const prevIdx = (curIdx - 1 + list.length) % list.length;
    playStation(list[prevIdx]);
  }, [activeQueue, currentStation, playStation]);

  const setVolume = useCallback((val: number) => {
    const clamped = Math.max(0, Math.min(1, val));
    setVolumeState(clamped);
    if (clamped > 0 && muted) setMuted(false);
    if (audioRef.current) {
      audioRef.current.volume = clamped;
      if (clamped > 0) audioRef.current.muted = false;
    }
    safeStorageSet(STORAGE_KEYS.volume, clamped);
  }, [muted]);

  const toggleMute = useCallback(() => {
    setMuted(prev => {
      const next = !prev;
      if (audioRef.current) audioRef.current.muted = next;
      return next;
    });
  }, []);

  const isFavorite = useCallback((station: Station) => {
    return favorites.some(s => s.url === station.url);
  }, [favorites]);

  const toggleFavorite = useCallback((station: Station) => {
    const existsInFavs = favoritesRef.current.some(s => s.url === station.url);
    if (!existsInFavs) {
      trackGoal('favorite', { station_id: station.id, station_name: station.name });
    }
    setFavorites(prev => {
      const exists = prev.some(s => s.url === station.url);
      let updated: Station[];
      if (exists) {
        updated = prev.filter(s => s.url !== station.url);
        showToast('Удалено из избранного');
      } else {
        updated = [station, ...prev];
        showToast('Добавлено в избранное');
      }
      safeStorageSet(STORAGE_KEYS.favorites, updated);
      return updated;
    });
  }, [showToast]);

  const setSleepTimer = useCallback((minutes: number) => {
    if (minutes <= 0) {
      setSleepTargetTime(null);
      setSleepMinutesLeft(0);
      showToast('Таймер сна выключен');
    } else {
      const target = Date.now() + minutes * 60000;
      setSleepTargetTime(target);
      setSleepMinutesLeft(minutes);
      showToast(`Плеер выключится через ${minutes} мин`);
    }
  }, [showToast]);

  const importM3UText = useCallback((content: string, name?: string) => {
    const parsed = parseM3U(content).filter(s => isHttpsUrl(s.url));
    if (!parsed.length) {
      showToast('В файле не найдено HTTPS-станций');
      return 0;
    }

    setM3uStations(prev => {
      const existingUrls = new Set(prev.map(s => s.url));
      const newlyAdded = parsed.filter(s => !existingUrls.has(s.url));
      const merged = [...newlyAdded, ...prev].slice(0, 3000);
      safeStorageSet(STORAGE_KEYS.m3u, merged);
      showToast(`Импортировано станций: ${newlyAdded.length} (${name || 'M3U'})`);
      return merged;
    });

    return parsed.length;
  }, [showToast]);

  const clearM3U = useCallback(() => {
    setM3uStations([]);
    safeStorageSet(STORAGE_KEYS.m3u, []);
    showToast('Список M3U очищен');
  }, [showToast]);

  const addCustomStation = useCallback((data: Omit<Station, 'id'>) => {
    const newStation: Station = {
      ...data,
      id: `custom-${Date.now()}`,
      isCustom: true
    };
    setCustomStations(prev => {
      const updated = [newStation, ...prev];
      safeStorageSet(STORAGE_KEYS.custom, updated);
      return updated;
    });
    playStation(newStation);
    showToast(`Станция "${newStation.name}" добавлена`);
  }, [playStation, showToast]);

  const removeCustomStation = useCallback((id: string) => {
    setCustomStations(prev => {
      const updated = prev.filter(s => s.id !== id);
      safeStorageSet(STORAGE_KEYS.custom, updated);
      return updated;
    });
    showToast('Станция удалена');
  }, [showToast]);

  const clearHistory = useCallback((range: 'day' | 'week' | 'month' | 'all') => {
    setHistory(prev => {
      let updated: Station[] = [];
      const now = Date.now();
      if (range === 'day') {
        const cutoff = now - 24 * 60 * 60 * 1000;
        updated = prev.filter(s => (s.playedAt || 0) < cutoff);
        showToast('История за день очищена');
      } else if (range === 'week') {
        const cutoff = now - 7 * 24 * 60 * 60 * 1000;
        updated = prev.filter(s => (s.playedAt || 0) < cutoff);
        showToast('История за неделю очищена');
      } else if (range === 'month') {
        const cutoff = now - 30 * 24 * 60 * 60 * 1000;
        updated = prev.filter(s => (s.playedAt || 0) < cutoff);
        showToast('История за месяц очищена');
      } else {
        updated = [];
        showToast('Вся история очищена');
      }
      safeStorageSet(STORAGE_KEYS.history, updated);
      return updated;
    });
  }, [showToast]);

  // Picture in Picture (Document PiP or window fallback)
  const openPictureInPicture = useCallback(async (opts?: { bubble?: boolean }): Promise<boolean> => {
    const isDark = theme === 'dark' || (theme === 'auto' && window.matchMedia('(prefers-color-scheme: dark)').matches);
    const bubbleMode = !!opts?.bubble;

    // 1. Native Document Picture-in-Picture (Always on top of all windows)
    if (window.documentPictureInPicture?.requestWindow) {
      try {
        const pipWin = await window.documentPictureInPicture.requestWindow({
          width: bubbleMode ? 300 : 440,
          height: bubbleMode ? 260 : 860
        });

        // Окно PiP по высоте почти на весь экран: в полном плеере блок
        // «Сейчас в эфире» (NOW PLAYING) и подбор станций должны быть видны
        // целиком, без прокрутки внутри окна.
        if (!bubbleMode) {
          try {
            const availW = window.screen?.availWidth || 1440;
            const availH = window.screen?.availHeight || 900;
            const targetW = Math.min(520, Math.max(400, Math.round(availW * 0.32)));
            const targetH = Math.max(540, availH - 80);
            pipWin.resizeTo?.(targetW, targetH);

            const screenLeft = typeof window.screenX === 'number' ? window.screenX : 0;
            const screenTop = typeof window.screenY === 'number' ? window.screenY : 0;
            const browserW = window.outerWidth || availW;
            const left = Math.max(0, Math.round(screenLeft + browserW - targetW - 24));
            const top = Math.max(0, Math.round(screenTop + 48));
            pipWin.moveTo?.(left, top);
          } catch {
            // resizeTo/moveTo могут быть запрещены — размер из requestWindow уже ок
          }
        }

        // Copy styles
        document.querySelectorAll('style, link[rel="stylesheet"]').forEach(el => {
          pipWin.document.head.appendChild(el.cloneNode(true));
        });

        pipWin.document.title = 'Float Radio';
        pipWin.document.documentElement.setAttribute('data-theme', isDark ? 'dark' : 'light');
        pipWin.document.body.style.margin = '0';
        pipWin.document.body.style.padding = '0';
        pipWin.document.body.style.background = 'var(--bg)';
        pipWin.document.body.style.color = 'var(--text)';
        pipWin.document.body.style.height = '100vh';
        pipWin.document.body.style.overflow = 'hidden';

        pipWindowRef.current = pipWin;
        setPipWindow(pipWin);
        setIsDetached(true);
        setIsPipBubble(bubbleMode);

        const handleClose = () => {
          setIsDetached(false);
          setIsPipBubble(false);
          setPipWindow(null);
          pipWindowRef.current = null;
        };

        pipWin.addEventListener('pagehide', handleClose);
        pipWin.addEventListener('unload', handleClose);

        return true;
      } catch (err) {
        console.warn('PiP request error:', err);
      }
    }

    // If user requested bubble mode and native PiP isn't available, fall back to in-page bubble
    if (bubbleMode) {
      setIsCollapsedToBubble(true);
      showToast('Плеер свёрнут в плавающий пузырь');
      return false;
    }

    // 2. Fallback: window.open popup
    try {
      const popupH = Math.max(540, (window.screen?.availHeight || 900) - 120);
      const popup = window.open(
        '',
        'FloatRadioPiP',
        `popup,width=440,height=${popupH},left=40,top=40,menubar=no,toolbar=no`
      );
      if (popup && popup.document) {
        document.querySelectorAll('style, link[rel="stylesheet"]').forEach(el => {
          popup.document.head.appendChild(el.cloneNode(true));
        });
        popup.document.title = 'Float Radio';
        popup.document.documentElement.setAttribute('data-theme', isDark ? 'dark' : 'light');
        popup.document.body.style.margin = '0';
        popup.document.body.style.padding = '0';
        popup.document.body.style.background = 'var(--bg)';
        popup.document.body.style.color = 'var(--text)';
        popup.document.body.style.height = '100vh';
        popup.document.body.style.overflow = 'hidden';

        pipWindowRef.current = popup;
        setPipWindow(popup);
        setIsDetached(true);
        setIsPipBubble(false);

        const handleClose = () => {
          setIsDetached(false);
          setIsPipBubble(false);
          setPipWindow(null);
          pipWindowRef.current = null;
        };

        popup.addEventListener('beforeunload', handleClose);
        popup.addEventListener('pagehide', handleClose);

        return true;
      }
    } catch {
      // blocked popup
    }

    // 3. Fallback: collapse to in-page floating bubble
    setIsCollapsedToBubble(true);
    showToast('Плеер свёрнут в плавающий пузырь');
    return false;
  }, [theme, showToast]);

  const togglePipBubble = useCallback((toBubble?: boolean) => {
    setIsPipBubble(prev => {
      const next = typeof toBubble === 'boolean' ? toBubble : !prev;
      if (pipWindowRef.current && !pipWindowRef.current.closed) {
        try {
          if (next) {
            pipWindowRef.current.resizeTo(300, 260);
          } else {
            const availH = window.screen?.availHeight || 900;
            pipWindowRef.current.resizeTo(440, Math.max(540, availH - 80));
          }
        } catch {
          // ignore resize restriction if any
        }
      }
      return next;
    });
  }, []);

  const restorePictureInPicture = useCallback(() => {
    if (pipWindowRef.current) {
      try {
        pipWindowRef.current.close();
      } catch {
        // ignore
      }
    }
    setPipWindow(null);
    setIsDetached(false);
    setIsPipBubble(false);
    pipWindowRef.current = null;
  }, []);

  return (
    <RadioContext.Provider
      value={{
        currentStation,
        status,
        volume,
        muted,
        track,
        sleepMinutesLeft,
        favorites,
        history,
        m3uStations,
        customStations,
        activeQueue,
        isCollapsedToBubble,
        isDetached,
        isPipBubble,
        pipWindow,
        theme,
        toastMessage,
        audioLevels,
        eqStyle,
        playerMood,
        authUser,
        authReady,
        likedTrackKeys,
        likedStationKeys,
        playStation,
        togglePlay,
        nextStation,
        prevStation,
        setVolume,
        toggleMute,
        toggleFavorite,
        isFavorite,
        clearHistory,
        setSleepTimer,
        importM3UText,
        clearM3U,
        addCustomStation,
        removeCustomStation,
        setActiveQueue,
        setIsCollapsedToBubble,
        setIsPipBubble,
        togglePipBubble,
        openPictureInPicture,
        restorePictureInPicture,
        setTheme,
        setEqStyle,
        setPlayerMood,
        signInWithGoogle,
        signOutUser,
        showToast,
        retryPlayback
      }}
    >
      {children}
    </RadioContext.Provider>
  );
};

export function useRadio() {
  const context = useContext(RadioContext);
  if (!context) {
    throw new Error('useRadio must be used within a RadioProvider');
  }
  return context;
}
