import {countryCandidates,resolveCountryStation} from './services/countryCatalogue';
import {useStationDetails} from './context/StationDetailsContext';
import { startCatalogueRecovery } from './services/catalogueRecovery';
import {searchSavedCatalogue, savedCountryOptions, savedGenreOptions} from './services/catalogueFallback';
import type { SiteInfoSelection } from './utils/siteInfo';
import { withoutFrequency, normalizedStationName } from './utils/stationSearch';
import { StationDetailsProvider } from './context/StationDetailsContext';
import { scrollWithinContainer } from './utils/scrollWithinContainer';
/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { createPortal } from 'react-dom';
import { RadioProvider, useRadio } from './context/RadioContext';
import { Header } from './components/Header';
import { I18nProvider, useI18n } from './i18n';
import { LangNotice } from './i18n/LangNotice';
import { SearchAndFilters } from './components/SearchAndFilters';
import { FeaturedStations } from './components/FeaturedStations';
import { StationList, StationStreamStatus } from './components/StationList';
import type { GenreSelection } from './components/GenreDetails';
import type { CountrySelection } from './utils/countryPages';
import { SiteFooter } from './components/SiteFooter';
import { BottomPlayerBar } from './components/BottomPlayerBar';
import { FloatingBubble } from './components/FloatingBubble';
import { ErrorBoundary } from './components/ErrorBoundary';
import {
  fetchCountries,
  fetchTopGenres,
  searchStations,
  fetchStationByUuid,
  getCachedStreamStatus,
  probeAudioStreamCached,
  recordStreamPlaybackSuccess,
  isHttpsUrl
} from './services/radioApi';
import { BUILTIN_STATIONS, getTagRussianLabel } from './data/builtinStations';
import { localizeCountryItem, localizeGenreLabel } from './utils/localize';
import { trackGoal } from './services/analytics';
import { readCatalogFilters } from './utils/catalogFilters';
import { CountryItem, GenreItem, SourceTab, Station, ActiveView } from './types';
import { ExternalLink, Radio, UploadCloud } from 'lucide-react';

// The player is hidden on the initial mobile stations view. Split its sizeable
// UI bundle and request it only when the user opens the player, retaining it
// afterwards so panel-local state still survives view switches.
const LazyPlayerPanel = React.lazy(() =>
  import('./components/PlayerPanel').then(({ PlayerPanel }) => ({ default: PlayerPanel }))
);
const LazyCatalogSuggestion = React.lazy(() =>
  import('./components/CatalogSuggestion').then(({ CatalogSuggestion }) => ({ default: CatalogSuggestion }))
);
const LazyCustomStationModal = React.lazy(() =>
  import('./components/CustomStationModal').then(({ CustomStationModal }) => ({ default: CustomStationModal }))
);
const LazySiteInfo = React.lazy(() =>
  import('./components/SiteInfo').then(({ SiteInfo }) => ({ default: SiteInfo }))
);
const LazyCountryDetails = React.lazy(() =>
  import('./components/CountryDetails').then(({ CountryDetails }) => ({ default: CountryDetails }))
);
const LazyGenreDetails = React.lazy(() =>
  import('./components/GenreDetails').then(({ GenreDetails }) => ({ default: GenreDetails }))
);

const getStationPageSize = () =>
  typeof window !== 'undefined' && window.innerWidth < 768 ? 24 : 60;

