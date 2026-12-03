import { useI18n } from '../i18n';
/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
  Volume1,
  Star,
  Clock,
  Copy,
  ExternalLink,
  Minimize2,
  Maximize2,
  RotateCw,
  Search,
  CornerUpLeft,
  Radio,
  Link2,
  Check,
  Sparkles,
  ListMusic,
  Loader2,
  RefreshCw,
  Heart,
  ThumbsUp,
  LogOut,
  Image as ImageIcon,
  ChevronLeft,
  ChevronRight
} from 'lucide-react';
import { useRadio } from '../context/RadioContext';
import { BubbleVolume } from './BubbleVolume';
import { searchStations, verifyStationsProgressive } from '../services/radioApi';
import { Station } from '../types';
import { getCountryFlag, getEnglishTagFromRussian, BUILTIN_STATIONS } from '../data/builtinStations';
import { stationGenre, localizeCountryName } from '../utils/localize';
import { PLAYER_MOODS } from '../data/playerMoods';
import { GenreIcon } from './GenreIcon';
import { AudioEqualizer, EQUALIZER_STYLES, EqualizerStyleIcon } from './AudioEqualizer';
import {
  buildTrackKey,
  hasDetectedSongMetadata,
  subscribeTrackAggregate,
  toggleTrackLikeInDb,
  TrackAggregateRecord
} from '../services/trackLikesDb';
import {
  buildStationKey,
  subscribeStationAggregate,
  toggleStationLikeInDb,
  StationAggregateRecord
} from '../services/stationLikesDb';
import {
  AiTrackInfoResult,
  fetchAiRecommendations,
  fetchAiStationDescription,
  fetchAiTrackInfo
} from '../services/aiProxy';

interface PlayerPanelProps {
  onBackToStations?: () => void;
  isFullView?: boolean;
}

const SLEEP_PRESETS = [0, 15, 30, 45, 60, 90, 120];

function getNormalizedCountryCode(code?: string): string | null {
  if (!code) return null;
  const upper = code.trim().toUpperCase();
  const mapped = upper === 'UK' ? 'GB' : upper;
  if (!/^[A-Z]{2}$/.test(mapped)) return null;
  return mapped.toLowerCase();
}

function useHorizontalDragScroll(ref: React.RefObject<HTMLDivElement | null>) {
  const [isDragging, setIsDragging] = useState(false);
  const dragRef = useRef({
    active: false,
    startX: 0,
    startScrollLeft: 0,
    hasMoved: false,
    suppressClick: false
  });

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      const state = dragRef.current;
      const el = ref.current;
      if (!state.active || !el) return;

      const dx = e.clientX - state.startX;
      if (!state.hasMoved && Math.abs(dx) > 4) {
        state.hasMoved = true;
        state.suppressClick = true;
        setIsDragging(true);
      }

      if (state.hasMoved) {
        el.scrollLeft = state.startScrollLeft - dx;
      }
    };

    const stopDragging = () => {
      const state = dragRef.current;
      if (!state.active) return;
      state.active = false;
      setIsDragging(false);
      if (state.suppressClick) {
        window.setTimeout(() => {
          dragRef.current.suppressClick = false;
        }, 0);
      }
    };

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', stopDragging);
    window.addEventListener('blur', stopDragging);

    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', stopDragging);
      window.removeEventListener('blur', stopDragging);
    };
  }, [ref]);

  const onMouseDown = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      if (e.button !== 0 || !ref.current) return;
      dragRef.current = {
        active: true,
        startX: e.clientX,
        startScrollLeft: ref.current.scrollLeft,
        hasMoved: false,
        suppressClick: false
      };
    },
    [ref]
  );

  const onClickCapture = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    if (dragRef.current.suppressClick) {
      e.preventDefault();
      e.stopPropagation();
      dragRef.current.suppressClick = false;
    }
  }, []);

  const onDragStart = useCallback((e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
  }, []);

  return {
    isDragging,
    dragHandlers: {
      onMouseDown,
      onClickCapture,
      onDragStart
    }
  };
}

