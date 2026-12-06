import { useLoopingCarousel } from '../hooks/useLoopingCarousel';
import { useStationDetails } from '../context/StationDetailsContext';
import STYLE_LINKS from '../data/styleLinks.json';
import { reconcileFeaturedStyleOrder } from '../utils/featuredStyleOrder';
import STYLE_ARTWORK from '../data/styleArtwork.json';
import { useI18n } from '../i18n';
import { translate } from '../i18n/core';
/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState, useCallback, useRef } from 'react';
import {
  Play,
  Pause,
  Loader2,
  Star,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  X,
  RefreshCw,
  ArrowRightToLine,
  ExternalLink
} from 'lucide-react';
import { BUILTIN_STATIONS, getCountryFlag } from '../data/builtinStations';
import { localizeCountryName } from '../utils/localize';
import { fetchVerifiedStationsByGenre, isHttpsUrl } from '../services/radioApi';
import { useRadio } from '../context/RadioContext';
import { Station } from '../types';
import { GenreIcon } from './GenreIcon';
import { useStationSlugMap, getStationSeoHref, getStationPlayHref, getSafeHomepageUrl } from '../utils/stationSlug';


interface FeaturedStationsProps {
  onSeeAll: () => void;
}

interface FeaturedStyleConfig {
  id: string;
  tag: string;
  label: string;
  subGenre: string;
  image: string;
  fallbackGradient: string;
  fallbackRegex: RegExp;
  strictFallback?: boolean;
}

