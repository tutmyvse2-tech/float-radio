import { useI18n } from '../i18n';
/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useRef, useEffect, useMemo } from 'react';
import { Search, Globe, Music2, X, Star, Check, Trash2, ChevronDown } from 'lucide-react';
import { CountryItem, GenreItem, SourceTab } from '../types';
import { localizeCountryItem, localizeGenreLabel } from '../utils/localize';
import { useRadio } from '../context/RadioContext';
import { GenreIcon } from './GenreIcon';
import { searchGenres } from '../services/radioApi';
const HERO_RADIO_IMAGE = '/assets/hero-radio-1376.webp';
const HERO_RADIO_IMAGESET = '/assets/hero-radio-768.webp 768w, /assets/hero-radio-1376.webp 1376w';
const HERO_RADIO_SIZES = '(min-width: 768px) 64vw, 100vw';

const normalizeGenreSearchText = (value: string): string => value
  .normalize('NFKD')
  .replace(/[\u0300-\u036f]/g, '')
  .toLocaleLowerCase('ru')
  .replace(/ё/g, 'е')
  .trim();

const genreMatchesSearch = (genre: GenreItem, query: string): boolean => {
  const q = normalizeGenreSearchText(query);
  return !q || [genre.tag, genre.nameRu, localizeGenreLabel(genre.tag, true)]
    .some(value => normalizeGenreSearchText(value).includes(q));
};

interface SearchAndFiltersProps {
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onSearchSubmit?: () => void;
  selectedCountry: CountryItem | null;
  onSelectCountry: (c: CountryItem | null) => void;
  countries: CountryItem[];
  selectedGenre: string;
  onSelectGenre: (genre: string) => void;
  genres: GenreItem[];
  sourceTab: SourceTab;
  onSelectSourceTab: (tab: SourceTab) => void;
  favoritesCount: number;
  historyCount: number;
  m3uCount: number;
  customCount: number;
}