const RadioAppInner: React.FC = () => {
  const { t, isEn } = useI18n();
  const {registerCountryListen} = useStationDetails();
  const [siteInfo, setSiteInfo] = useState<SiteInfoSelection | null>(null);
  const [genreDetails, setGenreDetails] = useState<GenreSelection | null>(null);
  const [countryDetails, setCountryDetails] = useState<CountrySelection | null>(null);

  const {
    currentStation,
    status,
    favorites,
    history,
    m3uStations,
    customStations,
    setActiveQueue,
    isDetached,
    pipWindow,
    restorePictureInPicture,
    toastMessage,
    importM3UText,
    togglePlay,
    nextStation,
    prevStation,
    setVolume,
    volume,
    toggleMute,
    isCollapsedToBubble,
    setIsCollapsedToBubble,
    playStation
  } = useRadio();

  const [activeView, setActiveView] = useState<ActiveView>(() =>
    typeof window !== 'undefined' && window.innerWidth < 768 ? 'stations' : 'both'
  );
  const [hasOpenedPlayerPanel, setHasOpenedPlayerPanel] = useState(() => activeView !== 'stations');
  const shouldRenderPlayerPanel = hasOpenedPlayerPanel || activeView !== 'stations';

  useEffect(() => {
    if (activeView !== 'stations' && !hasOpenedPlayerPanel) setHasOpenedPlayerPanel(true);
  }, [activeView, hasOpenedPlayerPanel]);

  const [countries, setCountries] = useState<CountryItem[]>([]);
  const [genres, setGenres] = useState<GenreItem[]>([]);
  const [initialFilters] = useState(() => readCatalogFilters(
    typeof window === 'undefined' ? '' : window.location.search
  ));
  const [searchQuery, setSearchQuery] = useState(initialFilters.q);
  const [selectedCountry, setSelectedCountry] = useState<CountryItem | null>(initialFilters.country);
  const [selectedGenre, setSelectedGenre] = useState(initialFilters.genre);
  const [sourceTab, setSourceTab] = useState<SourceTab>('all');

  const m3uFileRef = useRef<HTMLInputElement>(null);
  const [catalogError, setCatalogError] = useState(false);
  const [catalogFallback, setCatalogFallback] = useState<'saved' | 'builtin' | null>(null);
  const catalogueModeRef = useRef<'live' | 'saved' | 'builtin' | null>(null);
  const [suggestion, setSuggestion] = useState<'station' | 'genre' | null>(null);

  const [remoteStations, setRemoteStations] = useState<Station[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [hasMore, setHasMore] = useState(true);
  const [offset, setOffset] = useState(0);
  const [initialLoaded, setInitialLoaded] = useState(false);
  const [streamStatuses, setStreamStatuses] = useState<Record<string, StationStreamStatus>>({});
  const [isVerifyingCatalog, setIsVerifyingCatalog] = useState(false);
  const [isVerifyingSaved, setIsVerifyingSaved] = useState(false);

  const streamStatusesRef = useRef<Record<string, StationStreamStatus>>({});
  streamStatusesRef.current = streamStatuses;
  const pendingStreamProbesRef = useRef(new Set<string>());
  const requestIdRef = useRef(0);
  const catalogAbortRef = useRef<AbortController | null>(null);
  const recoveryAbortRef = useRef<AbortController | null>(null);
  const skipNextAllEffectRef = useRef(false);
  const hasMountedSearchEffectRef = useRef(false);
  const refreshCycleRef = useRef(0);
  const savedVerifyRunIdRef = useRef(0);
  const lastTrackedSearchRef = useRef('');
  const catalogHeadingRef = useRef<HTMLDivElement | null>(null);

  // Real playback is definitive availability evidence; don't leave a stale
  // failed background probe attached to a station that has started playing.
  useEffect(() => {
    const url = currentStation?.url;
    if (status !== 'playing' || !url || !isHttpsUrl(url)) return;
    recordStreamPlaybackSuccess(url);
    setStreamStatuses(prev => prev[url] === 'ok' ? prev : { ...prev, [url]: 'ok' });
  }, [currentStation?.url, status]);

  const probeVisibleStation = useCallback((station: Station) => {
    const url = station.url;
    if (!isHttpsUrl(url) || sourceTab !== 'all' || currentStation?.url === url) return;
    if (typeof document !== 'undefined' && document.hidden) return;

    const cachedStatus = getCachedStreamStatus(url);
    if (cachedStatus) {
      if (streamStatusesRef.current[url] !== cachedStatus) {
        setStreamStatuses(prev => prev[url] === cachedStatus ? prev : { ...prev, [url]: cachedStatus });
      }
      return;
    }

    if (pendingStreamProbesRef.current.has(url)) return;
    pendingStreamProbesRef.current.add(url);
    setStreamStatuses(prev => prev[url] === 'checking' ? prev : { ...prev, [url]: 'checking' });
    setIsVerifyingCatalog(true);

    void probeAudioStreamCached(url, 4000)
      .then(ok => setStreamStatuses(prev => ({ ...prev, [url]: ok ? 'ok' : 'offline' })))
      .catch(() => setStreamStatuses(prev => ({ ...prev, [url]: 'offline' })))
      .finally(() => {
        pendingStreamProbesRef.current.delete(url);
        setIsVerifyingCatalog(pendingStreamProbesRef.current.size > 0);
      });
  }, [currentStation?.url, sourceTab]);

  const [isCustomModalOpen, setIsCustomModalOpen] = useState(false);
  const [isDraggingFile, setIsDraggingFile] = useState(false);

  // Load countries and top genres on mount
  useEffect(() => {
    fetchCountries().catch(() => savedCountryOptions()).then(setCountries).catch(() => {});
    fetchTopGenres().catch(() => savedGenreOptions()).then(setGenres).catch(() => {});
  }, []);

  // Exact-UUID handoff. Keep country, language and other catalogue parameters.
  const [handoffError,setHandoffError]=useState(false);
  const playHandledRef = useRef('');
  // RadioProvider's playStation changes with station/status/volume/mute.
  // A handoff is a navigation event, NOT a subscription to those playback changes.
  const handoffPlayRef=useRef(playStation);
  handoffPlayRef.current=playStation;
  useEffect(() => {
    let cancelled=false,sequence=0;
    const run=async()=>{
      const params=new URLSearchParams(window.location.search),uuid=params.get('play')?.trim();
      if(!uuid||playHandledRef.current===uuid)return;
      const runId=++sequence;
      playHandledRef.current=uuid;setHandoffError(false);
      const cc=readCatalogFilters(window.location.search).country?.code;
      const builtin=BUILTIN_STATIONS.find(s=>(s.stationuuid===uuid||s.id===uuid)&&isHttpsUrl(s.url)&&(!cc||s.country===cc));
      try{
        const station=builtin || (cc ? await resolveCountryStation(uuid,cc) : await fetchStationByUuid(uuid));
        const current=new URLSearchParams(window.location.search);
        if(cancelled||runId!==sequence||current.get('play')!==uuid||readCatalogFilters(window.location.search).country?.code!==cc)return;
        if(station&&(station.stationuuid||station.id)===uuid&&isHttpsUrl(station.url)){
          queueMicrotask(()=>{if(!cancelled&&runId===sequence&&new URLSearchParams(window.location.search).get('play')===uuid)handoffPlayRef.current(station);});
        }else setHandoffError(true);
      }catch{if(!cancelled&&runId===sequence&&new URLSearchParams(window.location.search).get('play')===uuid)setHandoffError(true);}
      // Retain play too: reload and back must still resolve the exact requested station.
    };
    void run();
    const pop=()=>{++sequence;playHandledRef.current='';setHandoffError(false);void run();};
    window.addEventListener('popstate',pop);
    return()=>{cancelled=true;window.removeEventListener('popstate',pop);playHandledRef.current='';};
  }, []);

  // Cleanup active catalog probe on unmount
  useEffect(() => {
    return () => {
      catalogAbortRef.current?.abort();
    };
  }, []);

  const getBuiltinFallbackStations = useCallback(
    (q?: string, cc?: string, tag?: string): Station[] => {
      const httpsBuiltins = BUILTIN_STATIONS.filter(s => isHttpsUrl(s.url));
      const qLower = (q || '').toLowerCase().trim();
      const tagLower = (tag || '').toLowerCase().trim();
      const tagRuLower = tagLower ? getTagRussianLabel(tagLower).toLowerCase() : '';

      if (!qLower && !cc && !tagLower) {
        return httpsBuiltins;
      }

      return httpsBuiltins.filter(s => {
        const hayName = [s.name, ...(s.searchAliases || [])].join(' ').toLowerCase();
        const hayGenre = s.genre.toLowerCase();
        const hayCountry = `${s.country} ${s.countryName}`.toLowerCase();
        const matchesQuery =
          !qLower || hayName.includes(qLower) || [s.name, ...(s.searchAliases || [])].some(name => normalizedStationName(name).includes(normalizedStationName(qLower))) || hayGenre.includes(qLower) || hayCountry.includes(qLower);
        const matchesCountry = !cc || s.country.toUpperCase() === cc.toUpperCase();
        const matchesGenre =
          !tagLower || hayGenre.includes(tagLower) || (tagRuLower && hayGenre.includes(tagRuLower));
        return matchesQuery && matchesCountry && matchesGenre;
      });
    },
    []
  );

  // Fetch HTTPS stations from Radio Browser API with immediate display, background stream verification, and built-in fallback
  const loadApiStations = useCallback(
    async (
      reset = false,
      overrideParams?: {
        q?: string;
        country?: string | null;
        genre?: string;
        offset?: number;
        order?: 'clickcount' | 'votes' | 'bitrate' | 'name';
        recovery?: boolean;
        preserve?: boolean;
      }
    ) => {
      const q = overrideParams?.q !== undefined ? overrideParams.q : searchQuery;
      const cc =
        overrideParams?.country !== undefined
          ? (overrideParams.country || undefined)
          : (selectedCountry?.code || undefined);
      const tag =
        overrideParams?.genre !== undefined
          ? (overrideParams.genre || undefined)
          : (selectedGenre || undefined);

      const recovering = overrideParams?.recovery === true;
      if (recovering && catalogueModeRef.current !== 'saved' && catalogueModeRef.current !== 'builtin') return;
      // Background recovery keeps the visible reserve and its honest warning until success.
      const savedPagination = !reset && catalogueModeRef.current === 'saved';
      if (!recovering && !savedPagination) {
        setCatalogError(false);
        setCatalogFallback(null);
      }
      if (reset && !recovering) catalogueModeRef.current = null;
      catalogAbortRef.current?.abort();
      const controller = new AbortController();
      catalogAbortRef.current = controller;
      recoveryAbortRef.current = recovering ? controller : null;

      const currentReqId = ++requestIdRef.current;
      const currentOffset =
        overrideParams?.offset !== undefined ? overrideParams.offset : reset ? 0 : offset;
      const orderMode = overrideParams?.order || 'clickcount';
      const pageSize = getStationPageSize();

      setIsLoading(true);
      setIsVerifyingCatalog(pendingStreamProbesRef.current.size > 0);
      if (reset && !recovering) {
        setOffset(currentOffset);
        if (!overrideParams?.preserve) setRemoteStations([]);
      }

      const mergeUniqueHttps = (base: Station[], incoming: Station[]): Station[] => {
        if (cc) return countryCandidates([...base,...incoming],cc);
        const seenIds = new Set(base.map(s=>s.stationuuid||s.id));
        const seen = new Set(base.map(s => s.url));
        const next = [...base];
        for (const st of incoming) {
          if (!isHttpsUrl(st.url) || seen.has(st.url) || seenIds.has(st.stationuuid||st.id)) continue;
          seenIds.add(st.stationuuid||st.id);
          seen.add(st.url);
          next.push(st);
        }
        return next;
      };

      const useSavedResults = async () => {
        const continueSaved = !reset && catalogueModeRef.current === 'saved';
        const fallbackOffset = continueSaved ? currentOffset : 0;
        let fallbackCandidates: Station[];
        let saved = false;
        let more = false;
        try {
          const result = await searchSavedCatalogue({name:q, countrycode:cc, tag,
            offset:fallbackOffset, limit:pageSize, order:orderMode}, controller.signal);
          fallbackCandidates = result.stations;
          more = result.hasMore;
          saved = true;
        } catch {
          if (controller.signal.aborted || currentReqId !== requestIdRef.current) return;
          // Even if the same-origin file is missing, retain the prior small built-in reserve.
          fallbackCandidates = !continueSaved ? getBuiltinFallbackStations(q, cc, tag) : [];
        }
        if (controller.signal.aborted || currentReqId !== requestIdRef.current) return;
        setCatalogError(true);
        setCatalogFallback(saved ? 'saved' : 'builtin');
        catalogueModeRef.current = saved ? 'saved' : 'builtin';
        setRemoteStations(prev => !continueSaved ? mergeUniqueHttps([],fallbackCandidates) : mergeUniqueHttps(prev,fallbackCandidates));
        setHasMore(more);
        setOffset(fallbackOffset + fallbackCandidates.length);
        setIsLoading(false);
        setInitialLoaded(true);
        // Stream checks start only when a station row enters the scroll viewport.
      };

      try {
        // Keep saved pagination coherent. Retry/reset explicitly attempts the API again.
        if (!reset && catalogueModeRef.current === 'saved') {
          await useSavedResults();
          return;
        }
        let activeOffset = currentOffset;
        let results = await searchStations({
          name: q || undefined,
          countrycode: cc || undefined,
          tag: tag || undefined,
          offset: activeOffset,
          limit: pageSize,
          order: orderMode,
          signal: controller.signal
        });

        // If a refresh offset went past available results for a narrow filter, wrap back to 0
        if (!cc && results.length === 0 && activeOffset > 0 && !controller.signal.aborted) {
          activeOffset = 0;
          results = await searchStations({
            name: q || undefined,
            countrycode: cc || undefined,
            tag: tag || undefined,
            offset: 0,
            limit: pageSize,
            order: orderMode,
            signal: controller.signal
          });
        }

        if (controller.signal.aborted || currentReqId !== requestIdRef.current) return;

        if (cc && !q && !tag && results.length===0 && activeOffset===0) { await useSavedResults(); return; }
        catalogueModeRef.current = 'live';
        setCatalogError(false);
        setCatalogFallback(null);
        const receivedCount=results.length;
        results = cc ? countryCandidates(results,cc) : results.filter(s => isHttpsUrl(s.url));
        const nextOffset = activeOffset + receivedCount;
        const moreAvailable = receivedCount >= pageSize;

        if (results.length > 0) {
          setRemoteStations(prev => (reset ? mergeUniqueHttps([], results) : mergeUniqueHttps(prev, results)));
          setHasMore(moreAvailable);
          setOffset(nextOffset);
          setIsLoading(false);
          setInitialLoaded(true);
          // Results are shown immediately; visible rows are probed on demand by StationList.
        } else {
          // API returned 0 results: use curated built-in HTTPS fallback stations
          const fallback = reset ? getBuiltinFallbackStations(q, cc, tag) : [];
          if (reset) {
            setRemoteStations(fallback);
          }
          setHasMore(false);
          setOffset(0);
          setIsLoading(false);
          setInitialLoaded(true);
          // Curated fallback rows use the same viewport-triggered stream check.
        }
      } catch {
        if (controller.signal.aborted || currentReqId !== requestIdRef.current) return;
        if (!recovering) await useSavedResults();
        // A failed automatic attempt does not clear/reload the saved list or change its pagination.
      } finally {
        if (currentReqId === requestIdRef.current) {
          setIsLoading(false);
          setInitialLoaded(true);
          setIsVerifyingCatalog(pendingStreamProbesRef.current.size > 0);
        }
      }
    },
    [offset, searchQuery, selectedCountry?.code, selectedGenre, getBuiltinFallbackStations]
  );

  // The scheduler reads fresh callbacks without restarting on offset/probe rerenders.
  const recoveryLoadRef = useRef<() => Promise<void>>(async () => {});
  recoveryLoadRef.current = () => loadApiStations(true, { recovery: true });
  const catalogueBusyRef = useRef(false);
  catalogueBusyRef.current = isLoading;
  useEffect(() => {
    if (sourceTab !== 'all' || !catalogFallback) return;
    const stop = startCatalogueRecovery(() => recoveryLoadRef.current(), () => catalogueBusyRef.current);
    return () => { stop(); recoveryAbortRef.current?.abort(); recoveryAbortRef.current = null; };
  }, [catalogFallback, sourceTab, searchQuery, selectedCountry?.code, selectedGenre]);

  // User selects country: immediately reassemble station list
  const handleSelectCountry = useCallback(
    (c: CountryItem | null) => {
      setSelectedCountry(c);
      if (sourceTab !== 'all') {
        skipNextAllEffectRef.current = true;
      }
      setSourceTab('all');
      loadApiStations(true, { country: c?.code || null });
    },
    [loadApiStations, sourceTab]
  );

  const pendingCountryPlayRef=useRef('');
  const [countryListenUuid,setCountryListenUuid]=useState('');
  useEffect(()=>registerCountryListen((station:Station)=>{
    const country=readCatalogFilters('?country='+encodeURIComponent(station.country)).country;
    if(!country)return;
    pendingCountryPlayRef.current=station.stationuuid||'';setCountryListenUuid(station.stationuuid||'');
    if(searchQuery!==''||sourceTab!=='all')skipNextAllEffectRef.current=true;
    setSearchQuery('');setSelectedGenre('');setSelectedCountry(country);setSourceTab('all');setActiveView('stations');
    loadApiStations(true,{q:'',genre:'',country:country.code,offset:0});
  }),[registerCountryListen,loadApiStations,searchQuery,sourceTab]);

  // Mirror supported catalogue filters without dropping an exact playback handoff.
  const restoringFiltersRef=useRef<string|null>(null);
  const previousFiltersRef=useRef(JSON.stringify([initialFilters.q,initialFilters.country?.code||'',initialFilters.genre]));
  useEffect(()=>{
    const key=JSON.stringify([searchQuery,selectedCountry?.code||'',selectedGenre]);
    const url=new URL(window.location.href);
    const changed=key!==previousFiltersRef.current;
    previousFiltersRef.current=key;
    if(restoringFiltersRef.current===key){restoringFiltersRef.current=null;return;}
    restoringFiltersRef.current=null;
    for(const [name,value] of [['q',searchQuery],['country',selectedCountry?.code||''],['genre',selectedGenre]]){
      if(value)url.searchParams.set(name,value);else url.searchParams.delete(name);
    }
    if(searchQuery||selectedCountry||selectedGenre||url.searchParams.has('play'))url.searchParams.set('lang',isEn?'en':'ru');
    if(pendingCountryPlayRef.current){url.searchParams.set('play',pendingCountryPlayRef.current);pendingCountryPlayRef.current='';}
    else if(changed)url.searchParams.delete('play');
    const next=url.pathname+url.search+url.hash;
    if(next!==window.location.pathname+window.location.search+window.location.hash){
      if(changed)window.history.pushState({},'',next);else window.history.replaceState({},'',next);
    }
  },[searchQuery,selectedCountry?.code,selectedGenre,isEn,countryListenUuid]);
  const restoreCatalogueRef=useRef(loadApiStations);restoreCatalogueRef.current=loadApiStations;
  const currentFiltersRef=useRef({searchQuery,sourceTab});currentFiltersRef.current={searchQuery,sourceTab};
  useEffect(()=>{
    const pop=()=>{
      const filters=readCatalogFilters(window.location.search);
      restoringFiltersRef.current=JSON.stringify([filters.q,filters.country?.code||'',filters.genre]);
      if(currentFiltersRef.current.searchQuery!==filters.q||currentFiltersRef.current.sourceTab!=='all')skipNextAllEffectRef.current=true;
      setSearchQuery(filters.q);setSelectedCountry(filters.country);setSelectedGenre(filters.genre);setSourceTab('all');
      restoreCatalogueRef.current(true,{q:filters.q,country:filters.country?.code||null,genre:filters.genre,offset:0});
    };
    window.addEventListener('popstate',pop);return()=>window.removeEventListener('popstate',pop);
  },[]);

  // User selects genre: immediately reassemble station list
  const handleSelectGenre = useCallback(
    (genre: string) => {
      setSelectedGenre(genre);
      if (sourceTab !== 'all') {
        skipNextAllEffectRef.current = true;
      }
      setSourceTab('all');
      loadApiStations(true, { genre });
    },
    [loadApiStations, sourceTab]
  );

  // A home navigation resets catalog UI, not the RadioProvider or audio element.
  const handleHome = useCallback(() => {
    // Only skip the search effect if one of its dependencies will actually change.
    if (searchQuery !== '' || sourceTab !== 'all') {
      skipNextAllEffectRef.current = true;
    }
    setSearchQuery('');
    setSelectedCountry(null);
    setSelectedGenre('');
    setSourceTab('all');
    setActiveView('stations');
    window.history.replaceState({}, '', isEn ? '/en/' : '/');
    document.querySelector('.station-scroll-container')?.scrollTo({ top: 0, behavior: 'instant' });
    loadApiStations(true, { q: '', country: null, genre: '', offset: 0 });
  }, [searchQuery, sourceTab, isEn, loadApiStations]);

  // Track search goal with debounce across all tabs
  useEffect(() => {
    const trimmed = searchQuery.trim();
    if (!trimmed) {
      lastTrackedSearchRef.current = '';
      return;
    }
    const timer = setTimeout(() => {
      if (trimmed !== lastTrackedSearchRef.current) {
        lastTrackedSearchRef.current = trimmed;
        trackGoal('search', { query: trimmed });
      }
    }, 400);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  // Trigger catalog search on mount and whenever searchQuery / sourceTab='all' changes
  useEffect(() => {
    if (sourceTab !== 'all') {
      catalogAbortRef.current?.abort();
      return;
    }

    if (skipNextAllEffectRef.current) {
      skipNextAllEffectRef.current = false;
      return;
    }

    const delay = hasMountedSearchEffectRef.current ? 300 : 0;
    hasMountedSearchEffectRef.current = true;

    const timer = setTimeout(() => {
      loadApiStations(true);
    }, delay);
    return () => clearTimeout(timer);
  }, [searchQuery, sourceTab]);

  // Handle active stations list based on current active tab (strictly HTTPS streams only)
  const displayStations = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();

    if (sourceTab === 'favorites') {
      return favorites.filter(s => {
        if (!isHttpsUrl(s.url)) return false;
        const matchesQuery = !q || s.name.toLowerCase().includes(q) || s.genre.toLowerCase().includes(q);
        const matchesCountry = !selectedCountry || s.country === selectedCountry.code;
        const matchesGenre = !selectedGenre || s.genre.toLowerCase().includes(selectedGenre.toLowerCase());
        return matchesQuery && matchesCountry && matchesGenre;
      });
    }

    if (sourceTab === 'history') {
      return history.filter(s => {
        if (!isHttpsUrl(s.url)) return false;
        const matchesQuery = !q || s.name.toLowerCase().includes(q) || s.genre.toLowerCase().includes(q);
        return matchesQuery;
      });
    }

    if (sourceTab === 'm3u') {
      return m3uStations.filter(s => {
        if (!isHttpsUrl(s.url)) return false;
        const matchesQuery = !q || s.name.toLowerCase().includes(q) || s.genre.toLowerCase().includes(q);
        return matchesQuery;
      });
    }

    if (sourceTab === 'custom') {
      return customStations.filter(s => {
        if (!isHttpsUrl(s.url)) return false;
        const matchesQuery = !q || s.name.toLowerCase().includes(q);
        return matchesQuery;
      });
    }

    if(selectedCountry){
      const matches=(s:Station)=>String(s.country||'').toUpperCase()===selectedCountry.code&&isHttpsUrl(s.url);
      const rows=remoteStations.filter(matches);
      const withCurrent=currentStation&&matches(currentStation)&&(!q||currentStation.name.toLowerCase().includes(q))&&(!selectedGenre||currentStation.genre.toLowerCase().includes(selectedGenre.toLowerCase()))?[currentStation,...rows]:rows;
      return countryCandidates(withCurrent,selectedCountry.code);
    }
    const httpsRemote = remoteStations.filter(s => isHttpsUrl(s.url));
    if (httpsRemote.length > 0) {
      return httpsRemote;
    }

    if (isLoading || !initialLoaded) {
      return [];
    }

    if (!q && !selectedCountry && !selectedGenre) {
      return BUILTIN_STATIONS.filter(s => isHttpsUrl(s.url));
    }

    return [];
  }, [
    sourceTab,
    favorites,
    history,
    m3uStations,
    customStations,
    remoteStations,
    currentStation,
    isLoading,
    initialLoaded,
    searchQuery,
    selectedCountry,
    selectedGenre
  ]);

  // Verify saved stations when their tab opens, reusing fresh probe results until TTL expires.
  useEffect(() => {
    if (sourceTab === 'all') {
      setIsVerifyingSaved(false);
      return;
    }

    const sourceList =
      sourceTab === 'favorites'
        ? favorites
        : sourceTab === 'history'
        ? history
        : sourceTab === 'm3u'
        ? m3uStations
        : customStations;

    if (sourceList.length === 0) {
      setIsVerifyingSaved(false);
      return;
    }

    let cancelled = false;
    const uniqueUrls = Array.from(new Set(sourceList.map(s => s.url).filter(Boolean)));
    const currentlyPlayingUrl = status === 'playing' && isHttpsUrl(currentStation?.url)
      ? currentStation!.url
      : undefined;
    const urlsToCheck = uniqueUrls.filter(url =>
      url !== currentlyPlayingUrl && !getCachedStreamStatus(url)
    );

    setStreamStatuses(prev => {
      const next = { ...prev };
      let changed = false;
      for (const url of uniqueUrls) {
        const cachedStatus = url === currentlyPlayingUrl ? 'ok' : getCachedStreamStatus(url);
        if (cachedStatus) {
          if (next[url] !== cachedStatus) {
            next[url] = cachedStatus;
            changed = true;
          }
        } else if (next[url] !== 'checking') {
          next[url] = 'checking';
          changed = true;
        }
      }
      return changed ? next : prev;
    });

    const runVerification = async () => {
      setIsVerifyingSaved(true);
      const concurrency = 6;

      for (let i = 0; i < urlsToCheck.length; i += concurrency) {
        if (cancelled) return;
        const batch = urlsToCheck.slice(i, i + concurrency);
        await Promise.all(
          batch.map(async url => {
            const ok = await probeAudioStreamCached(url, 4000);
            if (cancelled) return;
            setStreamStatuses(prev => ({
              ...prev,
              [url]: ok ? 'ok' : 'offline'
            }));
          })
        );
      }
      if (!cancelled) {
        setIsVerifyingSaved(false);
      }
    };

    runVerification();

    return () => {
      cancelled = true;
    };
  }, [sourceTab, favorites, history, m3uStations, customStations, currentStation?.url, status]);

  // Explicit refresh button handler for both global catalog and saved lists
  const handleRefreshStations = useCallback(async () => {
    if (sourceTab === 'all') {
      if(selectedCountry){await loadApiStations(true,{country:selectedCountry.code,offset:0,order:'clickcount',preserve:true});return;}
      refreshCycleRef.current += 1;
      const cycle = refreshCycleRef.current;
      const orders: Array<'clickcount' | 'votes' | 'bitrate'> = ['clickcount', 'votes', 'bitrate'];
      const nextOrder = orders[cycle % orders.length];
      const nextOffset = cycle % 3 === 0 ? ((Math.floor(cycle / 3) * 30) % 120) : 0;
      await loadApiStations(true, { offset: nextOffset, order: nextOrder });
      return;
    }

    const sourceList =
      sourceTab === 'favorites'
        ? favorites
        : sourceTab === 'history'
        ? history
        : sourceTab === 'm3u'
        ? m3uStations
        : customStations;

    if (sourceList.length === 0) return;

    const runId = ++savedVerifyRunIdRef.current;
    const uniqueUrls = Array.from(new Set(sourceList.map(s => s.url).filter(Boolean)));
    const currentlyPlayingUrl = status === 'playing' && isHttpsUrl(currentStation?.url)
      ? currentStation!.url
      : undefined;
    const urlsToCheck = uniqueUrls.filter(url => url !== currentlyPlayingUrl);

    setStreamStatuses(prev => {
      const next = { ...prev };
      for (const url of uniqueUrls) {
        next[url] = url === currentlyPlayingUrl ? 'ok' : 'checking';
      }
      return next;
    });

    if (urlsToCheck.length === 0) {
      setIsVerifyingSaved(false);
      return;
    }

    setIsVerifyingSaved(true);
    const concurrency = 6;
    for (let i = 0; i < urlsToCheck.length; i += concurrency) {
      if (runId !== savedVerifyRunIdRef.current) return;
      const batch = urlsToCheck.slice(i, i + concurrency);
      await Promise.all(
        batch.map(async url => {
          const ok = await probeAudioStreamCached(url, 4000, true);
          if (runId !== savedVerifyRunIdRef.current) return;
          setStreamStatuses(prev => ({
            ...prev,
            [url]: ok ? 'ok' : 'offline'
          }));
        })
      );
    }
    if (runId === savedVerifyRunIdRef.current) {
      setIsVerifyingSaved(false);
    }
  }, [sourceTab, selectedCountry, loadApiStations, favorites, history, m3uStations, customStations, currentStation?.url, status]);

  // Keep active queue in sync for prev/next controls
  useEffect(() => {
    setActiveQueue(displayStations);
  }, [displayStations, setActiveQueue]);

  // Global Keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (e.defaultPrevented || document.querySelector('[aria-modal="true"],dialog[open]') || target.closest('input,textarea,select,button,a,[role="button"],[contenteditable="true"]')) return;

      if (e.code === 'Space') {
        e.preventDefault();
        togglePlay();
      } else if (e.key === 'ArrowRight') {
        nextStation();
      } else if (e.key === 'ArrowLeft') {
        prevStation();
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setVolume(volume + 0.05);
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setVolume(volume - 0.05);
      } else if (e.key === 'm' || e.key === 'M' || e.key === 'ь') {
        toggleMute();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [togglePlay, nextStation, prevStation, setVolume, volume, toggleMute]);

  // Drag & drop M3U files anywhere on the app
  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDraggingFile(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    if (e.relatedTarget === null) {
      setIsDraggingFile(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDraggingFile(false);

    const file = e.dataTransfer.files?.[0];
    if (file) void importPlaylistFile(file);
  };

  const importPlaylistFile = async (file: File) => {
    if (!/\.m3u8?$/i.test(file.name)) {
      window.alert(isEn ? 'Choose an M3U or M3U8 playlist.' : 'Выберите плейлист M3U или M3U8.');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      window.alert(isEn ? 'The playlist must be smaller than 10 MB.' : 'Плейлист должен быть меньше 10 МБ.');
      return;
    }
    try {
      const count = importM3UText(await file.text(), file.name);
      if (count > 0) {
        setSearchQuery(''); setSelectedCountry(null); setSelectedGenre('');
        setSourceTab('m3u'); setActiveView('stations');
      }
    } catch {
      window.alert(isEn ? 'Unable to read this playlist. Your current stations have not changed.' : 'Не удалось прочитать плейлист. Текущий список не изменён.');
    }
  };

  const searchWithoutFilters = () => {
    if (sourceTab !== 'all') skipNextAllEffectRef.current = true;
    setSelectedCountry(null); setSelectedGenre(''); setSourceTab('all');
    loadApiStations(true, { q: searchQuery, country: null, genre: '', offset: 0 });
  };

  const getListTitle = () => {
    if (sourceTab === 'favorites') return t('Избранные радиостанции');
    if (sourceTab === 'history') return t('Недавно прослушанные');
    if (sourceTab === 'm3u') return t('Список M3U');
    if (sourceTab === 'custom') return t('Пользовательские потоки');
    if (selectedCountry && selectedGenre)
      return `${localizeCountryItem(selectedCountry, isEn)} · ${localizeGenreLabel(selectedGenre, isEn)}`;
    if (selectedCountry) return t(`Станции: ${localizeCountryItem(selectedCountry, isEn)}`);
    if (selectedGenre) return t(`Жанр: ${localizeGenreLabel(selectedGenre, isEn)}`);
    if (searchQuery) return t(`Результаты поиска "${searchQuery}"`);
    return t('Популярный мировой эфир');
  };

  const handleToggleExpandPlayer = () => {
    setIsCollapsedToBubble(false);
    if (typeof window !== 'undefined' && window.innerWidth < 768) {
      setActiveView(prev => (prev === 'player' ? 'stations' : 'player'));
    } else {
      setActiveView(prev => (prev === 'both' ? 'stations' : 'both'));
    }
  };

  const showFeaturedStrip =
    sourceTab === 'all' && !searchQuery.trim() && !selectedCountry && !selectedGenre;

  return (
    <>
    <div
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      inert={genreDetails || countryDetails || siteInfo ? true : undefined}
      className="radio-app-viewport flex flex-col overflow-hidden bg-[var(--bg)] ocean-canvas text-[var(--text)] select-none"
    >
      {/* Top Header */}
      <Header
        onOpenCustomStationModal={() => setIsCustomModalOpen(true)}
        activeView={activeView}
        onViewChange={setActiveView}
        onHome={handleHome}
        onOpenM3U={() => m3uFileRef.current?.click()}
      />

      <input ref={m3uFileRef} data-playlist-input type="file" accept=".m3u,.m3u8,audio/x-mpegurl,application/vnd.apple.mpegurl" hidden onChange={e => {
        const file = e.currentTarget.files?.[0]; e.currentTarget.value = '';
        if (file) void importPlaylistFile(file);
      }} />
      {suggestion && (
        <React.Suspense fallback={null}>
          <LazyCatalogSuggestion kind={suggestion} initialName={suggestion === 'station' ? searchQuery : ''} onClose={() => setSuggestion(null)} />
        </React.Suspense>
      )}
      {/* Main Content Workspace */}
      <main className="flex-1 min-h-0 flex flex-col md:flex-row overflow-hidden relative">
        {/* Left/Primary Scrollable Column: Hero, Filters, Featured Cards, Station Catalog */}
        <section
          className={`min-w-0 min-h-0 flex-col md:h-full overflow-y-auto overflow-x-hidden station-scroll-container ${
            activeView === 'player' ? 'hidden' : 'flex flex-1'
          }`}
        >
          <SearchAndFilters
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            onSearchSubmit={() => {
              const trimmed = searchQuery.trim();
              if (trimmed && trimmed !== lastTrackedSearchRef.current) {
                lastTrackedSearchRef.current = trimmed;
                trackGoal('search', { query: trimmed });
              }
              if (sourceTab === 'all') {
                loadApiStations(true);
              }
              scrollWithinContainer(catalogHeadingRef.current);
            }}
            selectedCountry={selectedCountry}
            onSelectCountry={handleSelectCountry}
            countries={countries}
            selectedGenre={selectedGenre}
            onSelectGenre={handleSelectGenre}
            genres={genres}
            sourceTab={sourceTab}
            onSelectSourceTab={setSourceTab}
            favoritesCount={favorites.length}
            historyCount={history.length}
            m3uCount={m3uStations.length}
            customCount={customStations.length}
          />

          {showFeaturedStrip && (
            <FeaturedStations
              onSeeAll={() => {
                scrollWithinContainer(catalogHeadingRef.current);
              }}
            />
          )}

          {catalogError && sourceTab === 'all' && <div role="status" data-catalog-error data-catalog-fallback={catalogFallback || undefined} className="mx-4 my-3 p-3 rounded-xl border border-amber-400/40 text-sm">{catalogFallback === 'saved'
            ? (isEn ? 'The live catalogue is unavailable. Showing matches from the saved catalogue; this list may be incomplete. Stream availability is not guaranteed.' : 'Внешний каталог недоступен. Показаны совпадения из сохранённого каталога; список может быть неполным. Доступность эфиров не гарантируется.')
            : (isEn ? 'The station catalogue is temporarily unavailable. Any stations shown below are local fallback entries, not a complete search result.' : 'Каталог временно недоступен. Если ниже показаны станции, это локальный резерв, а не полный результат поиска.')}<button className="underline ml-3" onClick={() => loadApiStations(true)}>{isEn ? 'Retry' : 'Повторить'}</button></div>}
          {catalogError && catalogFallback === 'saved' && sourceTab === 'all' && !isLoading && displayStations.length === 0 && <p data-saved-search-empty className="mx-4 my-3 text-sm">{isEn ? 'No matches in the saved catalogue. This does not mean the station does not exist. Change the filters or retry the live catalogue.' : 'В сохранённом каталоге совпадений нет. Это не означает, что станции не существует. Измените фильтры или повторите запрос к внешнему каталогу.'}</p>}
          {sourceTab === 'all' && displayStations.some(s => s.searchMatch === 'similar') && <p data-similar-search role="status" className="mx-4 my-3 p-3 rounded-xl border border-[var(--line)] text-sm">{isEn ? 'Perhaps you meant: similar entries found using a simplified name. Check the station before listening; playback has not changed.' : 'Возможно, вы искали: похожие записи по упрощённому названию. Проверьте станцию перед прослушиванием; текущий эфир не изменён.'}</p>}
          {handoffError&&<p role="status" data-country-handoff-error className="mx-4 my-3 text-sm text-[var(--dim)]">{isEn?'The requested station could not be opened. No other station was substituted.':'Не удалось открыть запрошенную станцию. Другой эфир не подставлен.'}</p>}
          <StationList
            hideEmptyMessage
            stations={displayStations}
            isLoading={isLoading && sourceTab === 'all'}
            hasMore={hasMore && sourceTab === 'all'}
            onLoadMore={() => loadApiStations(false)}
            onRefresh={handleRefreshStations}
            isRefreshing={(isLoading || isVerifyingCatalog) && sourceTab === 'all' ? isLoading : isVerifyingSaved}
            listTitle={getListTitle()}
            headingRef={catalogHeadingRef}
            onProbeStation={sourceTab === 'all' ? probeVisibleStation : undefined}
            streamStatuses={streamStatuses}
            isVerifyingStreams={((isLoading || isVerifyingCatalog) && sourceTab === 'all') || isVerifyingSaved}
          />

          {!isLoading && (!catalogError || sourceTab !== 'all') && displayStations.length === 0 && <section data-empty-search className="mx-4 my-4 p-6 rounded-2xl border border-[var(--line)] bg-[var(--surface)]/60 text-sm space-y-4">
            <h3 className="text-xl font-bold">{isEn ? `We could not find “${searchQuery || 'a matching station'}”` : `Не нашли «${searchQuery || 'подходящую станцию'}»`}</h3>
            <p className="text-[var(--dim)]">{isEn ? 'No matching entry was found. Try a shorter name or remove the frequency. The station may be missing from this catalogue or offer only an HTTP stream.' : 'Не нашли подходящую запись. Попробуйте сократить название или убрать частоту. Станция может отсутствовать в нашем каталоге либо иметь только HTTP-поток.'}</p>
            {(selectedCountry || selectedGenre || sourceTab !== 'all') && <button onClick={searchWithoutFilters} className="underline mr-4">{isEn ? 'Search without filters' : 'Искать без фильтров'}</button>}
            {withoutFrequency(searchQuery) && withoutFrequency(searchQuery) !== searchQuery.trim() && <button className="underline mr-4" onClick={() => setSearchQuery(withoutFrequency(searchQuery))}>{isEn ? 'Search without frequency' : 'Искать без частоты'}</button>}
            <button className="underline mr-4" onClick={() => setSuggestion('station')}>{isEn ? 'Suggest a station' : 'Предложить станцию'}</button>
            <button className="underline" onClick={() => setSuggestion('genre')}>{isEn ? 'Suggest a genre' : 'Предложить жанр'}</button>
          </section>}
          <SiteFooter onOpenInfo={setSiteInfo} onSuggestStation={() => setSuggestion('station')} onOpenGenre={setGenreDetails} onOpenCountry={setCountryDetails} onUploadM3U={() => m3uFileRef.current?.click()} onSuggestGenre={() => setSuggestion('genre')} />
        </section>

        {/* Right/Full Column: Expandable Player Panel */}
        <aside
          className={`min-w-0 min-h-0 flex-col border-t md:border-t-0 border-[var(--line)] shadow-xl md:shadow-none z-20 overflow-hidden ${
            isCollapsedToBubble ? 'hidden' : activeView === 'stations' ? 'hidden' : 'flex'
          } ${
            activeView === 'player'
              ? 'flex-1 w-full h-full'
              : 'w-full h-[50%] md:h-full md:w-[340px] lg:w-[380px] shrink-0'
          }`}
        >
          {isDetached ? (
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center gap-3 bg-[var(--surface)]">
              <div className="w-12 h-12 rounded-2xl bg-[var(--primary-soft)] text-[var(--primary)] flex items-center justify-center">
                <ExternalLink className="w-6 h-6 stroke-[2.5]" />
              </div>
              <h3 className="text-base font-bold text-[var(--text)]">{t("Плеер в отдельном окне")}</h3>
              <p className="text-xs text-[var(--dim)] max-w-xs leading-relaxed">
                {t("Плавающее окно поверх всех приложений и вкладок браузера. Вы можете закрыть его или вернуть плеер на страницу.")}
              </p>
              <button
                type="button"
                onClick={restorePictureInPicture}
                className="mt-2 h-9 px-4 text-xs font-semibold rounded-full bg-[var(--primary)] text-[var(--primary-ink)] shadow-md shadow-[var(--primary-glow)] hover:brightness-105 transition-all cursor-pointer"
              >
                {t("Вернуть плеер сюда")}
              </button>
            </div>
          ) : shouldRenderPlayerPanel ? (
            <React.Suspense
              fallback={<div className="flex-1 min-h-0 bg-[var(--surface)]" aria-busy="true" />}
            >
              <LazyPlayerPanel
                onBackToStations={() => setActiveView('stations')}
                isFullView={activeView === 'player'}
              />
            </React.Suspense>
          ) : null}
        </aside>
      </main>

      {/* Bottom Docked Glass Mini-Player Bar (shown when browsing stations and not collapsed to bubble) */}
      {activeView !== 'player' && !isCollapsedToBubble && (
        <BottomPlayerBar
          activeView={activeView}
          onToggleExpand={handleToggleExpandPlayer}
        />
      )}

      {/* Floating draggable Bubble */}
      <FloatingBubble />

      {/* Custom Station Modal */}
      {isCustomModalOpen && (
        <React.Suspense fallback={null}>
          <LazyCustomStationModal
            isOpen={isCustomModalOpen}
            onClose={() => setIsCustomModalOpen(false)}
          />
        </React.Suspense>
      )}

      {/* Drag & Drop Overlay */}
      {isDraggingFile && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex flex-col items-center justify-center gap-3 pointer-events-none animate-fade-in text-center p-6">
          <div className="w-16 h-16 rounded-2xl bg-[var(--primary)] text-[var(--primary-ink)] flex items-center justify-center shadow-xl shadow-[var(--primary-glow)]">
            <UploadCloud className="w-8 h-8" />
          </div>
          <p className="text-lg font-bold text-white">{t("Отпустите .m3u / .m3u8 файл")}</p>
          <p className="text-xs text-white/70 max-w-sm">
            {t("Плейлист автоматически распарсится и добавится в ваш список радиостанций")}
          </p>
        </div>
      )}

      {/* Floating Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-20 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-full bg-[var(--surface)] text-[var(--text)] border border-[var(--primary-line)] shadow-2xl text-xs font-semibold max-w-md text-center pointer-events-none animate-fade-in flex items-center gap-2">
          <Radio className="w-3.5 h-3.5 text-[var(--primary)] shrink-0" />
          <span>{t(toastMessage)}</span>
        </div>
      )}

      {/* Render Player in Document PiP window when detached */}
      {pipWindow && pipWindow.document && pipWindow.document.body && createPortal(
        <div className="h-full w-full flex flex-col bg-[var(--surface)] text-[var(--text)] overflow-hidden">
          <React.Suspense fallback={<div className="h-full w-full" aria-busy="true" />}>
            <LazyPlayerPanel
              isFullView={true}
              onBackToStations={restorePictureInPicture}
            />
          </React.Suspense>
        </div>,
        pipWindow.document.body
      )}
    </div>
    {siteInfo && createPortal(
      <React.Suspense fallback={null}>
        <LazySiteInfo selected={siteInfo} onClose={() => setSiteInfo(null)} onOpen={setSiteInfo} />
      </React.Suspense>,
      document.body
    )}
    {countryDetails && createPortal(
      <React.Suspense fallback={null}>
        <LazyCountryDetails
          selected={countryDetails}
          onClose={() => setCountryDetails(null)}
          onSelect={country => {
            setCountryDetails(null);
            const code = country.code.toUpperCase();
            handleSelectCountry(countries.find(c => c.code.toUpperCase() === code) || { code, nameRu: country.name, nameEn: country.name, stationCount: 0, flag: String.fromCodePoint(...code.split('').map(c => c.charCodeAt(0) + 127397)) });
            requestAnimationFrame(() => scrollWithinContainer(catalogHeadingRef.current));
          }}
        />
      </React.Suspense>,
      document.body
    )}
    {genreDetails && createPortal(
      <React.Suspense fallback={null}>
        <LazyGenreDetails
          selected={genreDetails}
          onClose={() => setGenreDetails(null)}
          onOpen={setGenreDetails}
          onSelect={slug => {
            setGenreDetails(null); handleSelectGenre(slug);
            requestAnimationFrame(() => scrollWithinContainer(catalogHeadingRef.current));
          }}
        />
      </React.Suspense>,
      document.body
    )}
    </>
  );
};

export default function App() {
  return (
    <I18nProvider>
      <ErrorBoundary>
        <RadioProvider>
          <StationDetailsProvider><RadioAppInner /></StationDetailsProvider>
          {/* Плашка «есть английская версия» — только для гостей не из СНГ.
              Никогда не редиректит, данные берёт из /api/lang-hint. */}
          <LangNotice />
        </RadioProvider>
      </ErrorBoundary>
    </I18nProvider>
  );
}