const STYLE_POOL: FeaturedStyleConfig[] = [
  {
    id: 'featured-rock',
    tag: 'rock',
    label: 'Rock Vibes',
    subGenre: translate('Рок'),
    image: STYLE_ARTWORK['rock'],
    fallbackGradient: 'from-indigo-900 via-blue-950 to-slate-950',
    fallbackRegex: /(rock|рок|инди|альтернатива)/i
  },
  {
    id: 'featured-chill',
    tag: 'chillout',
    label: 'Chill Zone',
    subGenre: translate('Чиллаут'),
    image: STYLE_ARTWORK['chillout'],
    fallbackGradient: 'from-amber-900/80 via-rose-950 to-slate-950',
    fallbackRegex: /(эмбиент|чиллаут|лаунж|даунтемпо|lo-fi)/i
  },
  {
    id: 'featured-electronic',
    tag: 'electronic',
    label: 'Electronic Dreams',
    subGenre: translate('Электроника'),
    image: STYLE_ARTWORK['electronic'],
    fallbackGradient: 'from-cyan-900 via-fuchsia-950 to-slate-950',
    fallbackRegex: /(электроника|синтвейв|idm|ретровейв)/i
  },
  {
    id: 'featured-jazz',
    tag: 'jazz',
    label: 'Jazz Lounge',
    subGenre: translate('Джаз'),
    image: STYLE_ARTWORK['jazz'],
    fallbackGradient: 'from-amber-950 via-stone-900 to-slate-950',
    fallbackRegex: /(джаз|блюз|свинг|лаунж|соул)/i
  },
  {
    id: 'featured-synthwave',
    tag: 'synthwave',
    label: 'Neon Synthwave',
    subGenre: translate('Синтвейв'),
    image: STYLE_ARTWORK['synthwave'],
    fallbackGradient: 'from-fuchsia-950 via-violet-950 to-slate-950',
    fallbackRegex: /(синтвейв|ретровейв|darksynth|электроника)/i
  },
  {
    id: 'featured-lofi',
    tag: 'lofi',
    label: 'Lo-Fi Beats',
    subGenre: 'Lo-Fi',
    image: STYLE_ARTWORK['lofi'],
    fallbackGradient: 'from-indigo-950 via-purple-950 to-slate-950',
    fallbackRegex: /(lo-fi|чиллаут|эмбиент|даунтемпо)/i
  },
  {
    id: 'featured-ambient',
    tag: 'ambient',
    label: 'Ambient Space',
    subGenre: translate('Эмбиент'),
    image: STYLE_ARTWORK['ambient'],
    fallbackGradient: 'from-teal-950 via-slate-900 to-slate-950',
    fallbackRegex: /(эмбиент|спейс|для сна|дрон)/i
  },
  {
    id: 'featured-house',
    tag: 'house',
    label: 'Deep House',
    subGenre: translate('Хаус'),
    image: STYLE_ARTWORK['house'],
    fallbackGradient: 'from-sky-950 via-blue-950 to-slate-950',
    fallbackRegex: /(электроника|idm|синтвейв)/i
  },
  {
    id: 'featured-techno',
    tag: 'techno',
    label: 'Techno Pulse',
    subGenre: translate('Техно'),
    image: STYLE_ARTWORK['techno'],
    fallbackGradient: 'from-slate-900 via-cyan-950 to-black',
    fallbackRegex: /(электроника|idm|darksynth)/i
  },
  {
    id: 'featured-pop',
    tag: 'pop',
    label: 'Pop Hits',
    subGenre: translate('Поп-хиты'),
    image: STYLE_ARTWORK['pop'],
    fallbackGradient: 'from-rose-950 via-indigo-950 to-slate-950',
    fallbackRegex: /(инди|эклектика|рок)/i
  },
  {
    id: 'featured-classical',
    tag: 'classical',
    label: 'Classic Symphony',
    subGenre: translate('Классика'),
    image: STYLE_ARTWORK['classical'],
    fallbackGradient: 'from-amber-950 via-slate-900 to-black',
    fallbackRegex: /(классика|симфони|опера|акустика)/i
  },
  {
    id: 'featured-blues',
    tag: 'blues',
    label: 'Midnight Blues',
    subGenre: translate('Блюз'),
    image: STYLE_ARTWORK['blues'],
    fallbackGradient: 'from-blue-950 via-slate-950 to-black',
    fallbackRegex: /(блюз|джаз|соул)/i
  },
  {
    id: 'featured-funk',
    tag: 'funk',
    label: 'Funk & Groove',
    subGenre: translate('Фанк'),
    image: STYLE_ARTWORK['funk'],
    fallbackGradient: 'from-purple-950 via-amber-950 to-slate-950',
    fallbackRegex: /(джаз|соул|даунтемпо|лаунж)/i
  },
  {
    id: 'featured-reggae',
    tag: 'reggae',
    label: 'Reggae Sun',
    subGenre: translate('Регги'),
    image: STYLE_ARTWORK['reggae'],
    fallbackGradient: 'from-emerald-950 via-amber-950 to-slate-950',
    fallbackRegex: /(лаунж|чиллаут|мировая)/i
  },
  {
    id: 'featured-hiphop',
    tag: 'hip hop',
    label: 'Hip-Hop Flow',
    subGenre: translate('Хип-хоп'),
    image: STYLE_ARTWORK['hip-hop'],
    fallbackGradient: 'from-rose-950 via-slate-950 to-black',
    fallbackRegex: /(чилл-хоп|битс|lo-fi)/i
  },
  {
    id: 'featured-indie',
    tag: 'indie',
    label: 'Indie Waves',
    subGenre: translate('Инди'),
    image: STYLE_ARTWORK['indie'],
    fallbackGradient: 'from-teal-950 via-indigo-950 to-slate-950',
    fallbackRegex: /(инди|альтернатива|рок)/i
  },
  {
    id: 'featured-oldies',
    tag: 'oldies',
    label: 'Retro Gold',
    subGenre: translate('Ретро'),
    image: STYLE_ARTWORK['oldies'],
    fallbackGradient: 'from-stone-900 via-amber-950 to-slate-950',
    fallbackRegex: /(60s|70s|80s|классический рок)/i
  },
  {
    id: 'featured-metal',
    tag: 'metal',
    label: 'Heavy Metal',
    subGenre: translate('Метал'),
    image: STYLE_ARTWORK['metal'],
    fallbackGradient: 'from-red-950 via-zinc-950 to-black',
    fallbackRegex: /(рок|пост-панк|darksynth)/i
  },
  {
    id: 'featured-dance',
    tag: 'dance',
    label: 'Dance',
    subGenre: 'Танцевальная',
    image: STYLE_ARTWORK['dance'],
    fallbackGradient: 'from-indigo-950 via-violet-950 to-slate-950',
    fallbackRegex: /(dance|танцев)/i,
    strictFallback: true
  },
  {
    id: 'featured-trance',
    tag: 'trance',
    label: 'Trance',
    subGenre: 'Транс',
    image: STYLE_ARTWORK['trance'],
    fallbackGradient: 'from-indigo-950 via-violet-950 to-slate-950',
    fallbackRegex: /(trance|транс)/i,
    strictFallback: true
  },
  {
    id: 'featured-drum-and-bass',
    tag: 'drum and bass',
    label: 'Drum and Bass',
    subGenre: 'Драм-н-бейс',
    image: STYLE_ARTWORK['drum and bass'],
    fallbackGradient: 'from-indigo-950 via-violet-950 to-slate-950',
    fallbackRegex: /(drum.?and.?bass|drum.?n.?bass|dnb|драм)/i,
    strictFallback: true
  },
  {
    id: 'featured-soul',
    tag: 'soul',
    label: 'Soul & R&B',
    subGenre: 'Соул и R&B',
    image: STYLE_ARTWORK['soul'],
    fallbackGradient: 'from-indigo-950 via-violet-950 to-slate-950',
    fallbackRegex: /(soul|r&b|соул)/i,
    strictFallback: true
  },
  {
    id: 'featured-country',
    tag: 'country',
    label: 'Country',
    subGenre: 'Кантри',
    image: STYLE_ARTWORK['country'],
    fallbackGradient: 'from-indigo-950 via-violet-950 to-slate-950',
    fallbackRegex: /(country|кантри)/i,
    strictFallback: true
  },
  {
    id: 'featured-latin',
    tag: 'latin',
    label: 'Latin',
    subGenre: 'Латина',
    image: STYLE_ARTWORK['latin'],
    fallbackGradient: 'from-indigo-950 via-violet-950 to-slate-950',
    fallbackRegex: /(latin|латин)/i,
    strictFallback: true
  },
  {
    id: 'featured-lounge',
    tag: 'lounge',
    label: 'Lounge & Downtempo',
    subGenre: 'Лаунж и даунтемпо',
    image: STYLE_ARTWORK['lounge'],
    fallbackGradient: 'from-indigo-950 via-violet-950 to-slate-950',
    fallbackRegex: /(lounge|downtempo|лаунж|даунтемпо)/i,
    strictFallback: true
  },
  {
    id: 'featured-alternative',
    tag: 'alternative',
    label: 'Alternative',
    subGenre: 'Альтернатива',
    image: STYLE_ARTWORK['alternative'],
    fallbackGradient: 'from-indigo-950 via-violet-950 to-slate-950',
    fallbackRegex: /(alternative|альтернатив)/i,
    strictFallback: true
  },
  {
    id: 'featured-disco',
    tag: 'disco',
    label: 'Disco',
    subGenre: 'Диско',
    image: STYLE_ARTWORK['disco'],
    fallbackGradient: 'from-indigo-950 via-violet-950 to-slate-950',
    fallbackRegex: /(disco|диско)/i,
    strictFallback: true
  },
  {
    id: 'featured-folk',
    tag: 'folk',
    label: 'Folk & Acoustic',
    subGenre: 'Фолк и акустика',
    image: STYLE_ARTWORK['folk'],
    fallbackGradient: 'from-indigo-950 via-violet-950 to-slate-950',
    fallbackRegex: /(folk|acoustic|фолк|акустик)/i,
    strictFallback: true
  },
  {
    id: 'featured-world-music',
    tag: 'world music',
    label: 'World Music',
    subGenre: 'Мировая музыка',
    image: STYLE_ARTWORK['world music'],
    fallbackGradient: 'from-indigo-950 via-violet-950 to-slate-950',
    fallbackRegex: /(world|этни|народн)/i,
    strictFallback: true
  },
  {
    id: 'featured-news',
    tag: 'news',
    label: 'News & Talk',
    subGenre: 'Новости и ток-радио',
    image: STYLE_ARTWORK['news'],
    fallbackGradient: 'from-indigo-950 via-violet-950 to-slate-950',
    fallbackRegex: /(news|talk|новост|разговор)/i,
    strictFallback: true
  },
  {
    id: 'featured-dubstep',
    tag: 'dubstep',
    label: 'Dubstep & Trap',
    subGenre: 'Дабстеп и трэп',
    image: STYLE_ARTWORK['dubstep'],
    fallbackGradient: 'from-indigo-950 via-violet-950 to-slate-950',
    fallbackRegex: /(dubstep|trap|дабстеп|трэп)/i,
    strictFallback: true
  },
  {
    id: 'featured-romantic',
    tag: 'romantic',
    label: 'Romantic & Ballads',
    subGenre: 'Романтика и баллады',
    image: STYLE_ARTWORK['romantic'],
    fallbackGradient: 'from-indigo-950 via-violet-950 to-slate-950',
    fallbackRegex: /(romantic|ballad|романти|баллад)/i,
    strictFallback: true
  },
  {
    id: 'featured-psychedelic',
    tag: 'psychedelic',
    label: 'Psychedelic',
    subGenre: 'Психоделик',
    image: STYLE_ARTWORK['psychedelic'],
    fallbackGradient: 'from-indigo-950 via-violet-950 to-slate-950',
    fallbackRegex: /(psychedelic|психодел)/i,
    strictFallback: true
  },
  {
    id: 'featured-sports',
    tag: 'sports',
    label: 'Sports Radio',
    subGenre: 'Спорт',
    image: STYLE_ARTWORK['sports'],
    fallbackGradient: 'from-indigo-950 via-violet-950 to-slate-950',
    fallbackRegex: /(sports?|спорт)/i,
    strictFallback: true
  },
  {
    id: 'featured-christian',
    tag: 'christian',
    label: 'Spiritual & Gospel',
    subGenre: 'Духовная и госпел',
    image: STYLE_ARTWORK['christian'],
    fallbackGradient: 'from-indigo-950 via-violet-950 to-slate-950',
    fallbackRegex: /(christian|gospel|христиан|госпел|духовн)/i,
    strictFallback: true
  }
];