export const SearchAndFilters: React.FC<SearchAndFiltersProps> = ({
  searchQuery,
  onSearchChange,
  onSearchSubmit,
  selectedCountry,
  onSelectCountry,
  countries,
  selectedGenre,
  onSelectGenre,
  genres,
  sourceTab,
  onSelectSourceTab,
  favoritesCount,
  historyCount,
  customCount
}) => {

  const { t, isEn, lang } = useI18n();
  const [countryDropOpen, setCountryDropOpen] = useState(false);
  const [genreDropOpen, setGenreDropOpen] = useState(false);
  const [countrySearch, setCountrySearch] = useState('');
  const [genreSearch, setGenreSearch] = useState('');
  const [remoteGenreResults, setRemoteGenreResults] = useState<GenreItem[]>([]);
  const [remoteGenreQuery, setRemoteGenreQuery] = useState('');
  const [remoteGenreLoading, setRemoteGenreLoading] = useState(false);
  const [favoriteCountryCodes, setFavoriteCountryCodes] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem('float_fav_countries');
      return saved ? JSON.parse(saved) : ['RU', 'US', 'FR', 'CH', 'DE', 'GB', 'FI'];
    } catch {
      return ['RU', 'US', 'FR', 'CH', 'DE', 'GB', 'FI'];
    }
  });

  const [favoriteGenreTags, setFavoriteGenreTags] = useState<string[]>(() => {
    try {
      const explicit = localStorage.getItem('float_fav_genres_explicit');
      if (explicit) return JSON.parse(explicit);

      const saved = localStorage.getItem('float_fav_genres');
      if (saved) {
        const parsed = JSON.parse(saved);
        const legacyDefault = ['rock', 'jazz', 'electronic', 'ambient', 'lofi', 'classical', 'synthwave', 'pop'];
        if (Array.isArray(parsed) && parsed.length === legacyDefault.length && parsed.every((v, i) => v === legacyDefault[i])) {
          return [];
        }
        return Array.isArray(parsed) ? parsed : [];
      }
      return [];
    } catch {
      return [];
    }
  });

  const { clearHistory } = useRadio();
  const [showClearHistoryModal, setShowClearHistoryModal] = useState(false);
  const historyPressTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isLongPressRef = useRef(false);

  const countryRef = useRef<HTMLDivElement>(null);
  const genreRef = useRef<HTMLDivElement>(null);

  const handleHistoryPressStart = () => {
    isLongPressRef.current = false;
    if (historyPressTimerRef.current) clearTimeout(historyPressTimerRef.current);
    historyPressTimerRef.current = setTimeout(() => {
      isLongPressRef.current = true;
      setShowClearHistoryModal(true);
    }, 500);
  };

  const handleHistoryPressEnd = () => {
    if (historyPressTimerRef.current) {
      clearTimeout(historyPressTimerRef.current);
      historyPressTimerRef.current = null;
    }
  };

  const handleHistoryClick = (e: React.MouseEvent) => {
    if (isLongPressRef.current) {
      e.preventDefault();
      e.stopPropagation();
      isLongPressRef.current = false;
      return;
    }
    onSelectSourceTab('history');
  };

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (countryRef.current && !countryRef.current.contains(e.target as Node)) {
        setCountryDropOpen(false);
      }
      if (genreRef.current && !genreRef.current.contains(e.target as Node)) {
        setGenreDropOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const toggleFavoriteCountry = (code: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setFavoriteCountryCodes(prev => {
      const next = prev.includes(code) ? prev.filter(c => c !== code) : [...prev, code];
      try {
        localStorage.setItem('float_fav_countries', JSON.stringify(next));
      } catch {
        // guard
      }
      return next;
    });
  };

  const toggleFavoriteGenre = (tag: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setFavoriteGenreTags(prev => {
      const next = prev.includes(tag) ? prev.filter(t => t !== tag) : [...prev, tag];
      try {
        localStorage.setItem('float_fav_genres_explicit', JSON.stringify(next));
        localStorage.setItem('float_fav_genres', JSON.stringify(next));
      } catch {
        // guard
      }
      return next;
    });
  };

  // Filtered countries with favorite pinned top
  const filteredCountries = useMemo(() => {
    const q = countrySearch.trim().toLowerCase();
    const matches = countries.filter(c => {
      if (!q) return true;
      return (
        c.nameRu.toLowerCase().includes(q) ||
        c.nameEn.toLowerCase().includes(q) ||
        c.code.toLowerCase().includes(q)
      );
    });

    const favs = matches.filter(c => favoriteCountryCodes.includes(c.code));
    const rest = matches.filter(c => !favoriteCountryCodes.includes(c.code));

    return { favs, rest };
  }, [countries, countrySearch, favoriteCountryCodes]);

  const activeRemoteGenreResults = remoteGenreQuery === genreSearch.trim() ? remoteGenreResults : [];
  const genreItems = useMemo(() => {
    const unique = new Map<string, GenreItem>();
    for (const item of [...genres, ...activeRemoteGenreResults]) unique.set(item.tag.toLowerCase(), item);
    return [...unique.values()];
  }, [genres, activeRemoteGenreResults]);

  // Search the full Radio Browser tag index on demand and merge it with the top-300 list.
  useEffect(() => {
    const query = genreSearch.trim();
    if (!genreDropOpen || query.length < 3) {
      setRemoteGenreResults([]);
      setRemoteGenreQuery('');
      setRemoteGenreLoading(false);
      return;
    }

    const controller = new AbortController();
    let active = true;
    setRemoteGenreResults([]);
    setRemoteGenreQuery(query);
    setRemoteGenreLoading(true);
    const timer = setTimeout(() => {
      void searchGenres(query, controller.signal).then(results => {
        if (!active || controller.signal.aborted) return;
        setRemoteGenreResults(results);
        setRemoteGenreLoading(false);
      }).catch(() => {
        if (!active || controller.signal.aborted) return;
        setRemoteGenreResults([]);
        setRemoteGenreLoading(false);
      });
    }, 250);

    return () => {
      active = false;
      clearTimeout(timer);
      controller.abort();
    };
  }, [genreDropOpen, genreSearch]);

  // Filter genres (including on-demand tag results) with favorites pinned top.
  const filteredGenres = useMemo(() => {
    const matches = genreItems.filter(g => genreMatchesSearch(g, genreSearch));
    const favs = matches.filter(g => favoriteGenreTags.includes(g.tag));
    const rest = matches.filter(g => !favoriteGenreTags.includes(g.tag));
    return { favs, rest };
  }, [genreItems, genreSearch, favoriteGenreTags]);

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSearchSubmit?.();
  };

  return (
    <div className="px-3 sm:px-6 pt-3 sm:pt-4 flex flex-col gap-3 shrink-0">
      {/* Atmospheric Oceanic Hero Banner */}
      <div className="relative rounded-2xl border border-[var(--line)] bg-[#061024] shadow-[var(--shadow)] p-4 sm:p-6 md:p-7">
        {/* Background artwork layer (clipped inside rounded card without clipping dropdowns) */}
        <div className="absolute inset-0 overflow-hidden rounded-2xl pointer-events-none">
          {/* Deep midnight gradient base */}
          <div className="absolute inset-0 bg-gradient-to-br from-[#050C1B] via-[#091733] to-[#0C1D40]" />

          {/* Right-side hero portrait with smooth atmospheric edge blending */}
          <img
            src={HERO_RADIO_IMAGE}
            srcSet={HERO_RADIO_IMAGESET}
            sizes={HERO_RADIO_SIZES}
            width={1376}
            height={768}
            fetchPriority="high"
            loading="eager"
            decoding="async"
            alt=""
            aria-hidden="true"
            referrerPolicy="no-referrer"
            className="absolute right-0 top-0 h-full w-full sm:w-[75%] md:w-[64%] object-cover object-right opacity-55 sm:opacity-85"
            onError={e => {
              (e.target as HTMLElement).style.display = 'none';
            }}
          />

          {/* Seamless left-to-right dark gradient mask so headline & search bar pop */}
          <div className="absolute inset-0 bg-gradient-to-r from-[#050C1B] via-[#061024]/88 sm:via-[#061024]/72 to-transparent" />
          <div className="absolute inset-0 bg-gradient-to-t from-[#050C1B]/75 via-transparent to-[#050C1B]/30" />

          {/* Subtle cyan atmospheric aura */}
          <div className="absolute -left-16 -bottom-16 w-64 h-64 rounded-full bg-[#14F1D9]/10 blur-3xl" />
        </div>

        {/* Hero Foreground Content */}
        <div className="relative z-20 max-w-2xl flex flex-col gap-3 sm:gap-4">
          <div>
            <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight leading-none">
              <span className="text-white">Float </span>
              <span className="text-[#14F1D9]">Radio</span>
            </h1>
            <p className="text-xs sm:text-base text-slate-200/90 font-medium mt-1.5">
              {t("Твоя музыка. Всегда с тобой.")}
            </p>
            <p className="text-xs sm:text-sm text-slate-300/90 font-medium mt-1.5 leading-snug max-w-xl">
              {t("Слушай радио фоном во время работы или учёбы — плавающий плеер под рукой.")}
            </p>
          </div>

          {/* Pill Search Bar */}
          <form
            onSubmit={handleFormSubmit}
            className="flex items-center gap-1.5 rounded-full bg-[#09152B]/85 backdrop-blur-md border border-cyan-400/25 focus-within:border-[#14F1D9] p-1 pl-3 sm:pl-4 shadow-[0_8px_32px_rgba(0,0,0,0.4)] transition-colors"
          >
            <Search className="w-4 h-4 text-slate-400 shrink-0 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={e => onSearchChange(e.target.value)}
              placeholder={t("Поиск станций, жанров или треков...")}
              className="flex-1 min-w-0 bg-transparent text-xs sm:text-sm text-white placeholder-slate-400 focus:outline-none py-1.5 sm:py-2"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                className="p-1.5 text-slate-400 hover:text-white transition-colors shrink-0 cursor-pointer"
                aria-label={t("Очистить поиск")}
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
            <button
              type="submit"
              className="h-8 sm:h-9 px-3.5 sm:px-5 rounded-full bg-[#14F1D9] hover:brightness-110 active:scale-95 text-[#041218] text-xs sm:text-sm font-bold transition-all shadow-[0_0_20px_rgba(20,241,217,0.35)] shrink-0 cursor-pointer"
            >
              {t("Поиск")}
            </button>
          </form>

          {/* Country & Genre Dropdown Triggers inside Hero */}
          <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2">
            {/* Country Dropdown */}
            <div className="relative min-w-0 sm:w-52" ref={countryRef}>
              <button
                type="button"
                onClick={() => {
                  setCountryDropOpen(prev => !prev);
                  setGenreDropOpen(false);
                }}
                className={`w-full h-9 px-3 sm:px-3.5 rounded-full border flex items-center justify-between text-xs font-semibold transition-all cursor-pointer backdrop-blur-md ${
                  selectedCountry
                    ? 'bg-[#14F1D9] text-[#041218] border-[#14F1D9] shadow-[0_0_16px_rgba(20,241,217,0.35)]'
                    : 'bg-[#0B1933]/85 hover:bg-[#112447] text-slate-100 border-white/15'
                }`}
              >
                <div className="flex items-center gap-1.5 sm:gap-2 truncate">
                  {selectedCountry ? (
                    <>
                      <span className="text-sm">{selectedCountry.flag}</span>
                      <span className="truncate">{localizeCountryItem(selectedCountry, isEn)}</span>
                    </>
                  ) : (
                    <>
                      <Globe className="w-3.5 h-3.5 text-[#14F1D9] shrink-0" />
                      <span className="truncate">{t("Все страны")}</span>
                    </>
                  )}
                </div>
                {selectedCountry ? (
                  <span
                    onClick={e => {
                      e.stopPropagation();
                      onSelectCountry(null);
                    }}
                    className="p-0.5 hover:bg-black/15 rounded-full shrink-0"
                    title={t("Сбросить страну")}
                  >
                    <X className="w-3.5 h-3.5" />
                  </span>
                ) : (
                  <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0 ml-1" />
                )}
              </button>

              {countryDropOpen && (
                <div className="absolute left-0 top-full mt-2 max-h-72 w-64 sm:w-72 rounded-2xl bg-[var(--surface)] border border-[var(--line)] shadow-[var(--shadow)] flex flex-col z-50 animate-fade-in">
                  <div className="p-2 border-b border-[var(--line)]">
                    <input
                      type="text"
                      value={countrySearch}
                      onChange={e => setCountrySearch(e.target.value)}
                      placeholder={t("Поиск страны...")}
                      className="w-full h-8 px-3 rounded-xl bg-[var(--surface2)] text-xs text-[var(--text)] outline-none border border-transparent focus:border-[var(--primary)]"
                      autoFocus
                    />
                  </div>

                  <div className="overflow-y-auto p-1.5 flex-1">
                    <button
                      type="button"
                      onClick={() => {
                        onSelectCountry(null);
                        setCountryDropOpen(false);
                      }}
                      className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-xl text-xs transition-colors cursor-pointer ${
                        !selectedCountry
                          ? 'bg-[var(--primary-soft)] text-[var(--primary)] font-semibold'
                          : 'hover:bg-[var(--surface2)] text-[var(--text)]'
                      }`}
                    >
                      <span className="flex items-center gap-2">
                        <span>🌐</span> {t("Все страны")}
                      </span>
                      {!selectedCountry && <Check className="w-3.5 h-3.5" />}
                    </button>

                    {filteredCountries.favs.length > 0 && (
                      <>
                        <div className="px-2.5 py-1 text-[10px] uppercase font-bold tracking-wider text-amber-400 mt-1">
                          {t("★ Избранные страны")}
                        </div>
                        {filteredCountries.favs.map(c => (
                          <button
                            type="button"
                            key={c.code}
                            onClick={() => {
                              onSelectCountry(c);
                              setCountryDropOpen(false);
                            }}
                            className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-xl text-xs transition-colors cursor-pointer ${
                              selectedCountry?.code === c.code
                                ? 'bg-[var(--primary-soft)] text-[var(--primary)] font-semibold'
                                : 'hover:bg-[var(--surface2)] text-[var(--text)]'
                            }`}
                          >
                            <span className="flex items-center gap-2 truncate">
                              <span>{c.flag}</span>
                              <span className="truncate">{localizeCountryItem(c, isEn)}</span>
                            </span>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <span className="text-[10px] text-[var(--dim)]">{c.stationCount}</span>
                              <span
                                onClick={e => toggleFavoriteCountry(c.code, e)}
                                className="p-1 hover:text-amber-400 text-amber-400"
                              >
                                <Star className="w-3.5 h-3.5 fill-current" />
                              </span>
                            </div>
                          </button>
                        ))}
                      </>
                    )}

                    <div className="px-2.5 py-1 text-[10px] uppercase font-bold tracking-wider text-[var(--dim)] mt-1">
                      {t("Остальные страны")}
                    </div>
                    {filteredCountries.rest.map(c => (
                      <button
                        type="button"
                        key={c.code}
                        onClick={() => {
                          onSelectCountry(c);
                          setCountryDropOpen(false);
                        }}
                        className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-xl text-xs transition-colors cursor-pointer ${
                          selectedCountry?.code === c.code
                            ? 'bg-[var(--primary-soft)] text-[var(--primary)] font-semibold'
                            : 'hover:bg-[var(--surface2)] text-[var(--text)]'
                        }`}
                      >
                        <span className="flex items-center gap-2 truncate">
                          <span>{c.flag}</span>
                          <span className="truncate">{localizeCountryItem(c, isEn)}</span>
                        </span>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <span className="text-[10px] text-[var(--dim)]">{c.stationCount}</span>
                          <span
                            onClick={e => toggleFavoriteCountry(c.code, e)}
                            className="p-1 text-[var(--dim)] hover:text-amber-400"
                          >
                            <Star className="w-3.5 h-3.5" />
                          </span>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Genre Dropdown */}
            <div className="relative min-w-0 sm:w-52" ref={genreRef}>
              <button
                type="button"
                onClick={() => {
                  setGenreDropOpen(prev => !prev);
                  setCountryDropOpen(false);
                }}
                className={`w-full h-9 px-3 sm:px-3.5 rounded-full border flex items-center justify-between text-xs font-semibold transition-all cursor-pointer backdrop-blur-md ${
                  selectedGenre
                    ? 'bg-[#14F1D9] text-[#041218] border-[#14F1D9] shadow-[0_0_16px_rgba(20,241,217,0.35)]'
                    : 'bg-[#0B1933]/85 hover:bg-[#112447] text-slate-100 border-white/15'
                }`}
              >
                <div className="flex items-center gap-1.5 sm:gap-2 truncate">
                  <Music2 className={`w-3.5 h-3.5 shrink-0 ${selectedGenre ? 'text-[#041218]' : 'text-[#14F1D9]'}`} />
                  <span className="truncate">
                    {selectedGenre ? localizeGenreLabel(selectedGenre, isEn) : t('Все жанры')}
                  </span>
                </div>
                {selectedGenre ? (
                  <span
                    onClick={e => {
                      e.stopPropagation();
                      onSelectGenre('');
                    }}
                    className="p-0.5 hover:bg-black/15 rounded-full shrink-0"
                    title={t("Сбросить жанр")}
                  >
                    <X className="w-3.5 h-3.5" />
                  </span>
                ) : (
                  <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0 ml-1" />
                )}
              </button>

              {genreDropOpen && (
                <div className="absolute right-0 sm:left-0 top-full mt-2 max-h-72 w-64 sm:w-72 rounded-2xl bg-[var(--surface)] border border-[var(--line)] shadow-[var(--shadow)] flex flex-col z-50 animate-fade-in">
                  <div className="p-2 border-b border-[var(--line)]">
                    <input
                      type="text"
                      value={genreSearch}
                      onChange={e => setGenreSearch(e.target.value)}
                      placeholder={t("Поиск жанра...")}
                      className="w-full h-8 px-3 rounded-xl bg-[var(--surface2)] text-xs text-[var(--text)] outline-none border border-transparent focus:border-[var(--primary)]"
                      autoFocus
                    />
                  </div>

                  <div className="overflow-y-auto p-1.5 flex-1">
                    <button
                      type="button"
                      onClick={() => {
                        onSelectGenre('');
                        setGenreDropOpen(false);
                      }}
                      className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-xl text-xs transition-colors cursor-pointer ${
                        !selectedGenre
                          ? 'bg-[var(--primary-soft)] text-[var(--primary)] font-semibold'
                          : 'hover:bg-[var(--surface2)] text-[var(--text)]'
                      }`}
                    >
                      <span>{t("Все жанры")}</span>
                      {!selectedGenre && <Check className="w-3.5 h-3.5" />}
                    </button>

                    {filteredGenres.favs.length > 0 && (
                      <>
                        <div className="px-2.5 py-1 text-[10px] uppercase font-bold tracking-wider text-amber-400 mt-1">
                          {t("★ Избранные жанры")}
                        </div>
                        {filteredGenres.favs.map(g => (
                          <button
                            type="button"
                            key={g.tag}
                            onClick={() => {
                              onSelectGenre(g.tag);
                              setGenreDropOpen(false);
                            }}
                            className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-xl text-xs transition-colors cursor-pointer ${
                              selectedGenre === g.tag
                                ? 'bg-[var(--primary-soft)] text-[var(--primary)] font-semibold'
                                : 'hover:bg-[var(--surface2)] text-[var(--text)]'
                            }`}
                          >
                            <span className="truncate">{localizeGenreLabel(g.tag, isEn)}</span>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <span className="text-[10px] text-[var(--dim)] tabular-nums">{g.count}</span>
                              <span
                                onClick={e => toggleFavoriteGenre(g.tag, e)}
                                className="p-1 hover:text-amber-400 text-amber-400"
                                title={t("Удалить из избранных жанров")}
                              >
                                <Star className="w-3.5 h-3.5 fill-current" />
                              </span>
                            </div>
                          </button>
                        ))}
                      </>
                    )}

                    <div className="px-2.5 py-1 text-[10px] uppercase font-bold tracking-wider text-[var(--dim)] mt-1">
                      {filteredGenres.favs.length > 0 ? t('Остальные жанры') : t('Жанры каталога')}
                    </div>
                    {remoteGenreLoading && (
                      <div className="px-2.5 py-2 text-xs text-[var(--dim)]">
                        {isEn ? 'Searching tags…' : 'Ищем теги…'}
                      </div>
                    )}
                    {!remoteGenreLoading && genreSearch.trim() && filteredGenres.favs.length === 0 && filteredGenres.rest.length === 0 && (
                      <div className="px-2.5 py-2 text-xs text-[var(--dim)]">
                        {isEn ? 'No matching tags found' : 'Подходящие теги не найдены'}
                      </div>
                    )}
                    {filteredGenres.rest.map(g => (
                      <button
                        type="button"
                        key={g.tag}
                        onClick={() => {
                          onSelectGenre(g.tag);
                          setGenreDropOpen(false);
                        }}
                        className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-xl text-xs transition-colors cursor-pointer ${
                          selectedGenre === g.tag
                            ? 'bg-[var(--primary-soft)] text-[var(--primary)] font-semibold'
                            : 'hover:bg-[var(--surface2)] text-[var(--text)]'
                        }`}
                      >
                        <span className="truncate">{localizeGenreLabel(g.tag, isEn)}</span>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <span className="text-[10px] text-[var(--dim)] tabular-nums">{g.count}</span>
                          <span
                            onClick={e => toggleFavoriteGenre(g.tag, e)}
                            className="p-1 text-[var(--dim)] hover:text-amber-400"
                            title={t("Добавить в избранные жанры")}
                          >
                            <Star className="w-3.5 h-3.5" />
                          </span>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Source Segment Tabs & User-Starred Favorite Genres Row */}
      <div className="flex items-center gap-2 overflow-x-auto pb-0.5 no-scrollbar">
        {/* Source tabs */}
        <div className="flex items-center gap-1 p-1 bg-[var(--surface)]/90 rounded-full shrink-0 border border-[var(--line)]">
          <button
            type="button"
            onClick={() => onSelectSourceTab('all')}
            className={`px-3 sm:px-4 py-1 sm:py-1.5 text-[11px] sm:text-xs font-bold rounded-full transition-all whitespace-nowrap cursor-pointer ${
              sourceTab === 'all'
                ? 'bg-[var(--primary)] text-[var(--primary-ink)] shadow-[0_0_16px_var(--primary-glow)]'
                : 'text-[var(--dim)] hover:text-[var(--text)]'
            }`}
          >
            {t("Все")}
          </button>

          <button
            type="button"
            onClick={() => onSelectSourceTab('favorites')}
            className={`px-3 sm:px-4 py-1 sm:py-1.5 text-[11px] sm:text-xs font-bold rounded-full transition-all whitespace-nowrap flex items-center gap-1.5 cursor-pointer ${
              sourceTab === 'favorites'
                ? 'bg-[var(--primary)] text-[var(--primary-ink)] shadow-[0_0_16px_var(--primary-glow)]'
                : 'text-[var(--dim)] hover:text-[var(--text)]'
            }`}
          >
            <span>{t("Избранное")}</span>
            {favoritesCount > 0 && (
              <span className="text-[10px] font-mono tabular-nums opacity-80">
                {favoritesCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onPointerDown={handleHistoryPressStart}
            onPointerUp={handleHistoryPressEnd}
            onPointerLeave={handleHistoryPressEnd}
            onTouchStart={handleHistoryPressStart}
            onTouchEnd={handleHistoryPressEnd}
            onContextMenu={e => {
              e.preventDefault();
              handleHistoryPressEnd();
              setShowClearHistoryModal(true);
            }}
            onClick={handleHistoryClick}
            className={`px-3 sm:px-4 py-1 sm:py-1.5 text-[11px] sm:text-xs font-bold rounded-full transition-all whitespace-nowrap flex items-center gap-1.5 select-none cursor-pointer ${
              sourceTab === 'history'
                ? 'bg-[var(--primary)] text-[var(--primary-ink)] shadow-[0_0_16px_var(--primary-glow)]'
                : 'text-[var(--dim)] hover:text-[var(--text)]'
            }`}
            title={t("История (Длительное нажатие: очистить за день, неделю, месяц)")}
          >
            <span>{t("История")}</span>
            {historyCount > 0 && (
              <span className="text-[10px] font-mono tabular-nums opacity-80">
                {historyCount}
              </span>
            )}
          </button>

          {customCount > 0 && (
            <button
              type="button"
              onClick={() => onSelectSourceTab('custom')}
              className={`px-3 sm:px-4 py-1 sm:py-1.5 text-[11px] sm:text-xs font-bold rounded-full transition-all whitespace-nowrap flex items-center gap-1.5 cursor-pointer ${
                sourceTab === 'custom'
                  ? 'bg-[var(--primary)] text-[var(--primary-ink)] shadow-[0_0_16px_var(--primary-glow)]'
                  : 'text-[var(--dim)] hover:text-[var(--text)]'
              }`}
            >
              <span>{t("Свои")}</span>
              <span className="text-[10px] font-mono tabular-nums opacity-80">{customCount}</span>
            </button>
          )}
        </div>

        {/* User-Starred Favorite Genres ONLY (never shows non-starred genres) */}
        {favoriteGenreTags.length > 0 && (
          <>
            <div className="h-5 w-[1px] bg-[var(--line)] shrink-0" />
            <div className="flex items-center gap-1.5 shrink-0">
              {favoriteGenreTags.map(tag => {
                const isSelected = selectedGenre === tag;
                return (
                  <div
                    key={tag}
                    onClick={() => onSelectGenre(isSelected ? '' : tag)}
                    className={`h-8 pl-3 pr-2 text-xs font-semibold rounded-full whitespace-nowrap border transition-all flex items-center gap-1.5 cursor-pointer ${
                      isSelected
                        ? 'bg-[var(--primary)] text-[var(--primary-ink)] border-[var(--primary)] shadow-[0_0_14px_var(--primary-glow)]'
                        : 'bg-[var(--surface)] text-[var(--text)] border-[var(--line)] hover:border-[var(--primary-line)]'
                    }`}
                    role="button"
                    tabIndex={0}
                    aria-pressed={isSelected}
                    onKeyDown={e => { if (e.target !== e.currentTarget) return; if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onSelectGenre(isSelected ? '' : tag); } }}
                    title={isSelected ? t(`Фильтр по жанру: ${localizeGenreLabel(tag, isEn)}`) : t(`Избранный жанр (фильтр выключен): ${localizeGenreLabel(tag, isEn)}`)}
                  >
                    <GenreIcon
                      genre={tag}
                      className={`w-3.5 h-3.5 shrink-0 ${
                        isSelected ? 'text-[var(--primary-ink)]' : 'text-[var(--primary)]'
                      }`}
                    />
                    <span>{localizeGenreLabel(tag, isEn)}</span>
                    <button
                      type="button"
                      onClick={e => toggleFavoriteGenre(tag, e)}
                      className="p-0.5 hover:text-red-400 opacity-65 hover:opacity-100 transition-opacity ml-0.5 rounded-full cursor-pointer"
                      title={t("Удалить из избранных жанров")}
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </div>

      {/* Clear History Modal Dialog */}
      {showClearHistoryModal && (
        <div
          className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setShowClearHistoryModal(false)}
        >
          <div
            className="w-full max-w-sm rounded-2xl bg-[var(--surface)] border border-[var(--line)] shadow-2xl p-5 flex flex-col gap-4 text-[var(--text)]"
            onClick={e => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-red-500/10 text-red-400 flex items-center justify-center border border-red-500/20">
                  <Trash2 className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold leading-tight">{t("Очистка истории")}</h3>
                  <p className="text-[11px] text-[var(--dim)]">{t("Выберите период для удаления")}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowClearHistoryModal(false)}
                className="p-1 rounded-lg text-[var(--dim)] hover:text-[var(--text)] hover:bg-[var(--surface2)] transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex flex-col gap-2">
              <button
                type="button"
                onClick={() => {
                  clearHistory('day');
                  setShowClearHistoryModal(false);
                }}
                className="w-full h-10 px-3.5 rounded-xl bg-[var(--surface2)] hover:bg-[var(--surface3)] text-xs font-semibold text-left flex items-center justify-between transition-colors border border-[var(--line)]"
              >
                <span>{t("За день (последние 24 часа)")}</span>
                <span className="text-[10px] text-[var(--dim)] font-mono bg-[var(--surface)] px-1.5 py-0.5 rounded">{t("24 ч")}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  clearHistory('week');
                  setShowClearHistoryModal(false);
                }}
                className="w-full h-10 px-3.5 rounded-xl bg-[var(--surface2)] hover:bg-[var(--surface3)] text-xs font-semibold text-left flex items-center justify-between transition-colors border border-[var(--line)]"
              >
                <span>{t("За неделю (последние 7 дней)")}</span>
                <span className="text-[10px] text-[var(--dim)] font-mono bg-[var(--surface)] px-1.5 py-0.5 rounded">{t("7 дн")}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  clearHistory('month');
                  setShowClearHistoryModal(false);
                }}
                className="w-full h-10 px-3.5 rounded-xl bg-[var(--surface2)] hover:bg-[var(--surface3)] text-xs font-semibold text-left flex items-center justify-between transition-colors border border-[var(--line)]"
              >
                <span>{t("За месяц (последние 30 дней)")}</span>
                <span className="text-[10px] text-[var(--dim)] font-mono bg-[var(--surface)] px-1.5 py-0.5 rounded">{t("30 дн")}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  clearHistory('all');
                  setShowClearHistoryModal(false);
                }}
                className="w-full h-10 px-3.5 rounded-xl bg-red-500/10 hover:bg-red-500/20 text-red-400 text-xs font-semibold text-left flex items-center justify-between transition-colors border border-red-500/20"
              >
                <span>{t("Очистить всю историю")}</span>
                <span className="text-[10px] text-red-400 font-mono bg-red-500/20 px-1.5 py-0.5 rounded">{t("Вся")}</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => setShowClearHistoryModal(false)}
              className="w-full h-9 rounded-xl bg-[var(--surface2)] text-xs font-medium text-[var(--dim)] hover:text-[var(--text)] transition-colors"
            >
              {t("Отмена")}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