export const PlayerPanel: React.FC<PlayerPanelProps> = ({ onBackToStations, isFullView }) => {

  const { t, isEn, lang } = useI18n();
  const {
    currentStation,
    status,
    volume,
    muted,
    track,
    sleepMinutesLeft,
    togglePlay,
    nextStation,
    prevStation,
    setVolume,
    toggleMute,
    toggleFavorite,
    isFavorite,
    setSleepTimer,
    audioLevels,
    eqStyle,
    setEqStyle,
    playerMood,
    setPlayerMood,
    authUser,
    likedTrackKeys,
    likedStationKeys,
    signInWithGoogle,
    signOutUser,
    isDetached,
    isPipBubble,
    togglePipBubble,
    restorePictureInPicture,
    setIsCollapsedToBubble,
    openPictureInPicture,
    showToast,
    retryPlayback,
    playStation,
    activeQueue,
    setActiveQueue,
    favorites,
    history
  } = useRadio();

  const { prevName, nextName } = useMemo(() => {
    if (!activeQueue || activeQueue.length === 0) {
      return { prevName: '', nextName: '' };
    }
    const idx = currentStation ? activeQueue.findIndex(s => s.url === currentStation.url) : -1;
    const prevIdx = (idx - 1 + activeQueue.length) % activeQueue.length;
    const nextIdx = (idx + 1) % activeQueue.length;
    return {
      prevName: activeQueue[prevIdx]?.name || '',
      nextName: activeQueue[nextIdx]?.name || ''
    };
  }, [activeQueue, currentStation]);

  const [similarStations, setSimilarStations] = useState<Station[]>([]);
  const [loadingSimilar, setLoadingSimilar] = useState(false);
  const [loadingQueue, setLoadingQueue] = useState(false);
  const [discoveryTab, setDiscoveryTab] = useState<'similar' | 'queue'>('similar');
  const [sleepMenuOpen, setSleepMenuOpen] = useState(false);
  const [moodPickerOpen, setMoodPickerOpen] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [trackAggregate, setTrackAggregate] = useState<TrackAggregateRecord | null>(null);
  const [likingTrack, setLikingTrack] = useState(false);
  const [stationAggregate, setStationAggregate] = useState<StationAggregateRecord | null>(null);
  const [likingStation, setLikingStation] = useState(false);
  const [stationDescription, setStationDescription] = useState<string | null>(null);
  const [trackAiInfo, setTrackAiInfo] = useState<AiTrackInfoResult | null>(null);

  const sleepMenuRef = useRef<HTMLDivElement>(null);
  const moodCarouselRef = useRef<HTMLDivElement>(null);
  const eqCarouselRef = useRef<HTMLDivElement>(null);
  const { isDragging: isMoodDragging, dragHandlers: moodDragHandlers } =
    useHorizontalDragScroll(moodCarouselRef);
  const { isDragging: isEqDragging, dragHandlers: eqDragHandlers } =
    useHorizontalDragScroll(eqCarouselRef);
  const similarOffsetRef = useRef(0);
  const similarTagIndexRef = useRef(0);
  const seenSimilarUrlsRef = useRef<Set<string>>(new Set());
  const similarAbortRef = useRef<AbortController | null>(null);
  const queueAbortRef = useRef<AbortController | null>(null);
  const similarStationsRef = useRef<Station[]>([]);
  similarStationsRef.current = similarStations;

  useEffect(() => {
    const handleOutside = (e: PointerEvent) => {
      if (sleepMenuRef.current && !sleepMenuRef.current.contains(e.target as Node)) {
        setSleepMenuOpen(false);
      }
    };
    const doc = sleepMenuRef.current?.ownerDocument || document;
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSleepMenuOpen(false);
    };
    doc.addEventListener('pointerdown', handleOutside);
    doc.addEventListener('keydown', handleEscape);
    return () => {
      doc.removeEventListener('pointerdown', handleOutside);
      doc.removeEventListener('keydown', handleEscape);
      similarAbortRef.current?.abort();
      queueAbortRef.current?.abort();
    };
  }, []);

  const fetchSimilarStations = useCallback(
    async (isRefresh = false) => {
      if (!currentStation) return;

      similarAbortRef.current?.abort();
      const controller = new AbortController();
      similarAbortRef.current = controller;

      if (!isRefresh) {
        similarOffsetRef.current = 0;
        similarTagIndexRef.current = 0;
        seenSimilarUrlsRef.current = new Set();
      }

      const previousUrls = new Set(similarStationsRef.current.map(s => s.url));
      const excludeUrls = isRefresh
        ? new Set<string>([...seenSimilarUrlsRef.current, ...previousUrls])
        : new Set<string>();

      setLoadingSimilar(true);
      try {
        const rawTags = (currentStation.genreTags || currentStation.genre || '')
          .split(',')
          .map(t => t.trim())
          .filter(Boolean);
        const englishTags = Array.from(
          new Set(
            rawTags
              .map(t => getEnglishTagFromRussian(t))
              .filter(t => Boolean(t) && t.length <= 28)
          )
        );

        const activeTag =
          englishTags.length > 0
            ? englishTags[similarTagIndexRef.current % englishTags.length]
            : undefined;

        const cleanName = currentStation.name
          .replace(/\s*\(.*?\)\s*/g, ' ')
          .trim()
          .split(/\s+/)
          .slice(0, 2)
          .join(' ');

        const orders: Array<'clickcount' | 'votes' | 'bitrate'> = ['clickcount', 'votes', 'bitrate'];
        const orderMode = isRefresh
          ? orders[(similarTagIndexRef.current + Math.floor(similarOffsetRef.current / 40)) % orders.length]
          : 'clickcount';

        const aiPromise = fetchAiRecommendations(
          {
            station: currentStation,
            track,
            favorites,
            history,
            excludeUrls: Array.from(excludeUrls)
          },
          controller.signal
        );

        let list: Station[] = [];
        const startOffset = isRefresh ? similarOffsetRef.current : 0;

        try {
          const primaryBatch = await searchStations({
            tag: activeTag || undefined,
            name: !activeTag ? cleanName : undefined,
            limit: 40,
            offset: startOffset,
            order: orderMode
          });
          list = [...primaryBatch];

          if (primaryBatch.length < 40 && englishTags.length > 1) {
            similarTagIndexRef.current += 1;
            similarOffsetRef.current = 0;
            const nextTag = englishTags[similarTagIndexRef.current % englishTags.length];
            const secondaryBatch = await searchStations({
              tag: nextTag,
              limit: 40,
              offset: 0,
              order: orderMode
            });
            list = [...list, ...secondaryBatch];
          } else {
            similarOffsetRef.current = primaryBatch.length >= 40 ? startOffset + 40 : 0;
            if (primaryBatch.length < 40 && isRefresh && englishTags.length > 0) {
              similarTagIndexRef.current += 1;
            }
          }
        } catch {
          // fallback below
        }

        const aiRecs = await aiPromise;
        if (controller.signal.aborted) return;

        if (aiRecs) {
          if (aiRecs.stations.length > 0) {
            list = [...aiRecs.stations, ...list];
          }
          if (aiRecs.tags.length > 0 && list.length < 15) {
            try {
              const aiTagBatch = await searchStations({
                tag: aiRecs.tags[0],
                limit: 20,
                offset: 0,
                order: orderMode
              });
              list = [...aiTagBatch, ...list];
            } catch {
              // ignore if API fails
            }
          }
          if (aiRecs.queries.length > 0 && list.length < 15) {
            try {
              const aiQueryBatch = await searchStations({
                name: aiRecs.queries[0],
                limit: 15,
                offset: 0,
                order: orderMode
              });
              list = [...aiQueryBatch, ...list];
            } catch {
              // ignore if API fails
            }
          }
        }

        // If tag results are scarce or all already seen, pull broader matching stations
        const freshApiCount = list.filter(
          s => s.url && s.url !== currentStation.url && !excludeUrls.has(s.url)
        ).length;

        if (freshApiCount < 10) {
          try {
            const broadBatch = await searchStations({
              countrycode: currentStation.country || undefined,
              limit: 40,
              offset: isRefresh ? ((startOffset + 20) % 120) : 0,
              order: orderMode
            });
            list = [...list, ...broadBatch];
          } catch {
            // ignore
          }
        }

        // Builtin genre fallback
        const matchingBuiltin = BUILTIN_STATIONS.filter(
          s =>
            s.url !== currentStation.url &&
            rawTags.some(rt => s.genre.toLowerCase().includes(rt.toLowerCase()))
        );
        list = [...list, ...matchingBuiltin, ...BUILTIN_STATIONS];

        // First collect strictly unseen candidates (never repeating currently displayed stations)
        const freshMap = new Map<string, Station>();
        for (const s of list) {
          if (
            s.url &&
            s.url !== currentStation.url &&
            !excludeUrls.has(s.url) &&
            !freshMap.has(s.url)
          ) {
            freshMap.set(s.url, s);
          }
        }

        // If the entire pool for this station was cycled through, reset seen history (still avoiding previousUrls!)
        if (freshMap.size < 6 && isRefresh) {
          seenSimilarUrlsRef.current = new Set(previousUrls);
          for (const s of list) {
            if (
              s.url &&
              s.url !== currentStation.url &&
              !previousUrls.has(s.url) &&
              !freshMap.has(s.url)
            ) {
              freshMap.set(s.url, s);
            }
          }
        }

        const candidates = Array.from(freshMap.values()).slice(0, 28);

        const { verified } = await verifyStationsProgressive(candidates, {
          concurrency: 6,
          timeoutMs: 3200,
          signal: controller.signal,
          onVerifiedBatch: verifiedSoFar => {
            if (!controller.signal.aborted && verifiedSoFar.length > 0) {
              const slice = verifiedSoFar.slice(0, 12);
              setSimilarStations(slice);
            }
          }
        });

        if (!controller.signal.aborted) {
          let nextStations: Station[] = [];
          if (verified.length > 0) {
            nextStations = verified.slice(0, 12);
          } else {
            const fallback = BUILTIN_STATIONS.filter(
              s => s.url !== currentStation.url && (!isRefresh || !previousUrls.has(s.url))
            ).slice(0, 10);
            nextStations =
              fallback.length > 0
                ? fallback
                : BUILTIN_STATIONS.filter(s => s.url !== currentStation.url).slice(0, 10);
          }

          nextStations.forEach(s => seenSimilarUrlsRef.current.add(s.url));
          setSimilarStations(nextStations);

          if (isRefresh) {
            showToast(t(`Список «Похожие» обновлён (${nextStations.length})`));
          }
        }
      } catch {
        if (!controller.signal.aborted) {
          const fallback = BUILTIN_STATIONS.filter(
            s => s.url !== currentStation.url && (!isRefresh || !previousUrls.has(s.url))
          ).slice(0, 10);
          setSimilarStations(
            fallback.length > 0
              ? fallback
              : BUILTIN_STATIONS.filter(s => s.url !== currentStation.url).slice(0, 10)
          );
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoadingSimilar(false);
        }
      }
    },
    [currentStation, showToast, favorites, history, track]
  );

  // Refresh Queue independently: re-verify live streams and rotate upcoming stations
  const refreshQueueStations = useCallback(async () => {
    queueAbortRef.current?.abort();
    const controller = new AbortController();
    queueAbortRef.current = controller;

    setLoadingQueue(true);
    try {
      let baseQueue = activeQueue.filter(Boolean);

      // If queue is small, pull fresh top stations to enrich it
      if (baseQueue.length < 10) {
        try {
          const fresh = await searchStations({
            limit: 30,
            offset: Math.floor(Math.random() * 4) * 20
          });
          const seen = new Set(baseQueue.map(s => s.url));
          for (const st of fresh) {
            if (st.url && !seen.has(st.url)) {
              seen.add(st.url);
              baseQueue.push(st);
            }
          }
        } catch {
          const seen = new Set(baseQueue.map(s => s.url));
          for (const st of BUILTIN_STATIONS) {
            if (!seen.has(st.url)) {
              seen.add(st.url);
              baseQueue.push(st);
            }
          }
        }
      }

      if (controller.signal.aborted) return;

      const others = baseQueue.filter(s => s.url !== currentStation?.url);
      // Shuffle upcoming stations so the queue order genuinely refreshes
      const shuffled = [...others];
      for (let i = shuffled.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
      }

      const { verified } = await verifyStationsProgressive(shuffled.slice(0, 24), {
        concurrency: 6,
        timeoutMs: 3200,
        forceRecheck: true,
        signal: controller.signal
      });

      if (controller.signal.aborted) return;

      const nextList = verified.length > 0 ? verified : shuffled;
      const updatedQueue = currentStation
        ? [currentStation, ...nextList.filter(s => s.url !== currentStation.url)]
        : nextList;

      if (updatedQueue.length > 0) {
        setActiveQueue(updatedQueue);
        showToast(t(`Список «Очередь» обновлён (${updatedQueue.length})`));
      }
    } finally {
      if (!controller.signal.aborted) {
        setLoadingQueue(false);
      }
    }
  }, [activeQueue, currentStation, setActiveQueue, showToast]);

  // Fetch & stream-verify similar stations whenever current station changes
  useEffect(() => {
    fetchSimilarStations(false);
    return () => {
      similarAbortRef.current?.abort();
    };
  }, [currentStation?.url]);

  const handleCopyTrack = () => {
    const textToCopy = track ? `${track.artist} - ${track.title}` : currentStation?.name;
    if (textToCopy) {
      navigator.clipboard.writeText(textToCopy);
      showToast(t(`Скопировано: ${textToCopy}`));
    }
  };

  const handleCopyStreamUrl = () => {
    if (!currentStation?.url) return;
    navigator.clipboard.writeText(currentStation.url);
    setCopiedLink(true);
    showToast(t('Ссылка на поток скопирована'));
    setTimeout(() => setCopiedLink(false), 1800);
  };

  const hasDetectedSong = hasDetectedSongMetadata(track);
  const currentTrackKey =
    hasDetectedSong && track ? buildTrackKey(track.artist, track.title) : null;
  const isTrackLiked = currentTrackKey ? likedTrackKeys.has(currentTrackKey) : false;

  const currentStationKey = currentStation ? buildStationKey(currentStation) : null;
  const isStationLiked = currentStationKey ? likedStationKeys.has(currentStationKey) : false;

  useEffect(() => {
    if (!currentTrackKey) {
      setTrackAggregate(null);
      return;
    }
    return subscribeTrackAggregate(currentTrackKey, record => {
      setTrackAggregate(record);
    });
  }, [currentTrackKey]);

  useEffect(() => {
    if (!currentStationKey) {
      setStationAggregate(null);
      return;
    }
    return subscribeStationAggregate(currentStationKey, record => {
      setStationAggregate(record);
    });
  }, [currentStationKey]);

  // Optional station description via user's AI proxy (degrades silently if unavailable)
  useEffect(() => {
    if (!currentStation) {
      setStationDescription(null);
      return;
    }
    const controller = new AbortController();
    setStationDescription(null);
    fetchAiStationDescription(currentStation, isEn ? 'en' : 'ru', controller.signal).then(desc => {
      if (!controller.signal.aborted && desc) {
        setStationDescription(desc);
      }
    });
    return () => controller.abort();
  }, [currentStation?.url, isEn]);

  // Optional track info via user's AI proxy (degrades silently if unavailable)
  useEffect(() => {
    if (!hasDetectedSong || !track) {
      setTrackAiInfo(null);
      return;
    }
    const controller = new AbortController();
    setTrackAiInfo(null);
    fetchAiTrackInfo(track, currentStation, isEn ? 'en' : 'ru', controller.signal).then(info => {
      if (!controller.signal.aborted && info) {
        setTrackAiInfo(info);
      }
    });
    return () => controller.abort();
  }, [currentTrackKey, isEn]);

  const handleToggleTrackLike = async () => {
    if (!track || !hasDetectedSong || likingTrack) return;
    setLikingTrack(true);
    try {
      let activeUser = authUser;
      if (!activeUser) {
        activeUser = await signInWithGoogle();
        if (!activeUser) return;
      }

      const result = await toggleTrackLikeInDb({
        userId: activeUser.uid,
        track,
        station: currentStation
      });

      showToast(
        result.liked
          ? t(`Лайк треку «${track.title}» сохранён в базу`)
          : t(`Лайк треку «${track.title}» убран`)
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      showToast(
        msg.includes('Quota exceeded')
          ? t('Превышен суточный лимит базы данных (сбросится завтра)')
          : t('Не удалось сохранить лайк трека в базу данных')
      );
    } finally {
      setLikingTrack(false);
    }
  };

  const handleToggleStationLike = async () => {
    if (!currentStation || likingStation) return;
    setLikingStation(true);
    try {
      let activeUser = authUser;
      if (!activeUser) {
        activeUser = await signInWithGoogle();
        if (!activeUser) return;
      }

      const result = await toggleStationLikeInDb({
        userId: activeUser.uid,
        station: currentStation
      });

      showToast(
        result.liked
          ? t(`Лайк станции «${currentStation.name}» сохранён в базу`)
          : t(`Лайк станции «${currentStation.name}» убран`)
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      showToast(
        msg.includes('Quota exceeded')
          ? t('Превышен суточный лимит базы данных (сбросится завтра)')
          : t('Не удалось сохранить лайк станции в базу данных')
      );
    } finally {
      setLikingStation(false);
    }
  };

  const isFav = currentStation ? isFavorite(currentStation) : false;
  const isPlaying = status === 'playing';
  const isLoading = status === 'loading';
  const isError = status === 'error';
  const flagCode = getNormalizedCountryCode(currentStation?.country);
  // Жанр для иконки и для поиска похожих берём «сырой» (латиницей):
  // в русском интерфейсе старые русские подписи тоже поддерживаются.
  const genreSourceForTags = (currentStation?.genreTags || currentStation?.genre || '').trim();
  const primaryGenre = genreSourceForTags ? genreSourceForTags.split(',')[0].trim() : '';
  const genreTagForIcon = primaryGenre ? getEnglishTagFromRussian(primaryGenre) || primaryGenre : 'default';

  const activeEqMeta = EQUALIZER_STYLES.find(s => s.id === eqStyle) || EQUALIZER_STYLES[0];
  const activeMood = PLAYER_MOODS.find(m => m.id === playerMood) || PLAYER_MOODS[0];

  // Preserve Document PiP Floating Bubble view
  if (isDetached && isPipBubble) {
    return (
      <div
        className="h-full w-full flex flex-col items-center justify-between p-2 sm:p-3 bg-[var(--bg)] text-[var(--text)] select-none overflow-hidden relative"
        onContextMenu={e => {
          e.preventDefault();
          togglePipBubble(false);
        }}
      >
        {/* Top micro toolbar */}
        <div className="w-full flex items-center justify-between px-1 text-[11px] text-[var(--dim)] shrink-0 z-10">
          <button
            type="button"
            onClick={() => togglePipBubble(false)}
            className="w-7 h-7 rounded-lg bg-[var(--surface2)]/80 hover:bg-[var(--surface3)] text-[var(--dim)] hover:text-[var(--text)] transition-colors flex items-center justify-center border border-[var(--line)] shadow-sm"
            title={t("Развернуть полный плеер (ПКМ по пузырю)")}
            aria-label={t("Развернуть полный плеер")}
          >
            <Maximize2 className="w-3.5 h-3.5" />
          </button>

          <span className="text-[10px] font-semibold tracking-wider uppercase text-[var(--dim)]/70 select-none">
            Float Radio
          </span>

          <button
            type="button"
            onClick={restorePictureInPicture}
            className="w-7 h-7 rounded-lg bg-[var(--surface2)]/80 hover:bg-[var(--surface3)] text-[var(--dim)] hover:text-[var(--text)] transition-colors flex items-center justify-center border border-[var(--line)] shadow-sm"
            title={t("Вернуть плеер обратно в основное окно")}
            aria-label={t("В окно браузера")}
          >
            <CornerUpLeft className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Center Cluster: Prev Button + Main Circular Bubble + Next Button */}
        <div className="flex-1 flex items-center justify-center my-auto py-1">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={e => {
                e.stopPropagation();
                prevStation();
              }}
              className="w-9 h-9 rounded-full bg-[var(--surface)] hover:bg-[var(--surface2)] active:bg-[var(--primary-soft)] text-[var(--dim)] hover:text-[var(--primary)] border border-[var(--line)] hover:border-[var(--primary)] shadow-md hover:shadow-[0_0_16px_var(--primary-glow)] flex items-center justify-center transition-all duration-150 active:scale-90 cursor-pointer group shrink-0"
              title={prevName ? t(`Предыдущая станция: ${prevName}`) : t('Предыдущая станция (⏮)')}
              aria-label={t("Предыдущая станция")}
            >
              <SkipBack className="w-4 h-4 transition-transform group-hover:-translate-x-0.5 group-active:scale-90" />
            </button>

            <div
              onClick={togglePlay}
              onContextMenu={e => {
                e.preventDefault();
                e.stopPropagation();
                togglePipBubble(false);
              }}
              onDoubleClick={e => {
                e.stopPropagation();
                togglePipBubble(false);
              }}
              className="relative w-16 h-16 sm:w-18 sm:h-18 rounded-full bg-[var(--surface)] border-2 border-[var(--primary)] shadow-[0_10px_25px_rgba(0,0,0,0.45),0_0_20px_var(--primary-glow)] cursor-pointer p-1 transition-transform duration-200 hover:scale-105 active:scale-95 group/center shrink-0"
              title={t(`${currentStation?.name || 'Float Radio'} (Клик: ${status === 'playing' ? 'пауза' : 'старт'}, ПКМ: развернуть)`)}
            >
              {status === 'playing' && (
                <div className="absolute -inset-1 rounded-full bg-[var(--primary)]/30 blur-sm animate-pulse -z-10 pointer-events-none" />
              )}

              <div className="relative w-full h-full rounded-full bg-[var(--surface2)] overflow-hidden flex items-center justify-center font-bold text-sm text-[var(--dim)]">
                {currentStation?.favicon ? (
                  <img
                    src={currentStation.favicon}
                    alt={currentStation.name}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover pointer-events-none"
                    onError={e => {
                      (e.target as HTMLElement).style.display = 'none';
                    }}
                  />
                ) : (
                  <span>{currentStation ? currentStation.name.charAt(0).toUpperCase() : '♪'}</span>
                )}

                {status === 'playing' ? (
                  <>
                    <div className="absolute inset-x-0 bottom-1 flex items-end justify-center gap-0.5 h-3 pointer-events-none group-hover/center:opacity-0 transition-opacity">
                      {audioLevels.slice(0, 4).map((lvl, idx) => (
                        <div
                          key={idx}
                          className="w-1 bg-[var(--primary)] rounded-full transition-all duration-100 shadow-[0_0_6px_var(--primary)]"
                          style={{ height: `${Math.max(25, Math.min(100, lvl))}%` }}
                        />
                      ))}
                    </div>
                    <div className="absolute inset-0 bg-black/45 opacity-0 group-hover/center:opacity-100 flex items-center justify-center text-white transition-opacity pointer-events-none">
                      <Pause className="w-6 h-6 fill-current opacity-90" />
                    </div>
                  </>
                ) : status === 'loading' ? (
                  <div className="absolute inset-0 bg-black/50 backdrop-blur-[2px] flex items-center justify-center text-[var(--primary)] pointer-events-none">
                    <span className="w-5 h-5 border-2 border-[var(--primary)] border-t-transparent rounded-full animate-spin" />
                  </div>
                ) : (
                  <div className="absolute inset-0 bg-black/40 flex items-center justify-center text-white pointer-events-none">
                    <Play className="w-6 h-6 fill-current ml-0.5 opacity-90" />
                  </div>
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={e => {
                e.stopPropagation();
                nextStation();
              }}
              className="w-9 h-9 rounded-full bg-[var(--surface)] hover:bg-[var(--surface2)] active:bg-[var(--primary-soft)] text-[var(--dim)] hover:text-[var(--primary)] border border-[var(--line)] hover:border-[var(--primary)] shadow-md hover:shadow-[0_0_16px_var(--primary-glow)] flex items-center justify-center transition-all duration-150 active:scale-90 cursor-pointer group shrink-0"
              title={nextName ? t(`Следующая станция: ${nextName}`) : t('Следующая станция (⏭)')}
              aria-label={t("Следующая станция")}
            >
              <SkipForward className="w-4 h-4 transition-transform group-hover:translate-x-0.5 group-active:scale-90" />
            </button>
          </div>
        </div>

        <BubbleVolume />

        {/* Station Name Badge */}
        <div
          onClick={() => togglePipBubble(false)}
          onContextMenu={e => {
            e.preventDefault();
            togglePipBubble(false);
          }}
          className="mb-1 px-3 py-1 max-w-[210px] truncate text-center text-[11px] font-semibold tracking-tight rounded-full bg-[var(--surface2)]/95 text-[var(--text)] border border-[var(--line)] shadow-[0_4px_16px_rgba(0,0,0,0.45)] backdrop-blur-md transition-all flex items-center justify-center gap-1.5 cursor-pointer hover:border-[var(--primary)] shrink-0"
          title={t(`${currentStation?.name || 'Float Radio'} (Клик или ПКМ: развернуть)`)}
        >
          {status === 'playing' ? (
            <span className="w-1.5 h-1.5 rounded-full bg-[var(--primary)] shadow-[0_0_6px_var(--primary)] animate-pulse shrink-0" />
          ) : (
            <span className="w-1.5 h-1.5 rounded-full bg-[var(--dim)]/50 shrink-0" />
          )}
          <span className="truncate">{currentStation?.name || 'Float Radio'}</span>
        </div>
      </div>
    );
  }

  const discoveryList = discoveryTab === 'similar' ? similarStations : activeQueue;

  return (
    <div
      className={`flex flex-col w-full min-w-0 h-full bg-[var(--bg)] ocean-canvas overflow-y-auto overflow-x-hidden station-scroll-container ${
        isFullView ? '' : 'border-l border-[var(--line)] bg-[var(--surface)]/85 backdrop-blur-xl'
      }`}
    >
      <div
        className={`flex flex-col flex-1 w-full min-w-0 mx-auto ${
          !isFullView
            ? 'p-4 gap-3.5'
            : isDetached
              // Окно Pop out: узкая одна колонка и плотные отступы, чтобы
              // блок «Сейчас в эфире» целиком попадал в первый экран.
              ? 'max-w-xl px-3 py-3 gap-3'
              : 'max-w-5xl px-3 sm:px-6 lg:px-8 py-4 sm:py-6 gap-4 sm:gap-5'
        }`}
      >
        {/* Top Navigation Bar */}
        {onBackToStations && !isDetached && (
          <div className="flex items-center justify-between gap-2 min-w-0">
            <button
              type="button"
              onClick={onBackToStations}
              className="inline-flex items-center gap-1.5 h-8 px-3 rounded-full bg-[var(--surface)]/80 hover:bg-[var(--surface2)] border border-[var(--line)] text-xs font-semibold text-[var(--dim)] hover:text-[var(--primary)] transition-colors cursor-pointer"
            >
              <CornerUpLeft className="w-3.5 h-3.5" />
              <span>{isFullView ? t('К каталогу станций') : t('Скрыть панель')}</span>
            </button>

            <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-[var(--dim)]">
              <Radio className="w-3.5 h-3.5 text-[var(--primary)]" />
              <span>{t("Студия эфира")}</span>
            </div>
          </div>
        )}

        {/* Main Studio Grid (2 columns in Fullscreen desktop, 1 column in Sidebar/Mobile) */}
        <div
          className={`flex flex-col gap-4 w-full min-w-0 ${
            isFullView && !isDetached
              ? 'lg:grid lg:grid-cols-[minmax(0,1.08fr)_minmax(0,0.92fr)] lg:items-start lg:gap-6'
              : ''
          }`}
        >
          {/* LEFT / PRIMARY COLUMN: Atmospheric Station Hero, Studio Equalizer & Controls */}
          <div className="flex flex-col gap-3.5 w-full min-w-0">
            {/* Atmospheric Oceanic Station Hero Card */}
            <div
              className={`relative w-full min-w-0 rounded-2xl border border-[var(--line)] bg-[var(--surface)]/85 backdrop-blur-xl shadow-[var(--shadow)] overflow-hidden ${
                isDetached ? 'p-3' : 'p-4 sm:p-5'
              }`}
            >
              {/* Selected Mood Backdrop or Blurred Cover */}
              {activeMood.image ? (
                <img
                  key={activeMood.id}
                  src={activeMood.image}
                  alt={activeMood.label}
                  aria-hidden="true"
                  referrerPolicy="no-referrer"
                  className="pointer-events-none absolute inset-0 w-full h-full object-cover opacity-75 transition-opacity duration-500"
                />
              ) : (
                currentStation?.favicon && (
                  <img
                    src={currentStation.favicon}
                    alt=""
                    aria-hidden="true"
                    referrerPolicy="no-referrer"
                    className="pointer-events-none absolute inset-0 w-full h-full object-cover opacity-[0.14] blur-2xl scale-125"
                    onError={e => {
                      (e.target as HTMLElement).style.display = 'none';
                    }}
                  />
                )
              )}
              <div
                className={`pointer-events-none absolute inset-0 bg-gradient-to-b ${activeMood.tintGradient}`}
              />
              {activeMood.image && (
                <div className="pointer-events-none absolute inset-0 bg-[var(--bg)]/25" />
              )}

              {/* Translucent Country Flag Watermark on top-right matching station cards */}
              {flagCode && (
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute top-0 right-0 w-36 h-24 overflow-hidden opacity-35"
                >
                  <img
                    src={`https://flagcdn.com/w320/${flagCode}.png`}
                    alt=""
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover opacity-50"
                    style={{
                      WebkitMaskImage:
                        'radial-gradient(ellipse at top right, rgba(0,0,0,0.9) 10%, rgba(0,0,0,0) 75%)',
                      maskImage:
                        'radial-gradient(ellipse at top right, rgba(0,0,0,0.9) 10%, rgba(0,0,0,0) 75%)'
                    }}
                    onError={e => {
                      const parent = e.currentTarget.parentElement;
                      if (parent) parent.style.display = 'none';
                    }}
                  />
                </div>
              )}

              <div data-player-toolbar className={`relative flex items-start gap-4 ${sleepMenuOpen ? 'z-30' : 'z-10'}`}>
                {/* Artwork with Active Cyan Halo */}
                <div className="relative shrink-0">
                  {isPlaying && (
                    <div className="absolute -inset-1.5 rounded-2xl bg-[var(--primary)]/25 blur-md animate-pulse pointer-events-none" />
                  )}
                  <div
                    className={`relative rounded-2xl bg-[var(--surface2)] border overflow-hidden flex items-center justify-center font-extrabold text-[var(--dim)] shadow-lg transition-all ${
                      isFullView ? 'w-24 h-24 sm:w-28 sm:h-28 text-3xl' : 'w-20 h-20 text-2xl'
                    } ${
                      isPlaying ? 'border-[var(--primary-line)]' : 'border-[var(--line)]'
                    }`}
                  >
                    {currentStation?.favicon ? (
                      <img
                        src={currentStation.favicon}
                        alt={currentStation.name}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                        onError={e => {
                          (e.target as HTMLElement).style.display = 'none';
                        }}
                      />
                    ) : (
                      <span>{currentStation ? currentStation.name.charAt(0).toUpperCase() : '♪'}</span>
                    )}

                    {isPlaying && (
                      <div className="absolute inset-x-0 bottom-0 h-5 bg-gradient-to-t from-black/75 to-transparent flex items-end justify-center gap-0.5 pb-1">
                        {audioLevels.slice(0, 5).map((lvl, idx) => (
                          <div
                            key={idx}
                            className="w-1 bg-[var(--primary)] rounded-full transition-all duration-100"
                            style={{ height: `${Math.max(20, Math.min(100, lvl))}%` }}
                          />
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                {/* Station Info & Status */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    {isPlaying ? (
                      <span className="inline-flex items-center gap-1.5 text-[10px] font-bold tracking-wider uppercase text-[var(--primary)]">
                        <span className="w-2 h-2 rounded-full bg-[var(--primary)] shadow-[0_0_8px_var(--primary)] animate-pulse" />
                        <span>LIVE</span>
                      </span>
                    ) : isLoading ? (
                      <span className="inline-flex items-center gap-1 text-[10px] font-bold tracking-wider uppercase text-amber-400">
                        <Loader2 className="w-3 h-3 animate-spin" />
                        <span>{t("БУФЕРИЗАЦИЯ")}</span>
                      </span>
                    ) : isError ? (
                      <span className="inline-flex items-center gap-1 text-[10px] font-bold tracking-wider uppercase text-rose-400">
                        <span>{t("ОШИБКА ПОТОКА")}</span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-[10px] font-bold tracking-wider uppercase text-[var(--dim)]">
                        <span>{t("ПАУЗА")}</span>
                      </span>
                    )}

                    {(currentStation?.bitrate || currentStation?.codec) && (
                      <>
                        <span className="text-[var(--dim)] opacity-45">·</span>
                        <span className="text-[11px] font-mono text-[var(--dim)] tabular-nums">
                          {[currentStation.codec, currentStation.bitrate ? `${currentStation.bitrate} ${t('кбит/с')}` : '']
                            .filter(Boolean)
                            .join(' · ')}
                        </span>
                      </>
                    )}
                  </div>

                  <h2
                    className={`font-extrabold tracking-tight text-[var(--text)] truncate mt-1 leading-tight ${
                      isFullView ? 'text-xl sm:text-2xl' : 'text-base sm:text-lg'
                    }`}
                  >
                    {currentStation?.name || t('Выберите радиостанцию')}
                  </h2>

                  <div className="flex items-center gap-1.5 text-xs text-[var(--dim)] mt-1 truncate">
                    <GenreIcon genre={genreTagForIcon} className="w-3.5 h-3.5 text-[var(--primary)] shrink-0" />
                    <span className="truncate">
                      {stationGenre(currentStation, isEn) || t('Прямой эфир')}
                    </span>
                    {currentStation?.country && (
                      <>
                        <span className="opacity-45">·</span>
                        <span className="shrink-0" title={localizeCountryName(currentStation, isEn)}>
                          {getCountryFlag(currentStation.country)}{' '}
                          <span className="hidden sm:inline">
                            {localizeCountryName(currentStation, isEn)}
                          </span>
                        </span>
                      </>
                    )}
                  </div>

                  {stationDescription && (
                    <p className="mt-1.5 text-[11px] text-slate-200/85 leading-relaxed line-clamp-2">
                      {stationDescription}
                    </p>
                  )}

                  {/* Quick Action Toolbar: Favorite, Station Like, Sleep Timer, Copy Stream Link */}
                  <div className="flex items-center gap-1.5 mt-3 flex-wrap">
                    <button
                      type="button"
                      onClick={() => currentStation && toggleFavorite(currentStation)}
                      className={`h-8 px-2.5 rounded-full border flex items-center gap-1.5 text-xs font-semibold transition-all cursor-pointer ${
                        isFav
                          ? 'bg-amber-400/15 text-amber-400 border-amber-400/40'
                          : 'bg-[var(--surface2)]/80 text-[var(--dim)] border-[var(--line)] hover:text-[var(--text)] hover:border-[var(--primary-line)]'
                      }`}
                      title={isFav ? t('Удалить из избранного') : t('Добавить в избранное')}
                    >
                      <Star className={`w-3.5 h-3.5 ${isFav ? 'fill-current' : ''}`} />
                      <span className="hidden sm:inline">{isFav ? t('В избранном') : t('Избранное')}</span>
                    </button>

                    {/* Station Like Button (tracked separately from song likes) */}
                    <button
                      type="button"
                      onClick={handleToggleStationLike}
                      disabled={!currentStation || likingStation}
                      aria-pressed={isStationLiked}
                      className={`h-8 px-2.5 rounded-full border flex items-center gap-1.5 text-xs font-semibold transition-all cursor-pointer disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)] ${
                        isStationLiked
                          ? 'bg-[var(--primary-soft)] text-[var(--primary)] border-[var(--primary-line)] shadow-[0_0_12px_var(--primary-glow)]'
                          : 'bg-[var(--surface2)]/80 text-[var(--dim)] border-[var(--line)] hover:text-[var(--primary)] hover:border-[var(--primary-line)]'
                      }`}
                      title={
                        authUser
                          ? isStationLiked
                            ? t('Убрать лайк радиостанции')
                            : t('Поставить лайк радиостанции (учитывается отдельно от песен)')
                          : t('Войти через Google и поставить лайк радиостанции')
                      }
                    >
                      {likingStation ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                      ) : (
                        <ThumbsUp className={`w-3.5 h-3.5 shrink-0 ${isStationLiked ? 'fill-current' : ''}`} />
                      )}
                      <span className="hidden sm:inline">{t("Лайк")}</span>
                      {stationAggregate && stationAggregate.likesCount > 0 && (
                        <span className="font-mono text-[11px] tabular-nums opacity-90">
                          {stationAggregate.likesCount}
                        </span>
                      )}
                    </button>

                    {/* Sleep Timer with Preset Dropdown */}
                    <div className="relative" ref={sleepMenuRef}>
                      <button
                        type="button"
                        onClick={() => {
                          setMoodPickerOpen(false);
                          setSleepMenuOpen(prev => !prev);
                        }}
                        aria-expanded={sleepMenuOpen}
                        aria-haspopup="dialog"
                        className={`h-8 px-2.5 rounded-full text-xs font-semibold border flex items-center gap-1.5 transition-all cursor-pointer ${
                          sleepMinutesLeft > 0
                            ? 'bg-[var(--primary-soft)] text-[var(--primary)] border-[var(--primary-line)]'
                            : 'bg-[var(--surface2)]/80 text-[var(--dim)] border-[var(--line)] hover:text-[var(--text)] hover:border-[var(--primary-line)]'
                        }`}
                        title={t("Таймер сна")}
                      >
                        <Clock className="w-3.5 h-3.5" />
                        <span>{sleepMinutesLeft > 0 ? t(`${sleepMinutesLeft} мин`) : t('Таймер')}</span>
                      </button>

                      {sleepMenuOpen && (
                        <div
                          role="dialog"
                          aria-label={t("Таймер сна")}
                          data-sleep-menu
                          className="absolute right-0 top-full mt-1.5 w-44 max-w-[calc(100vw-3rem)] max-h-[60dvh] overflow-y-auto rounded-2xl bg-[var(--surface)] border border-[var(--line)] shadow-[var(--shadow)] p-1.5 z-50 text-xs animate-fade-in"
                        >
                          <div className="px-2.5 py-1 text-[10px] uppercase font-bold tracking-wider text-[var(--dim)]">
                            {t("Таймер сна")}
                          </div>
                          <div className="grid grid-cols-2 gap-1 mt-0.5">
                            {SLEEP_PRESETS.map(mins => (
                              <button
                                key={mins}
                                type="button"
                                onClick={() => {
                                  setSleepTimer(mins);
                                  setSleepMenuOpen(false);
                                }}
                                className={`px-2 py-1.5 rounded-xl font-semibold transition-colors cursor-pointer ${
                                  sleepMinutesLeft === mins
                                    ? 'bg-[var(--primary)] text-[var(--primary-ink)]'
                                    : 'text-[var(--text)] hover:bg-[var(--surface2)]'
                                }`}
                              >
                                {mins === 0 ? t('Выкл') : t(`${mins} мин`)}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={handleCopyStreamUrl}
                      className="h-8 px-2.5 rounded-full bg-[var(--surface2)]/80 hover:bg-[var(--surface3)] text-[var(--dim)] hover:text-[var(--text)] border border-[var(--line)] hover:border-[var(--primary-line)] text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer"
                      title={t("Скопировать URL потока")}
                    >
                      {copiedLink ? (
                        <Check className="w-3.5 h-3.5 text-[var(--primary)]" />
                      ) : (
                        <Link2 className="w-3.5 h-3.5" />
                      )}
                      <span className="hidden sm:inline">{copiedLink ? t('Скопировано') : t('Поток')}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setSleepMenuOpen(false);
                        setMoodPickerOpen(prev => !prev);
                      }}
                      aria-expanded={moodPickerOpen}
                      className={`h-8 px-2.5 rounded-full border text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)] ${
                        moodPickerOpen
                          ? 'bg-[var(--primary-soft)] text-[var(--primary)] border-[var(--primary-line)] shadow-[0_0_12px_var(--primary-glow)]'
                          : 'bg-[var(--surface2)]/80 hover:bg-[var(--surface3)] text-[var(--dim)] hover:text-[var(--text)] border-[var(--line)] hover:border-[var(--primary-line)]'
                      }`}
                      title={t(`Фон плеера: ${activeMood.label} — ${activeMood.vibe}`)}
                    >
                      <span
                        aria-hidden="true"
                        className="w-3 h-3 rounded-full border border-white/25 shrink-0"
                        style={{ background: activeMood.swatchGradient }}
                      />
                      <span className="hidden sm:inline">{t("Фон")}</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* Inline Mood Backdrop Carousel */}
              {moodPickerOpen && (
                <div className="relative z-10 mt-3.5 w-full min-w-0 overflow-hidden rounded-xl bg-[var(--bg)]/75 backdrop-blur-md border border-[var(--line)] p-2.5 animate-fade-in">
                  <div className="flex items-center justify-between gap-2 mb-2 px-0.5 min-w-0">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <ImageIcon className="w-3.5 h-3.5 text-[var(--primary)] shrink-0" />
                      <span className="text-[11px] font-bold text-[var(--text)] truncate">
                        {activeMood.label}
                      </span>
                      <span className="hidden sm:inline text-[10.5px] text-[var(--dim)] truncate">
                        · {activeMood.vibe}
                      </span>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          moodCarouselRef.current?.scrollBy({ left: -180, behavior: 'smooth' });
                        }}
                        className="w-6 h-6 rounded-full bg-[var(--surface2)]/90 hover:bg-[var(--surface3)] border border-[var(--line)] hover:border-[var(--primary-line)] text-[var(--dim)] hover:text-[var(--primary)] flex items-center justify-center transition-colors cursor-pointer"
                        title={t("Предыдущие фоны")}
                        aria-label={t("Прокрутить фоны влево")}
                      >
                        <ChevronLeft className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          moodCarouselRef.current?.scrollBy({ left: 180, behavior: 'smooth' });
                        }}
                        className="w-6 h-6 rounded-full bg-[var(--surface2)]/90 hover:bg-[var(--surface3)] border border-[var(--line)] hover:border-[var(--primary-line)] text-[var(--dim)] hover:text-[var(--primary)] flex items-center justify-center transition-colors cursor-pointer"
                        title={t("Следующие фоны")}
                        aria-label={t("Прокрутить фоны вправо")}
                      >
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div
                    ref={moodCarouselRef}
                    role="radiogroup"
                    aria-label={t("Выбор фоновой картинки по настроению")}
                    {...moodDragHandlers}
                    onWheel={e => {
                      if (moodCarouselRef.current && Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
                        moodCarouselRef.current.scrollLeft += e.deltaY;
                      }
                    }}
                    className={`w-full min-w-0 flex flex-nowrap items-stretch gap-2 overflow-x-auto no-scrollbar py-0.5 px-0.5 select-none ${
                      isMoodDragging
                        ? 'cursor-grabbing'
                        : 'scroll-smooth snap-x snap-mandatory cursor-grab'
                    }`}
                  >
                    {PLAYER_MOODS.map(mood => {
                      const selected = playerMood === mood.id;
                      const previewImg = mood.image || currentStation?.favicon || null;
                      return (
                        <button
                          key={mood.id}
                          type="button"
                          role="radio"
                          aria-checked={selected}
                          onClick={e => {
                            setPlayerMood(mood.id);
                            e.currentTarget.scrollIntoView({
                              behavior: 'smooth',
                              inline: 'center',
                              block: 'nearest'
                            });
                          }}
                          className={`group relative w-[132px] sm:w-[144px] h-16 shrink-0 snap-start rounded-lg overflow-hidden border text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)] ${
                            isMoodDragging ? 'cursor-grabbing' : 'cursor-pointer'
                          } ${
                            selected
                              ? 'border-[var(--primary)] ring-1 ring-[var(--primary)] shadow-[0_0_14px_var(--primary-glow)]'
                              : 'border-[var(--line)] hover:border-[var(--primary-line)]'
                          }`}
                        >
                          {previewImg ? (
                            <img
                              src={previewImg}
                              alt={mood.label}
                              referrerPolicy="no-referrer"
                              className={`absolute inset-0 w-full h-full object-cover transition-transform duration-300 group-hover:scale-105 ${
                                !mood.image ? 'blur-md scale-125 opacity-60' : 'opacity-95'
                              }`}
                            />
                          ) : (
                            <div
                              className="absolute inset-0"
                              style={{ background: mood.swatchGradient }}
                            />
                          )}
                          <div className="absolute inset-0 bg-gradient-to-t from-[#050B18]/90 via-[#050B18]/35 to-transparent" />

                          <div className="relative z-10 h-full p-2 flex flex-col justify-end">
                            <div className="flex items-center justify-between gap-1">
                              <span className="text-[11px] font-bold text-white leading-tight truncate">
                                {mood.label}
                              </span>
                              {selected && (
                                <span className="w-4 h-4 rounded-full bg-[var(--primary)] text-[var(--primary-ink)] flex items-center justify-center shrink-0">
                                  <Check className="w-2.5 h-2.5 stroke-[3]" />
                                </span>
                              )}
                            </div>
                            <span className="text-[9.5px] text-slate-300/85 leading-tight truncate">
                              {mood.vibe}
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Studio Equalizer Stage with 5 Selectable Styles */}
              <div className="relative z-10 mt-3.5 w-[90%] mx-auto min-w-0 rounded-xl bg-[var(--bg)]/55 border border-[var(--line)]/80 p-2 sm:p-2.5 flex flex-col gap-2 overflow-hidden">
                {isPlaying && (
                  <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,var(--primary-soft)_0%,transparent_75%)] opacity-70" />
                )}

                {/* Equalizer Style Switcher Carousel */}
                <div className="relative z-10 flex flex-col gap-1.5 w-full min-w-0">
                  <div className="flex items-center justify-between gap-1.5 min-w-0">
                    <div className="flex items-center gap-1 min-w-0">
                      <span
                        className="text-[10px] font-bold text-[var(--text)] truncate"
                        title={activeEqMeta.description}
                      >
                        {activeEqMeta.label}
                      </span>
                      <span className="hidden sm:inline text-[9.5px] text-[var(--dim)] truncate">
                        · {activeEqMeta.description}
                      </span>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          eqCarouselRef.current?.scrollBy({ left: -144, behavior: 'smooth' });
                        }}
                        className="w-[22px] h-[22px] rounded-full bg-[var(--surface2)]/90 hover:bg-[var(--surface3)] border border-[var(--line)] hover:border-[var(--primary-line)] text-[var(--dim)] hover:text-[var(--primary)] flex items-center justify-center transition-colors cursor-pointer"
                        title={t("Предыдущие стили эквалайзера")}
                        aria-label={t("Прокрутить стили эквалайзера влево")}
                      >
                        <ChevronLeft className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          eqCarouselRef.current?.scrollBy({ left: 144, behavior: 'smooth' });
                        }}
                        className="w-[22px] h-[22px] rounded-full bg-[var(--surface2)]/90 hover:bg-[var(--surface3)] border border-[var(--line)] hover:border-[var(--primary-line)] text-[var(--dim)] hover:text-[var(--primary)] flex items-center justify-center transition-colors cursor-pointer"
                        title={t("Следующие стили эквалайзера")}
                        aria-label={t("Прокрутить стили эквалайзера вправо")}
                      >
                        <ChevronRight className="w-3 h-3" />
                      </button>
                    </div>
                  </div>

                  <div
                    ref={eqCarouselRef}
                    role="radiogroup"
                    aria-label={t("Выбор вида эквалайзера")}
                    {...eqDragHandlers}
                    onWheel={e => {
                      if (eqCarouselRef.current && Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
                        eqCarouselRef.current.scrollLeft += e.deltaY;
                      }
                    }}
                    className={`w-full min-w-0 flex flex-nowrap items-center gap-1 overflow-x-auto no-scrollbar p-[3px] rounded-lg bg-[var(--surface2)]/85 border border-[var(--line)] select-none ${
                      isEqDragging
                        ? 'cursor-grabbing'
                        : 'scroll-smooth snap-x snap-mandatory cursor-grab'
                    }`}
                  >
                    {EQUALIZER_STYLES.map(opt => {
                      const active = eqStyle === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          role="radio"
                          aria-checked={active}
                          onClick={e => {
                            setEqStyle(opt.id);
                            e.currentTarget.scrollIntoView({
                              behavior: 'smooth',
                              inline: 'center',
                              block: 'nearest'
                            });
                          }}
                          title={`${opt.label} — ${opt.description}`}
                          className={`px-2 py-1 rounded-md text-[10px] font-semibold flex items-center gap-1 transition-all whitespace-nowrap shrink-0 snap-start focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)] ${
                            isEqDragging ? 'cursor-grabbing' : 'cursor-grab active:cursor-grabbing'
                          } ${
                            active
                              ? 'bg-[var(--primary)] text-[var(--primary-ink)] shadow-[0_0_10px_var(--primary-glow)]'
                              : 'text-[var(--dim)] hover:text-[var(--text)] hover:bg-[var(--surface3)]/75'
                          }`}
                        >
                          <EqualizerStyleIcon styleId={opt.id} className="w-3 h-3 shrink-0" />
                          <span>{opt.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Equalizer Viewport */}
                <div
                  aria-hidden="true"
                  className={`relative z-10 w-full flex items-center justify-center transition-all duration-200 ${
                    eqStyle === 'aurora' ? 'h-[86px] sm:h-[100px]' : 'h-[58px] sm:h-[72px]'
                  }`}
                >
                  <AudioEqualizer
                    style={eqStyle}
                    audioLevels={audioLevels}
                    status={status}
                    volume={volume}
                    muted={muted}
                    variant="studio"
                    narrow={!isFullView}
                  />
                </div>
              </div>

              {/* Main Transport Controls & Volume */}
              <div className="relative z-10 mt-4 pt-3.5 border-t border-[var(--line)] flex flex-col gap-3.5">
                <div className="flex items-center justify-center gap-4">
                  <button
                    type="button"
                    onClick={prevStation}
                    className="w-11 h-11 rounded-full bg-[var(--surface2)]/90 hover:bg-[var(--surface3)] border border-[var(--line)] hover:border-[var(--primary-line)] text-[var(--text)] flex items-center justify-center transition-all active:scale-95 cursor-pointer"
                    title={prevName ? t(`Предыдущая: ${prevName}`) : t('Предыдущая станция (←)')}
                    aria-label={t("Предыдущая станция")}
                  >
                    <SkipBack className="w-5 h-5 fill-current" />
                  </button>

                  {isError ? (
                    <button
                      type="button"
                      onClick={retryPlayback}
                      className="w-16 h-16 rounded-full bg-rose-500 hover:bg-rose-400 text-white flex items-center justify-center shadow-lg shadow-rose-500/30 transition-all active:scale-95 cursor-pointer"
                      title={t("Повторить попытку подключения")}
                    >
                      <RotateCw className="w-7 h-7" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={togglePlay}
                      className="w-16 h-16 rounded-full bg-[var(--primary)] hover:brightness-110 text-[var(--primary-ink)] flex items-center justify-center shadow-[0_0_26px_var(--primary-glow)] transition-all active:scale-95 cursor-pointer"
                      title={isPlaying ? t('Пауза (Пробел)') : t('Играть (Пробел)')}
                      aria-label={isPlaying ? t('Пауза') : t('Играть')}
                    >
                      {isLoading ? (
                        <Loader2 className="w-7 h-7 animate-spin" />
                      ) : isPlaying ? (
                        <Pause className="w-7 h-7 fill-current stroke-[1.5]" />
                      ) : (
                        <Play className="w-7 h-7 fill-current stroke-[1.5] translate-x-0.5" />
                      )}
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={nextStation}
                    className="w-11 h-11 rounded-full bg-[var(--surface2)]/90 hover:bg-[var(--surface3)] border border-[var(--line)] hover:border-[var(--primary-line)] text-[var(--text)] flex items-center justify-center transition-all active:scale-95 cursor-pointer"
                    title={nextName ? t(`Следующая: ${nextName}`) : t('Следующая станция (→)')}
                    aria-label={t("Следующая станция")}
                  >
                    <SkipForward className="w-5 h-5 fill-current" />
                  </button>
                </div>

                {/* Volume Control Bar */}
                <div className="flex items-center gap-3 px-2 py-1.5 rounded-full bg-[var(--surface2)]/65 border border-[var(--line)]">
                  <button
                    type="button"
                    onClick={toggleMute}
                    className="w-7 h-7 rounded-full flex items-center justify-center text-[var(--dim)] hover:text-[var(--text)] transition-colors shrink-0 cursor-pointer"
                    title={muted ? t('Включить звук (M)') : t('Выключить звук (M)')}
                    aria-label={t("Звук")}
                  >
                    {muted || volume === 0 ? (
                      <VolumeX className="w-4 h-4 text-rose-400" />
                    ) : volume < 0.5 ? (
                      <Volume1 className="w-4 h-4" />
                    ) : (
                      <Volume2 className="w-4 h-4" />
                    )}
                  </button>

                  <input
                    type="range"
                    min="0"
                    max="1"
                    step="0.01"
                    value={muted ? 0 : volume}
                    onChange={e => setVolume(parseFloat(e.target.value))}
                    style={{
                      background: `linear-gradient(to right, var(--primary) 0%, var(--primary) ${(muted ? 0 : volume) * 100}%, var(--surface3) ${(muted ? 0 : volume) * 100}%, var(--surface3) 100%)`
                    }}
                    className="flex-1 h-1.5 rounded-full appearance-none cursor-pointer"
                    aria-label={t("Громкость")}
                  />

                  <span className="text-[11px] font-mono text-[var(--dim)] tabular-nums w-9 text-right shrink-0 pr-1">
                    {muted ? '0%' : `${Math.round(volume * 100)}%`}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* RIGHT / SECONDARY COLUMN: Live Track Card, Discovery Switcher (Similar / Queue), Window Controls */}
          <div className="flex flex-col gap-3.5 min-w-0">
            {/* Currently Playing Track Card */}
            <div className="rounded-2xl bg-[var(--surface)]/80 backdrop-blur-xl border border-[var(--line)] shadow-sm p-4 flex flex-col gap-2.5">
              <div className="flex items-center justify-between gap-2 text-[10px] uppercase font-bold tracking-wider text-[var(--dim)]">
                <span className="flex items-center gap-1.5 min-w-0">
                  <span
                    className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                      track && isPlaying ? 'bg-[var(--primary)] animate-pulse' : 'bg-[var(--dim)]/50'
                    }`}
                  />
                  <span>{t("Сейчас в эфире")}</span>
                </span>

                <div className="flex items-center gap-2.5 normal-case shrink-0">
                  {authUser && (
                    <button
                      type="button"
                      onClick={signOutUser}
                      className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--dim)] hover:text-[var(--text)] transition-colors cursor-pointer"
                      title={t(`Выйти (${authUser.email || authUser.displayName || 'Google'})`)}
                    >
                      <span className="max-w-[90px] truncate">
                        {authUser.displayName?.split(' ')[0] || t('Аккаунт')}
                      </span>
                      <LogOut className="w-3 h-3 shrink-0" />
                    </button>
                  )}

                  {track && (
                    <button
                      type="button"
                      onClick={handleCopyTrack}
                      className="text-[var(--primary)] hover:underline flex items-center gap-1 font-semibold text-xs cursor-pointer"
                      title={t("Скопировать название трека")}
                    >
                      <Copy className="w-3 h-3" />
                      <span>{t("Копировать")}</span>
                    </button>
                  )}
                </div>
              </div>

              {track ? (
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0 flex-1 cursor-pointer group" onClick={handleCopyTrack}>
                    <p className="text-sm sm:text-base font-bold text-[var(--text)] group-hover:text-[var(--primary)] transition-colors truncate">
                      {track.title}
                    </p>
                    <p className="text-xs text-[var(--dim)] truncate mt-0.5">{track.artist}</p>
                  </div>

                  {hasDetectedSong && (
                    <button
                      type="button"
                      onClick={handleToggleTrackLike}
                      disabled={likingTrack}
                      aria-pressed={isTrackLiked}
                      title={
                        authUser
                          ? isTrackLiked
                            ? t('Убрать лайк из базы данных')
                            : t('Поставить лайк и сохранить в базу данных')
                          : t('Войти через Google и поставить лайк треку')
                      }
                      className={`h-9 px-3 rounded-full border flex items-center gap-1.5 text-xs font-semibold transition-all shrink-0 cursor-pointer disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)] ${
                        isTrackLiked
                          ? 'bg-rose-500/15 text-rose-400 border-rose-400/45 shadow-[0_0_16px_rgba(244,63,94,0.22)]'
                          : 'bg-[var(--surface2)]/85 hover:bg-rose-500/10 text-[var(--dim)] hover:text-rose-400 border-[var(--line)] hover:border-rose-400/40'
                      }`}
                    >
                      {likingTrack ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                      ) : (
                        <Heart className={`w-3.5 h-3.5 shrink-0 ${isTrackLiked ? 'fill-current' : ''}`} />
                      )}
                      <span>{isTrackLiked ? t('Нравится') : t('Лайк')}</span>
                      {trackAggregate && trackAggregate.likesCount > 0 && (
                        <span className="font-mono text-[11px] tabular-nums opacity-90">
                          {trackAggregate.likesCount}
                        </span>
                      )}
                    </button>
                  )}
                </div>
              ) : (
                <p className="text-xs text-[var(--dim)] leading-relaxed">
                  {isPlaying
                    ? t('Ожидание названия трека из потока...')
                    : t('Нажмите воспроизведение, чтобы услышать прямой эфир')}
                </p>
              )}

              {trackAiInfo && (
                <div className="text-[11px] text-[var(--dim)] leading-relaxed pt-1 border-t border-[var(--line)]/50">
                  {trackAiInfo.summary && <p className="line-clamp-3">{trackAiInfo.summary}</p>}
                  {(trackAiInfo.album || trackAiInfo.year || trackAiInfo.genre) && (
                    <div className="flex flex-wrap items-center gap-1.5 mt-1 text-[10.5px] font-mono text-[var(--dim)]/85">
                      {[trackAiInfo.album, trackAiInfo.year, trackAiInfo.genre].filter(Boolean).join(' · ')}
                    </div>
                  )}
                </div>
              )}

              {track && (
                <div className="flex items-center gap-3 pt-2 border-t border-[var(--line)]/70 text-[11px] font-medium">
                  <a
                    href={`https://www.youtube.com/results?search_query=${encodeURIComponent(
                      `${track.artist} ${track.title}`
                    )}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[var(--dim)] hover:text-[var(--primary)] flex items-center gap-1 transition-colors"
                  >
                    <Search className="w-3 h-3" />
                    <span>YouTube</span>
                  </a>
                  <span className="text-[var(--dim)]/40">·</span>
                  <a
                    href={`https://open.spotify.com/search/${encodeURIComponent(
                      `${track.artist} ${track.title}`
                    )}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[var(--dim)] hover:text-[var(--primary)] flex items-center gap-1 transition-colors"
                  >
                    <ExternalLink className="w-3 h-3" />
                    <span>Spotify</span>
                  </a>
                  <span className="text-[var(--dim)]/40">·</span>
                  <a
                    href={`https://music.yandex.ru/search?text=${encodeURIComponent(
                      `${track.artist} ${track.title}`
                    )}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[var(--dim)] hover:text-[var(--primary)] flex items-center gap-1 transition-colors"
                  >
                    <ExternalLink className="w-3 h-3" />
                    <span>{t("Яндекс")}</span>
                  </a>
                </div>
              )}
            </div>

            {/* Similar Stations / Active Queue Switcher */}
            <div className="rounded-2xl bg-[var(--surface)]/80 backdrop-blur-xl border border-[var(--line)] shadow-sm p-4 flex flex-col gap-3 min-w-0">
              <div className="flex items-center justify-between gap-2">
                <div className="inline-flex items-center p-0.5 rounded-full bg-[var(--surface2)] border border-[var(--line)]">
                  <button
                    type="button"
                    onClick={() => setDiscoveryTab('similar')}
                    className={`px-3 py-1 rounded-full text-[11px] font-bold flex items-center gap-1 transition-all cursor-pointer ${
                      discoveryTab === 'similar'
                        ? 'bg-[var(--primary)] text-[var(--primary-ink)] shadow-sm'
                        : 'text-[var(--dim)] hover:text-[var(--text)]'
                    }`}
                  >
                    <Sparkles className="w-3 h-3" />
                    <span>{t("Похожие")}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setDiscoveryTab('queue')}
                    className={`px-3 py-1 rounded-full text-[11px] font-bold flex items-center gap-1 transition-all cursor-pointer ${
                      discoveryTab === 'queue'
                        ? 'bg-[var(--primary)] text-[var(--primary-ink)] shadow-sm'
                        : 'text-[var(--dim)] hover:text-[var(--text)]'
                    }`}
                  >
                    <ListMusic className="w-3 h-3" />
                    <span>{t("Очередь")}</span>
                  </button>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-xs font-mono font-bold text-[var(--dim)] tabular-nums">
                    {discoveryList.length}
                  </span>

                  <button
                    type="button"
                    onClick={() => {
                      if (discoveryTab === 'similar') {
                        fetchSimilarStations(true);
                      } else {
                        refreshQueueStations();
                      }
                    }}
                    disabled={discoveryTab === 'similar' ? loadingSimilar : loadingQueue}
                    className="h-7 px-2.5 rounded-full bg-[var(--surface2)] hover:bg-[var(--primary)] text-[var(--dim)] hover:text-[var(--primary-ink)] border border-[var(--line)] hover:border-[var(--primary)] flex items-center gap-1 text-[11px] font-semibold transition-all cursor-pointer disabled:opacity-60 disabled:cursor-wait"
                    title={
                      discoveryTab === 'similar'
                        ? t('Обновить список похожих станций')
                        : t('Обновить список очереди')
                    }
                    aria-label={
                      discoveryTab === 'similar'
                        ? t('Обновить список похожих')
                        : t('Обновить список очереди')
                    }
                  >
                    <RefreshCw
                      className={`w-3 h-3 ${
                        (discoveryTab === 'similar' ? loadingSimilar : loadingQueue) ? 'animate-spin' : ''
                      }`}
                    />
                    <span className="hidden sm:inline">{t("Обновить")}</span>
                  </button>
                </div>
              </div>

              {discoveryList.length === 0 ? (
                <div className="py-6 text-center text-xs text-[var(--dim)]">
                  {discoveryTab === 'similar' && loadingSimilar
                    ? t('Подбор похожих живых потоков...')
                    : t('Список станций пуст')}
                </div>
              ) : isFullView ? (
                <div
                  className={`grid grid-cols-1 gap-2 overflow-y-auto pr-0.5 station-scroll-container ${
                    isDetached ? 'max-h-[210px]' : 'sm:grid-cols-2 max-h-[290px]'
                  }`}
                >
                  {discoveryList.slice(0, isDetached ? 6 : 12).map(st => {
                    const isCurrent = currentStation?.url === st.url;
                    const stPlaying = isCurrent && isPlaying;
                    return (
                      <button
                        type="button"
                        key={st.id || st.url}
                        onClick={() => playStation(st)}
                        className={`flex items-center gap-2.5 p-2 rounded-xl border text-left transition-all cursor-pointer group ${
                          isCurrent
                            ? 'bg-[var(--surface2)] border-[var(--primary-line)] shadow-[0_0_16px_var(--primary-glow)]'
                            : 'bg-[var(--surface2)]/55 hover:bg-[var(--surface2)] border-[var(--line)] hover:border-[var(--primary)]/40'
                        }`}
                      >
                        <div className="relative w-10 h-10 rounded-lg bg-[var(--surface3)] overflow-hidden shrink-0 flex items-center justify-center font-bold text-sm text-[var(--dim)]">
                          {st.favicon ? (
                            <img
                              src={st.favicon}
                              alt={st.name}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover"
                              onError={e => {
                                (e.target as HTMLElement).style.display = 'none';
                              }}
                            />
                          ) : (
                            <span>{st.name.charAt(0).toUpperCase()}</span>
                          )}
                          {stPlaying && (
                            <div className="absolute inset-0 bg-black/45 flex items-end justify-center gap-0.5 pb-1">
                              <div className="w-1 bg-[var(--primary)] rounded-full animate-eq-1" />
                              <div className="w-1 bg-[var(--primary)] rounded-full animate-eq-2" />
                              <div className="w-1 bg-[var(--primary)] rounded-full animate-eq-3" />
                            </div>
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1 min-w-0">
                            <span
                              className={`text-xs font-bold truncate ${
                                isCurrent
                                  ? 'text-[var(--primary)]'
                                  : 'text-[var(--text)] group-hover:text-[var(--primary)]'
                              }`}
                            >
                              {st.name}
                            </span>
                            {st.country && (
                              <span className="text-[11px] shrink-0">{getCountryFlag(st.country)}</span>
                            )}
                          </div>
                          <div className="text-[10.5px] text-[var(--dim)] truncate">
                            {stationGenre(st, isEn) || t('Прямой эфир')}
                            {st.bitrate > 0 ? ` · ${st.bitrate} ${t('кбит/с')}` : ''}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="w-full min-w-0 flex items-start gap-2.5 overflow-x-auto pb-1.5 no-scrollbar">
                  {discoveryList.slice(0, 14).map(st => {
                    const isCurrent = currentStation?.url === st.url;
                    return (
                      <div
                        key={st.id || st.url}
                        onClick={() => playStation(st)}
                        className="w-[104px] shrink-0 flex flex-col gap-1 text-left cursor-pointer group"
                        title={st.name}
                      >
                        <div
                          className={`relative w-[104px] h-[72px] rounded-xl bg-[var(--surface2)] overflow-hidden flex items-center justify-center font-bold text-xl text-[var(--dim)] border transition-all shadow-sm ${
                            isCurrent
                              ? 'border-[var(--primary)] ring-2 ring-[var(--primary-glow)]'
                              : 'border-[var(--line)] group-hover:border-[var(--primary)]'
                          }`}
                        >
                          {st.favicon ? (
                            <img
                              src={st.favicon}
                              alt={st.name}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover transition-transform group-hover:scale-105"
                              onError={e => {
                                (e.target as HTMLElement).style.display = 'none';
                              }}
                            />
                          ) : (
                            <span className="text-xl font-black text-[var(--dim)] opacity-70">
                              {st.name.charAt(0).toUpperCase()}
                            </span>
                          )}
                          {isCurrent && isPlaying && (
                            <div className="absolute inset-0 bg-black/40 backdrop-blur-[1px] flex items-end justify-center gap-0.5 pb-2">
                              <div className="w-1 bg-[var(--primary)] rounded-full animate-eq-1" />
                              <div className="w-1 bg-[var(--primary)] rounded-full animate-eq-2" />
                              <div className="w-1 bg-[var(--primary)] rounded-full animate-eq-3" />
                            </div>
                          )}
                        </div>
                        <div
                          className={`text-[11px] font-semibold truncate leading-tight mt-0.5 ${
                            isCurrent ? 'text-[var(--primary)]' : 'text-[var(--text)] group-hover:text-[var(--primary)]'
                          }`}
                        >
                          {st.name}
                        </div>
                        <div className="text-[10px] text-[var(--dim)] truncate leading-tight">
                          {stationGenre(st, isEn) || t('Прямой эфир')}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Floating Bubble & PiP Window Controls */}
            <div className="flex items-center justify-between gap-2 pt-1">
              <button
                type="button"
                onClick={async () => {
                  if (isDetached) {
                    // Уже в отдельном окне — превращаем его в маленький пузырь.
                    togglePipBubble(true);
                  } else {
                    // Сразу маленькое системное окно поверх других приложений;
                    // если браузер не поддерживает — фолбэк в пузырь на странице.
                    const opened = await openPictureInPicture({ bubble: true });
                    if (!opened) {
                      setIsCollapsedToBubble(true);
                    }
                  }
                }}
                className="flex-1 h-9 px-3.5 text-xs font-semibold rounded-full bg-[var(--surface)]/90 hover:bg-[var(--surface2)] text-[var(--dim)] hover:text-[var(--text)] border border-[var(--line)] hover:border-[var(--primary-line)] flex items-center justify-center gap-1.5 transition-all cursor-pointer"
                title={t("Свернуть плеер в плавающий пузырь на странице (ПКМ по пузырю разворачивает)")}
              >
                <Minimize2 className="w-3.5 h-3.5" />
                <span>{t("Свернуть в пузырь")}</span>
              </button>

              {isDetached ? (
                <button
                  type="button"
                  onClick={restorePictureInPicture}
                  className="h-9 px-4 text-xs font-bold rounded-full bg-[var(--primary)] hover:brightness-105 active:scale-95 text-[var(--primary-ink)] flex items-center justify-center gap-1.5 transition-all shadow-[0_0_18px_var(--primary-glow)] cursor-pointer"
                  title={t("Вернуть плеер обратно в основное окно")}
                  aria-label={t("Обратно в окно")}
                >
                  <CornerUpLeft className="w-3.5 h-3.5 stroke-[2.5]" />
                  <span>{t("Обратно в окно")}</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => openPictureInPicture()}
                  className="h-9 px-4 text-xs font-bold rounded-full bg-[var(--primary)] hover:brightness-110 active:scale-95 text-[var(--primary-ink)] flex items-center justify-center gap-1.5 transition-all shadow-[0_0_18px_var(--primary-glow)] cursor-pointer"
                  title={t("Вынести плеер в системное окно поверх других приложений")}
                  aria-label={t("В окно PiP")}
                >
                  <ExternalLink className="w-3.5 h-3.5 stroke-[2.5]" />
                  <span>{t("В окно PiP")}</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