const STYLES_ORDER_STORAGE_KEY = 'float_featured_styles_order_v2';

function getFallbackStations(style: FeaturedStyleConfig): Station[] {
  const httpsBuiltins = BUILTIN_STATIONS.filter(s => isHttpsUrl(s.url));
  const matched = httpsBuiltins.filter(s => style.fallbackRegex.test(s.genre));
  if (style.strictFallback || matched.length >= 4) {
    return matched.slice(0, TARGET_STATIONS_PER_STYLE);
  }
  const rest = httpsBuiltins.filter(s => !matched.includes(s));
  return [...matched, ...rest].slice(0, Math.min(6, httpsBuiltins.length));
}

function getNormalizedCountryCode(code?: string): string | null {
  if (!code) return null;
  const upper = code.trim().toUpperCase();
  const mapped = upper === 'UK' ? 'GB' : upper;
  if (!/^[A-Z]{2}$/.test(mapped)) return null;
  return mapped.toLowerCase();
}

function loadInitialStyleOrder(): FeaturedStyleConfig[] {
  try {
    const raw = localStorage.getItem(STYLES_ORDER_STORAGE_KEY);
    if (raw) {
      return reconcileFeaturedStyleOrder(STYLE_POOL, JSON.parse(raw));
    }
  } catch {
    // ignore storage errors
  }
  return [...STYLE_POOL];
}

interface StyleDiagnosticsState {
  stations: Station[];
  isChecking: boolean;
  testedCount: number;
  completed: boolean;
  nextOffset: number;
}

const TARGET_STATIONS_PER_STYLE = 10;

// Module-level cache so switching views preserves order & verified stations
let styleOrderCache: FeaturedStyleConfig[] | null = null;
const styleDiagnosticsCache = new Map<string, StyleDiagnosticsState>();

export const FeaturedStations: React.FC<FeaturedStationsProps> = ({ onSeeAll }) => {
  useStationSlugMap();

  const { t, isEn, lang } = useI18n();
  const { open: openStationDetails } = useStationDetails();
  const {
    currentStation,
    status,
    playStation,
    setActiveQueue,
    showToast,
    toggleFavorite,
    isFavorite
  } = useRadio();

  const [orderedStyles, setOrderedStyles] = useState<FeaturedStyleConfig[]>(() => {
    if (!styleOrderCache) {
      styleOrderCache = loadInitialStyleOrder();
    }
    return styleOrderCache;
  });

  const [styleStates, setStyleStates] = useState<Record<string, StyleDiagnosticsState>>(() => {
    const initial: Record<string, StyleDiagnosticsState> = {};
    const list = styleOrderCache || loadInitialStyleOrder();
    for (const item of list) {
      const cached = styleDiagnosticsCache.get(item.id);
      if (cached) {
        initial[item.id] = cached;
      }
    }
    return initial;
  });

  const [expandedStyleId, setExpandedStyleId] = useState<string | null>(null);
  const [isGrabbing, setIsGrabbing] = useState(false);
  const [artworkReady, setArtworkReady] = useState<Set<string>>(() => new Set());

  const { ref: carouselRef, normalize: normalizeCarousel } = useLoopingCarousel(orderedStyles.map(style => style.id).join('|'));
  const cardRefs = useRef<Map<string, HTMLDivElement>>(new Map());
  const controllersRef = useRef<Map<string, AbortController>>(new Map());
  const startedStylesRef = useRef<Set<string>>(new Set(styleDiagnosticsCache.keys()));

  // Mouse drag-to-scroll state
  const dragStateRef = useRef<{
    isDown: boolean;
    startX: number;
    lastX: number;
    scrollLeft: number;
    didDrag: boolean;
  }>({
    isDown: false,
    startX: 0,
    lastX: 0,
    scrollLeft: 0,
    didDrag: false
  });

  const runDiagnosticsForStyle = useCallback(
    (
      style: FeaturedStyleConfig,
      opts?: { startOffset?: number; excludeUrls?: string[]; isRefresh?: boolean }
    ) => {
      startedStylesRef.current.add(style.id);

      const existingCtrl = controllersRef.current.get(style.id);
      if (existingCtrl) {
        existingCtrl.abort();
      }
      const controller = new AbortController();
      controllersRef.current.set(style.id, controller);

      const fallbackCandidates = getFallbackStations(style);

      const updateState = (next: StyleDiagnosticsState) => {
        styleDiagnosticsCache.set(style.id, next);
        setStyleStates(prev => ({
          ...prev,
          [style.id]: next
        }));
      };

      const existingStations = styleDiagnosticsCache.get(style.id)?.stations;
      updateState({
        stations:
          existingStations && existingStations.length > 0
            ? existingStations
            : fallbackCandidates,
        isChecking: true,
        testedCount: 0,
        completed: false,
        nextOffset: opts?.startOffset || 0
      });

      fetchVerifiedStationsByGenre(
        style.tag,
        TARGET_STATIONS_PER_STYLE,
        fallbackCandidates,
        (verified, testedCount, nextOffset) => {
          if (controller.signal.aborted) return;
          if (verified.length === 0) return;
          updateState({
            stations: verified,
            isChecking: verified.length < TARGET_STATIONS_PER_STYLE,
            testedCount,
            completed: verified.length >= TARGET_STATIONS_PER_STYLE,
            nextOffset
          });
        },
        controller.signal,
        {
          startOffset: opts?.startOffset || 0,
          excludeUrls: opts?.excludeUrls || []
        }
      )
        .then(res => {
          if (controller.signal.aborted) return;
          const resolved =
            res.stations.length > 0
              ? res.stations
              : fallbackCandidates.slice(0, TARGET_STATIONS_PER_STYLE);
          updateState({
            stations: resolved,
            isChecking: false,
            testedCount: Math.max(
              resolved.length,
              styleDiagnosticsCache.get(style.id)?.testedCount || 0
            ),
            completed: true,
            nextOffset: res.nextOffset
          });
          if (opts?.isRefresh) {
            showToast(t(`Список «${style.label}» обновлён (${resolved.length} станций)`));
          }
        })
        .catch(() => {
          if (controller.signal.aborted) return;
          const fallback = fallbackCandidates.slice(0, TARGET_STATIONS_PER_STYLE);
          updateState({
            stations: fallback,
            isChecking: false,
            testedCount: fallback.length,
            completed: true,
            nextOffset: 0
          });
        });
    },
    [showToast]
  );

  // Leaving the catalogue must not leave genre diagnostics running in the background.
  useEffect(() => () => {
    controllersRef.current.forEach((controller, id) => {
      controller.abort();
      if (styleDiagnosticsCache.get(id)?.isChecking) styleDiagnosticsCache.delete(id);
    });
    controllersRef.current.clear();
  }, []);

  // Sync order to cache + localStorage
  useEffect(() => {
    styleOrderCache = orderedStyles;
    try {
      localStorage.setItem(STYLES_ORDER_STORAGE_KEY, JSON.stringify(orderedStyles.map(s => s.id)));
    } catch {
      // ignore
    }
  }, [orderedStyles]);

  // Viewport-aware artwork and diagnostics; no timer wave over all 35 genres.
  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') {
      setArtworkReady(new Set(orderedStyles.slice(0, 4).flatMap(s => [0,1,2].map(i => `${i}-${s.id}`))));
      return; // Explicit card/list actions still run diagnostics.
    }
    const art = new IntersectionObserver(entries => {
      const keys = entries.filter(e => e.isIntersecting).map(e => (e.target as HTMLElement).dataset.artworkKey!);
      if (keys.length) setArtworkReady(prev => {
        if (keys.every(k => prev.has(k))) return prev;
        return new Set([...prev, ...keys]);
      });
    }, { rootMargin: '120px 260px', threshold: 0 });
    const diagnostics = new IntersectionObserver(entries => {
      const connection = (navigator as Navigator & {connection?: {saveData?: boolean}}).connection;
      if (document.hidden || connection?.saveData) return;
      for (const entry of entries) {
        const styleId = (entry.target as HTMLElement).dataset.styleId;
        if (!entry.isIntersecting || !styleId || startedStylesRef.current.has(styleId)) continue;
        const style = STYLE_POOL.find(s => s.id === styleId);
        if (style) runDiagnosticsForStyle(style);
      }
    }, { threshold: 0.25 });
    const observe = () => cardRefs.current.forEach(el => {art.observe(el);diagnostics.observe(el)});
    observe();
    const resume = () => {if (!document.hidden) {diagnostics.disconnect();cardRefs.current.forEach(el => diagnostics.observe(el));}};
    document.addEventListener('visibilitychange', resume);
    return () => {art.disconnect();diagnostics.disconnect();document.removeEventListener('visibilitychange', resume)};
  }, [orderedStyles, runDiagnosticsForStyle]);

  // Global mouse drag handlers for smooth horizontal carousel grabbing
  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (!dragStateRef.current.isDown || !carouselRef.current) return;
      const dx = e.clientX - dragStateRef.current.startX;
      if (Math.abs(dx) > 6) {
        dragStateRef.current.didDrag = true;
      }
      const step = e.clientX - dragStateRef.current.lastX;
      dragStateRef.current.lastX = e.clientX;
      carouselRef.current.scrollLeft -= step;
      normalizeCarousel();
    };

    const handleMouseUp = () => {
      if (!dragStateRef.current.isDown) return;
      dragStateRef.current.isDown = false;
      setIsGrabbing(false);
      // Clear didDrag flag right after click phase finishes
      setTimeout(() => {
        dragStateRef.current.didDrag = false;
      }, 60);
    };

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);
    window.addEventListener('blur', handleMouseUp);
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
      window.removeEventListener('blur', handleMouseUp);
    };
  }, []);

  const handleCarouselMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    // Only primary mouse button; let buttons handle their own clicks directly
    if (e.button !== 0 || !carouselRef.current) return;
    if ((e.target as HTMLElement).closest('button')) return;

    dragStateRef.current = {
      isDown: true,
      startX: e.clientX,
      lastX: e.clientX,
      scrollLeft: carouselRef.current.scrollLeft,
      didDrag: false
    };
    setIsGrabbing(true);
  };

  const handleStyleCardClick = (style: FeaturedStyleConfig) => {
    // Ignore click if user was dragging the carousel
    if (dragStateRef.current.didDrag) return;

    // Ensure diagnostics run if user jumped straight to an unverified card
    if (!startedStylesRef.current.has(style.id)) {
      runDiagnosticsForStyle(style);
    }

    const state = styleStates[style.id];
    const fallbackCandidates = getFallbackStations(style);
    const verifiedList =
      state?.stations && state.stations.length > 0 ? state.stations : fallbackCandidates;

    if (verifiedList.length === 0) return;

    setActiveQueue(verifiedList);

    const activeFromStyle = currentStation
      ? verifiedList.find(s => s.url === currentStation.url)
      : undefined;

    if (activeFromStyle) {
      playStation(activeFromStyle);
    } else {
      playStation(verifiedList[0]);
    }
  };

  const handleToggleStationList = (style: FeaturedStyleConfig, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!startedStylesRef.current.has(style.id)) {
      runDiagnosticsForStyle(style);
    }
    setExpandedStyleId(prev => (prev === style.id ? null : style.id));
  };

  // Refresh button: loads next batch of 10 stream-verified stations for this style
  const handleRefreshStyleStations = (style: FeaturedStyleConfig, e: React.MouseEvent) => {
    e.stopPropagation();
    const state = styleStates[style.id];
    const currentUrls = (state?.stations || []).map(s => s.url);
    const nextOffset = state?.nextOffset || currentUrls.length || 10;

    runDiagnosticsForStyle(style, {
      startOffset: nextOffset,
      excludeUrls: currentUrls,
      isRefresh: true
    });
  };

  // Move style to the end of the 35-genre pool
  const handleMoveStyleToEnd = (style: FeaturedStyleConfig, e: React.MouseEvent) => {
    e.stopPropagation();

    setOrderedStyles(prev => {
      const rest = prev.filter(item => item.id !== style.id);
      return [...rest, style];
    });

    showToast(t(`Стиль «${style.label}» перемещён в конец списка`));
  };

  const expandedStyle = expandedStyleId
    ? orderedStyles.find(s => s.id === expandedStyleId) || null
    : null;
  const expandedState: StyleDiagnosticsState | null = expandedStyle
    ? styleStates[expandedStyle.id] || {
        stations: getFallbackStations(expandedStyle),
        isChecking: false,
        testedCount: 0,
        completed: true,
        nextOffset: 0
      }
    : null;

  return (
    <section aria-label={t("Рекомендуемые станции")} className="px-3 sm:px-6 pt-3 sm:pt-4 pb-1">
      <div className="flex items-center justify-between gap-3 mb-2.5 sm:mb-3">
        <div className="flex items-center gap-2 min-w-0">
          <Star className="w-4 h-4 sm:w-[18px] sm:h-[18px] text-amber-400 fill-amber-400 shrink-0" />
          <h2 className="text-sm sm:text-base font-bold tracking-tight text-[var(--text)] truncate">
            {t("Рекомендуемые станции")}
          </h2>
          <span className="hidden sm:inline text-[11px] font-mono text-[var(--dim)]">
            {t(`{0} стилей`).replace('{0}', String(orderedStyles.length))}
          </span>
        </div>

        <button
          type="button"
          onClick={onSeeAll}
          className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--primary)] hover:underline shrink-0 cursor-pointer"
        >
          <span>{t("Смотреть все")}</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* 35-Genre Draggable Horizontal Carousel (one logical set with runway copies) */}
      <div
        ref={carouselRef}
        onMouseDown={handleCarouselMouseDown}
        data-loop-carousel="genres"
        style={{ overflowAnchor: 'none', overscrollBehaviorX: 'contain' }}
        onWheel={e => { if (carouselRef.current && Math.abs(e.deltaY) > Math.abs(e.deltaX)) { carouselRef.current.scrollLeft += e.deltaY; normalizeCarousel(); } }}
        className={`flex overflow-x-auto gap-3 sm:gap-3.5 pb-1.5 no-scrollbar select-none ${
          isGrabbing ? 'cursor-grabbing' : 'cursor-grab'
        }`}
      >
        {[0, 1, 2].flatMap(copyIndex => orderedStyles.map(style => {
          const state = styleStates[style.id];
          const fallbackStations = getFallbackStations(style);
          const verifiedStations = (
            state?.stations && state.stations.length > 0 ? state.stations : fallbackStations
          ).filter(s => isHttpsUrl(s.url));
          const isChecking = state ? state.isChecking : false;
          const count = verifiedStations.length;

          const activeFromStyle = currentStation
            ? verifiedStations.some(s => s.url === currentStation.url)
            : false;

          const isPlaying = activeFromStyle && status === 'playing';
          const isLoading = activeFromStyle && status === 'loading';
          const isExpanded = expandedStyleId === style.id;

          return (
            <div
              key={`${copyIndex}-${style.id}`}
              data-style-id={style.id}
              data-artwork-key={`${copyIndex}-${style.id}`}
              data-loop-copy={copyIndex}
              aria-hidden={copyIndex !== 1 || undefined}
              ref={el => {
                if (el) cardRefs.current.set(`${copyIndex}-${style.id}`, el);
                else cardRefs.current.delete(`${copyIndex}-${style.id}`);
              }}
              onClick={() => handleStyleCardClick(style)}
              role="button"
              tabIndex={copyIndex === 1 ? 0 : -1}
              onKeyDown={e => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  handleStyleCardClick(style);
                }
              }}
              title={
                isPlaying
                  ? t(`Нажмите, чтобы поставить на паузу: ${style.label}`)
                  : t(`Включить стиль «${style.label}» (перетаскивайте ленту мышкой)`)
              }
              className={`relative w-[240px] sm:w-[258px] lg:w-[calc(25%-10.5px)] lg:min-w-[235px] shrink-0 h-[142px] sm:h-[154px] rounded-2xl overflow-hidden group border transition-[border-color,box-shadow,background-color] duration-200 bg-gradient-to-br ${style.fallbackGradient} ${
                activeFromStyle
                  ? 'border-[var(--primary)] shadow-[0_0_24px_var(--primary-glow)] ring-1 ring-[var(--primary)]/40'
                  : isExpanded
                  ? 'border-[var(--primary-line)]'
                  : 'border-[var(--line)] hover:border-[var(--primary)]/60 shadow-md'
              }`}
            >
              {/* Individual genre artwork (draggable={false} so mouse drag scrolls carousel cleanly) */}
              {artworkReady.has(`${copyIndex}-${style.id}`) && <img
                src={style.image.replace(/\.jpg$/, '-360.webp').replace('/styles/', '/styles/thumbs/')}
                srcSet={`${style.image.replace(/\.jpg$/, '-360.webp').replace('/styles/', '/styles/thumbs/')} 360w, ${style.image.replace(/\.jpg$/, '-720.webp').replace('/styles/', '/styles/thumbs/')} 720w`}
                sizes="(min-width: 1024px) 260px, 258px"
                width={720} height={405}
                loading="lazy" decoding="async" alt={style.label} draggable={false}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105 pointer-events-none"
                onError={e => { const img=e.currentTarget; if(img.dataset.original) {img.style.display='none';return;} img.dataset.original='true';img.removeAttribute('srcset');img.src=style.image; }}
              />}

              {/* Bottom dark contrast gradient */}
              <div className="absolute inset-0 bg-gradient-to-t from-[#040914]/95 via-[#040914]/45 to-black/25 pointer-events-none" />

              {/* Top row: Live status / Style icon (left) + Button & Action stack (right) */}
              <div className="absolute top-2.5 inset-x-3 flex items-start justify-between gap-2">
                {isPlaying ? (
                  <div className="flex items-center gap-1.5 text-[10px] font-bold tracking-wider uppercase text-[#14F1D9] pt-0.5">
                    <span className="w-2 h-2 rounded-full bg-[#14F1D9] shadow-[0_0_8px_#14F1D9] animate-pulse" />
                    <span>LIVE</span>
                  </div>
                ) : (
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-white/90 drop-shadow pt-0.5">
                    <GenreIcon genre={style.tag} className="w-4 h-4 text-[#14F1D9]" />
                  </span>
                )}

                {/* Right control column: 10/10 button on top + Refresh & Move-to-end buttons underneath */}
                <div className="flex flex-col items-end gap-1">
                  <button
                    type="button"
                    tabIndex={copyIndex === 1 ? 0 : -1}
                    onClick={e => handleToggleStationList(style, e)}
                    className={`h-6 px-2 rounded-full text-[10px] font-bold backdrop-blur-md border transition-all flex items-center gap-1 cursor-pointer ${
                      isExpanded
                        ? 'bg-[#14F1D9] text-[#041218] border-[#14F1D9]'
                        : 'bg-black/55 hover:bg-black/80 text-white/95 border-white/20'
                    }`}
                    title={t(`Показать проверенный список станций (${count})`)}
                  >
                    {isChecking ? (
                      <Loader2 className="w-3 h-3 animate-spin text-[#14F1D9]" />
                    ) : (
                      <CheckCircle2
                        className={`w-3 h-3 ${isExpanded ? 'text-[#041218]' : 'text-[#14F1D9]'}`}
                      />
                    )}
                    <span className="font-mono tabular-nums">
                      {`${count}/${TARGET_STATIONS_PER_STYLE}`}
                    </span>
                    {isExpanded ? (
                      <ChevronUp className="w-3 h-3" />
                    ) : (
                      <ChevronDown className="w-3 h-3" />
                    )}
                  </button>

                  {/* Sub-buttons under the main button: Refresh next 10 stations + Move style to end of pool */}
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                    tabIndex={copyIndex === 1 ? 0 : -1}
                      onClick={e => handleRefreshStyleStations(style, e)}
                      disabled={isChecking}
                      className="h-5 px-1.5 rounded-full bg-black/55 hover:bg-[#14F1D9] text-white/90 hover:text-[#041218] border border-white/20 hover:border-[#14F1D9] backdrop-blur-md flex items-center gap-1 text-[9.5px] font-semibold transition-all cursor-pointer disabled:opacity-60 disabled:cursor-wait"
                      title={t("Обновить список из подгруженных станций на очередные 10")}
                      aria-label={t(`Обновить станции стиля ${style.label}`)}
                    >
                      <RefreshCw className={`w-2.5 h-2.5 ${isChecking ? 'animate-spin' : ''}`} />
                      <span>{t("Ещё")}</span>
                    </button>

                    <button
                      type="button"
                    tabIndex={copyIndex === 1 ? 0 : -1}
                      onClick={e => handleMoveStyleToEnd(style, e)}
                      className="w-5 h-5 rounded-full bg-black/55 hover:bg-[#14F1D9] text-white/90 hover:text-[#041218] border border-white/20 hover:border-[#14F1D9] backdrop-blur-md flex items-center justify-center transition-all cursor-pointer"
                      title={t(`Переместить стиль ${style.label} в конец списка`)}
                      aria-label={t(`Переместить стиль ${style.label} в конец списка`)}
                    >
                      <ArrowRightToLine className="w-2.5 h-2.5" />
                    </button>
                  </div>
                </div>
              </div>

              {/* Bottom card metadata & play trigger */}
              <div className="absolute inset-x-0 bottom-0 p-3 sm:p-3.5 flex items-end justify-between gap-2.5">
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-bold text-white truncate leading-tight">
                    {style.label}
                  </div>
                  <div className="text-[11px] text-slate-300/90 truncate mt-0.5 flex items-center gap-1.5">
                    <span className="truncate">{style.strictFallback
                        ? (isEn ? STYLE_LINKS.find(item => item.slug === style.tag)?.labelEn : style.subGenre)
                        : style.subGenre}</span>
                    <span className="opacity-50">·</span>
                    <span className="truncate font-mono text-[10.5px] text-[#14F1D9]/90">
                      {isChecking
                        ? t(`проверка ${count}/${TARGET_STATIONS_PER_STYLE}`)
                        : t(`${count} станций`)}
                    </span>
                  </div>
                </div>

                <span
                  aria-hidden="true"
                  className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 transition-all backdrop-blur-md border ${
                    isPlaying
                      ? 'bg-[#14F1D9] text-[#041218] border-[#14F1D9] shadow-[0_0_16px_rgba(20,241,217,0.55)]'
                      : 'bg-black/45 text-white border-white/25 group-hover:bg-[#14F1D9] group-hover:text-[#041218] group-hover:border-[#14F1D9]'
                  }`}
                >
                  {isLoading ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : isPlaying ? (
                    <Pause className="w-4 h-4 fill-current" />
                  ) : (
                    <Play className="w-4 h-4 fill-current translate-x-[1px]" />
                  )}
                </span>
              </div>
            </div>
          );
        }))}
      </div>

      {/* Expandable Drawer showing the 10 Stream-Verified Stations for Selected Style */}
      {expandedStyle && expandedState && (
        <div className="mt-3 rounded-2xl bg-[var(--surface)]/95 border border-[var(--primary-line)] shadow-[var(--shadow)] p-3 sm:p-4 animate-fade-in">
          <div className="flex items-center justify-between gap-2 pb-2.5 mb-2.5 border-b border-[var(--line)]">
            <div className="flex items-center gap-2 min-w-0">
              <GenreIcon genre={expandedStyle.tag} className="w-4 h-4 text-[var(--primary)] shrink-0" />
              <span className="text-xs sm:text-sm font-bold text-[var(--text)] truncate">
                {t(`{0} — проверенные потоки ({1}/10)`).replace('{0}', t(expandedStyle.subGenre)).replace('{1}', String(expandedState.stations.length))}
              </span>
              {expandedState.isChecking && (
                <span className="inline-flex items-center gap-1 text-[11px] text-[var(--primary)] font-medium shrink-0">
                  <Loader2 className="w-3 h-3 animate-spin" />
                  <span className="hidden sm:inline">{t("проверка потока...")}</span>
                </span>
              )}
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={e => handleRefreshStyleStations(expandedStyle, e)}
                disabled={expandedState.isChecking}
                className="h-7 px-2.5 rounded-full bg-[var(--surface2)] hover:bg-[var(--primary)] text-[var(--text)] hover:text-[var(--primary-ink)] border border-[var(--line)] text-[11px] font-semibold flex items-center gap-1 transition-colors cursor-pointer disabled:opacity-60"
                title={t("Загрузить очередные 10 станций этого стиля")}
              >
                <RefreshCw className={`w-3 h-3 ${expandedState.isChecking ? 'animate-spin' : ''}`} />
                <span className="hidden sm:inline">{t("Обновить список")}</span>
              </button>
              <button
                type="button"
                onClick={() => setExpandedStyleId(null)}
                className="w-7 h-7 rounded-full flex items-center justify-center text-[var(--dim)] hover:text-[var(--text)] hover:bg-[var(--surface2)] transition-colors cursor-pointer"
                aria-label={t("Скрыть список стиля")}
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-2">
            {expandedState.stations.map((st, idx) => {
              const isStActive = currentStation?.url === st.url;
              const isStPlaying = isStActive && status === 'playing';
              const isStLoading = isStActive && status === 'loading';
              const isFav = isFavorite(st);
              const flagCode = getNormalizedCountryCode(st.country);
              const countryLabel = localizeCountryName(st, isEn);
              const stationHref = getStationSeoHref(st, isEn);
              const playHref = getStationPlayHref(st, isEn);
              const homepageUrl = getSafeHomepageUrl(st.homepage);

              return (
                <div
                  key={st.id || st.url}
                  onClick={() => {
                    setActiveQueue(expandedState.stations);
                    playStation(st);
                  }}
                  className={`relative overflow-hidden flex items-center gap-2 px-2.5 py-2 rounded-xl border text-left transition-all cursor-pointer group focus-within:ring-2 focus-within:ring-[var(--primary)] ${
                    isStActive
                      ? 'bg-[var(--primary-soft)] border-[var(--primary)] text-[var(--text)] shadow-sm'
                      : 'bg-[var(--surface2)]/70 hover:bg-[var(--surface2)] border-[var(--line)] hover:border-[var(--primary-line)]'
                  }`}
                >
                  {/* Subtle full-height translucent country flag watermark */}
                  {flagCode && (
                    <div
                      aria-hidden="true"
                      className="flex items-center justify-center pointer-events-none absolute inset-y-0 left-1/2 w-1/4 overflow-hidden select-none z-0"
                    >
                      <img
                        src={`https://flagcdn.com/w320/${flagCode}.png`}
                        alt=""
                        loading="lazy"
                        draggable={false}
                        referrerPolicy="no-referrer"
                        className={`station-flag-mask h-full w-auto max-w-full object-contain transition-opacity duration-300 saturate-[0.85] contrast-[1.05] ${
                          isStActive
                            ? 'opacity-[0.36] group-hover:opacity-[0.44]'
                            : 'opacity-[0.28] group-hover:opacity-[0.38]'
                        }`}
                        onError={e => {
                          const parent = e.currentTarget.parentElement;
                          if (parent) parent.style.display = 'none';
                        }}
                      />
                    </div>
                  )}

                  <a
                    href={playHref}
                    onClick={e => {
                      e.preventDefault();
                      e.stopPropagation();
                      setActiveQueue(expandedState.stations);
                      playStation(st);
                    }}
                    title={t(`Слушать ${st.name}`)}
                    aria-label={t(`Слушать ${st.name}`)}
                    className={`relative z-10 w-6 h-6 rounded-full flex items-center justify-center shrink-0 text-[10px] font-mono font-bold transition-colors ${
                      isStPlaying
                        ? 'bg-[var(--primary)] text-[var(--primary-ink)]'
                        : 'bg-[var(--surface3)] text-[var(--dim)] group-hover:bg-[var(--primary)] group-hover:text-[var(--primary-ink)]'
                    }`}
                  >
                    {isStLoading ? (
                      <Loader2 className="w-3 h-3 animate-spin" />
                    ) : isStPlaying ? (
                      <Pause className="w-3 h-3 fill-current" />
                    ) : (
                      <Play className="w-3 h-3 fill-current translate-x-[0.5px] hidden group-hover:block" />
                    )}
                    {!isStLoading && !isStPlaying && (
                      <span className="group-hover:hidden">{String(idx + 1).padStart(2, '0')}</span>
                    )}
                  </a>

                  <div className="relative z-10 min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 min-w-0">
                      {stationHref ? (
                        <a
                          href={stationHref}
                          onClick={e => { e.stopPropagation(); if (!e.ctrlKey && !e.metaKey && !e.shiftKey && !e.altKey && e.button === 0) { e.preventDefault(); openStationDetails(st, stationHref); } }}
                          title={t(`${st.name} — страница станции`)}
                          className={`text-xs font-semibold truncate hover:underline ${
                            isStActive ? 'text-[var(--primary)]' : 'text-[var(--text)] hover:text-[var(--primary)]'
                          }`}
                        >
                          {st.name}
                        </a>
                      ) : (
                        <span
                          className={`text-xs font-semibold truncate ${
                            isStActive ? 'text-[var(--primary)]' : 'text-[var(--text)]'
                          }`}
                        >
                          {st.name}
                        </span>
                      )}
                      {homepageUrl && (
                        <a
                          href={homepageUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={e => e.stopPropagation()}
                          title={t("Официальный сайт станции")}
                          aria-label={t(`Официальный сайт ${st.name}`)}
                          className="text-[var(--dim)] hover:text-[var(--primary)] shrink-0 opacity-65 hover:opacity-100"
                        >
                          <ExternalLink className="w-2.5 h-2.5" />
                        </a>
                      )}
                      {flagCode ? (
                        <img
                          src={`https://flagcdn.com/w40/${flagCode}.png`}
                          alt={countryLabel || flagCode.toUpperCase()}
                          title={countryLabel || flagCode.toUpperCase()}
                          loading="lazy"
                          referrerPolicy="no-referrer"
                          className="w-4 h-3 rounded-[2px] object-cover border border-white/15 shadow-xs shrink-0"
                          onError={e => {
                            (e.currentTarget as HTMLElement).style.display = 'none';
                          }}
                        />
                      ) : st.country ? (
                        <span className="text-[11px] shrink-0" title={countryLabel}>
                          {getCountryFlag(st.country)}
                        </span>
                      ) : null}
                    </div>
                    <div className="text-[10px] text-[var(--dim)] truncate flex items-center gap-1 mt-0.5">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shrink-0" title={t("Поток подтверждён")} />
                      <span className="font-mono tabular-nums">
                        {st.bitrate > 0 ? `${st.bitrate} ${t('кбит/с')}` : t('Поток OK')}
                      </span>
                      {countryLabel && (
                        <>
                          <span className="opacity-45">·</span>
                          <span className="truncate">{countryLabel}</span>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Add / Remove Favorite Button */}
                  <button
                    type="button"
                    onClick={e => {
                      e.stopPropagation();
                      toggleFavorite(st);
                    }}
                    onKeyDown={e => {
                      e.stopPropagation();
                    }}
                    className={`relative z-10 w-7 h-7 rounded-full flex items-center justify-center transition-colors shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)] ${
                      isFav
                        ? 'text-amber-400 hover:text-amber-300 bg-amber-400/15'
                        : 'text-[var(--dim)] hover:text-[var(--text)] opacity-60 group-hover:opacity-100 hover:bg-[var(--surface3)]'
                    }`}
                    title={isFav ? t('Удалить из избранного') : t('Добавить в избранное')}
                    aria-label={isFav ? t('Удалить из избранного') : t('Добавить в избранное')}
                  >
                    <Star className={`w-3.5 h-3.5 ${isFav ? 'fill-current' : ''}`} />
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
};
