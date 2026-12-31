import { useStationDetails } from '../context/StationDetailsContext';
import { useI18n } from '../i18n';
/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useRef, useEffect } from 'react';
import { Star, Loader2, Signal, Play, Pause, Radio, RefreshCw, ExternalLink } from 'lucide-react';
import { Station } from '../types';
import { useRadio } from '../context/RadioContext';
import { getCountryFlag } from '../data/builtinStations';
import { stationGenre, localizeCountryName } from '../utils/localize';
import { useStationSlugMap, getStationSeoHref, getStationPlayHref, getSafeHomepageUrl } from '../utils/stationSlug';

export type StationStreamStatus = 'checking' | 'ok' | 'offline';

// Keep oversized third-party favicons out of the initial catalog payload.
// These are visually equivalent 96px WebP derivatives of the original square artwork.
const OPTIMIZED_STATION_FAVICONS: Record<string, string> = {
  'https://armisa.it/assets/favicon/android-chrome-512x512.png': '/assets/station-icons/radio-armisa.webp',
  'https://lh3.googleusercontent.com/d/1EOvcpUDvnCzHE0D9fgaoxP-FgmVAYOil': '/assets/station-icons/pulse-1027.webp',
};

interface StationListProps {
  stations: Station[];
  hideEmptyMessage?: boolean;
  isLoading: boolean;
  hasMore: boolean;
  onLoadMore: () => void;
  onRefresh?: () => void;
  isRefreshing?: boolean;
  listTitle: string;
  headingRef?: React.RefObject<HTMLDivElement | null>;
  onProbeStation?: (station: Station) => void;
  streamStatuses?: Record<string, StationStreamStatus>;
  isVerifyingStreams?: boolean;
}

function getNormalizedCountryCode(code?: string): string | null {
  if (!code) return null;
  const upper = code.trim().toUpperCase();
  const mapped = upper === 'UK' ? 'GB' : upper;
  if (!/^[A-Z]{2}$/.test(mapped)) return null;
  return mapped.toLowerCase();
}

const StreamOfflineIcon: React.FC<{ className?: string }> = ({ className = 'w-3.5 h-3.5' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
  >
    <path d="M16.24 7.76a6 6 0 0 1 0 8.48" />
    <path d="M7.76 16.24a6 6 0 0 1 0-8.48" />
    <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
    <path d="M4.93 19.07a10 10 0 0 1 0-14.14" />
    <circle cx="12" cy="12" r="1.5" fill="currentColor" stroke="none" />
    <line x1="3" y1="3" x2="21" y2="21" />
  </svg>
);

export const StationList: React.FC<StationListProps> = ({
  stations,
  hideEmptyMessage = false,
  isLoading,
  hasMore,
  onLoadMore,
  onRefresh,
  isRefreshing = false,
  listTitle,
  headingRef,
  onProbeStation,
  streamStatuses,
  isVerifyingStreams = false
}) => {

  const { t, isEn, lang } = useI18n();
  const { open: openStationDetails } = useStationDetails();
  const { currentStation, status, playStation, toggleFavorite, isFavorite } = useRadio();
  useStationSlugMap();
  const activeStationRef = useRef<HTMLDivElement | null>(null);
  const listRootRef = useRef<HTMLDivElement | null>(null);
  const isInitialMountRef = useRef(true);

  // Scroll active station into view on explicit station change (skip initial mount so Hero stays visible)
  useEffect(() => {
    if (isInitialMountRef.current) {
      isInitialMountRef.current = false;
      return;
    }
    if (activeStationRef.current) {
      activeStationRef.current.scrollIntoView({
        behavior: 'smooth',
        block: 'nearest'
      });
    }
  }, [currentStation?.id]);

  // Probe only station rows that actually enter the catalog scroll viewport.
  useEffect(() => {
    const container = listRootRef.current;
    if (!onProbeStation || !container || typeof IntersectionObserver === 'undefined') return;

    const scrollRoot = container.closest('.station-scroll-container');
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        const index = Number((entry.target as HTMLElement).dataset.streamProbeIndex);
        const station = Number.isInteger(index) ? stations[index] : undefined;
        if (station) onProbeStation(station);
      }
    }, { root: scrollRoot, rootMargin: '0px', threshold: 0.01 });

    container.querySelectorAll<HTMLElement>('[data-stream-probe-index]').forEach(row => observer.observe(row));
    return () => observer.disconnect();
  }, [onProbeStation, stations]);

  return (
    <div ref={listRootRef} className="flex flex-col px-3 sm:px-6 pt-3 pb-6">
      {/* Catalog Section Header */}
      <div
        ref={headingRef}
        className="flex items-center justify-between gap-2 pb-2.5 mb-2.5 border-b border-[var(--line)]"
      >
        <div className="flex items-center gap-2 min-w-0">
          <Radio className="w-4 h-4 text-[var(--primary)] shrink-0" />
          <h3 className="text-sm sm:text-base font-bold tracking-tight text-[var(--text)] truncate">
            {listTitle}
          </h3>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {isVerifyingStreams && stations.length > 0 && (
            <Loader2
              className="w-3.5 h-3.5 animate-spin text-[var(--primary)]"
              aria-label={t("Проверка потоков")}
            />
          )}
          <span className="text-xs font-mono tabular-nums text-[var(--dim)]">
            {stations.length}{' '}
            {stations.length === 1 ? t('станция') : stations.length > 1 && stations.length < 5 ? t('станции') : t('станций')}
          </span>
          {onRefresh && (
            <button
              type="button"
              onClick={onRefresh}
              disabled={isRefreshing}
              className="h-7 px-2.5 rounded-full bg-[var(--surface2)] hover:bg-[var(--primary)] text-[var(--dim)] hover:text-[var(--primary-ink)] border border-[var(--line)] hover:border-[var(--primary)] flex items-center gap-1.5 text-[11px] font-semibold transition-all cursor-pointer disabled:opacity-60 disabled:cursor-wait"
              title={t("Обновить список станций")}
              aria-label={t("Обновить список станций")}
            >
              <RefreshCw className={`w-3 h-3 ${isRefreshing ? 'animate-spin' : ''}`} />
              <span>{t("Обновить")}</span>
            </button>
          )}
        </div>
      </div>

      {/* Station Cards Grid / List */}
      {stations.length === 0 && !isLoading ? (hideEmptyMessage ? null : (
        <div className="py-14 text-center flex flex-col items-center justify-center text-[var(--dim)] gap-2 rounded-2xl bg-[var(--surface)]/50 border border-[var(--line)]">
          <Signal className="w-10 h-10 opacity-30 stroke-[1.5]" />
          <p className="text-sm font-semibold text-[var(--text)]">{t("Станции не найдены")}</p>
          <p className="text-xs max-w-sm px-4">
            {t("Попробуйте изменить запрос, выбрать другой жанр или страну, либо переключите вкладку источника.")}
          </p>
        </div>
      )) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
          {stations.map((st, index) => {
            const isActive = currentStation?.url === st.url;
            const isFav = isFavorite(st);
            const isStationPlaying = isActive && status === 'playing';
            const isStationLoading = isActive && status === 'loading';
            const isStationPaused = isActive && status === 'paused';
            // A confirmed playing state outranks a stale negative diagnostic result.
            const streamStatus = isStationPlaying ? 'ok' : streamStatuses?.[st.url];
            const flagCode = getNormalizedCountryCode(st.country);
            const stationFavicon = OPTIMIZED_STATION_FAVICONS[st.favicon] || st.favicon;
            const stationHref = getStationSeoHref(st, isEn);
            const playHref = getStationPlayHref(st, isEn);
            const homepageUrl = getSafeHomepageUrl(st.homepage);

            return (
              <div
                key={st.id || st.url}
                data-stream-probe-index={index}
                ref={isActive ? activeStationRef : null}
                onClick={() => playStation(st)}
                title={
                  streamStatus === 'offline'
                    ? t(`${st.name} — проверка не подтвердила доступность потока`)
                    : isStationPlaying
                    ? t(`Нажмите, чтобы остановить: ${st.name}`)
                    : isStationPaused
                    ? t(`Нажмите, чтобы возобновить: ${st.name}`)
                    : t(`Воспроизвести: ${st.name}`)
                }
                className={`group relative overflow-hidden flex items-center justify-between gap-3 px-3 py-2.5 rounded-2xl cursor-pointer transition-all border ${
                  isActive
                    ? 'bg-[var(--surface2)]/95 border-[var(--primary-line)] shadow-[0_0_20px_var(--primary-glow)]'
                    : 'bg-[var(--surface)]/65 hover:bg-[var(--surface2)]/75 border-[var(--line)] hover:border-[var(--primary)]/35'
                }`}
              >
                {/* Desktop watermark: full uncropped flag height and natural proportions; fixed left edge and shared fade area. */}
                {flagCode && (
                  <div
                    aria-hidden="true"
                    data-station-flag-area
                    className="station-flag-mask hidden md:flex items-center justify-start pointer-events-none absolute inset-y-0 left-1/2 w-1/4 overflow-hidden select-none z-0"
                  >
                    <img
                      src={`https://flagcdn.com/w320/${flagCode}.png`}
                      alt=""
                      loading="lazy"
                      draggable={false}
                      referrerPolicy="no-referrer"
                      className={`h-full w-auto max-w-none shrink-0 object-contain object-left transition-opacity duration-300 saturate-[0.8] contrast-[1.06] ${
                        isActive
                          ? 'opacity-[0.48] group-hover:opacity-[0.56]'
                          : 'opacity-[0.42] group-hover:opacity-[0.50]'
                      }`}
                      onError={e => {
                        const parent = e.currentTarget.parentElement;
                        if (parent) parent.style.display = 'none';
                      }}
                    />
                  </div>
                )}

                {/* Station Avatar / Art */}
                <div className="relative z-10 w-11 h-11 rounded-xl bg-[var(--surface2)] overflow-hidden shrink-0 flex items-center justify-center font-bold text-sm text-[var(--dim)] border border-[var(--line)]">
                  {stationFavicon ? (
                    <img
                      src={stationFavicon}
                      alt={st.name}
                      width={44}
                      height={44}
                      loading="lazy"
                      decoding="async"
                      fetchPriority="low"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                      onError={e => {
                        (e.target as HTMLElement).style.display = 'none';
                      }}
                    />
                  ) : (
                    <span>{st.name.charAt(0).toUpperCase()}</span>
                  )}

                  {/* Playing animated equalizer overlay + hover Pause icon */}
                  {isStationPlaying && (
                    <div className="absolute inset-0 bg-black/45 backdrop-blur-[1px] flex items-center justify-center">
                      <div className="absolute inset-x-0 bottom-1 flex items-end justify-center gap-0.5 pb-0.5 group-hover:opacity-0 transition-opacity">
                        <div className="w-1 bg-[var(--primary)] rounded-full animate-eq-1" />
                        <div className="w-1 bg-[var(--primary)] rounded-full animate-eq-2" />
                        <div className="w-1 bg-[var(--primary)] rounded-full animate-eq-3" />
                        <div className="w-1 bg-[var(--primary)] rounded-full animate-eq-4" />
                      </div>
                      <div className="opacity-0 group-hover:opacity-100 transition-opacity text-white">
                        <Pause className="w-4 h-4 fill-current" />
                      </div>
                    </div>
                  )}

                  {/* Loading spinner */}
                  {isStationLoading && (
                    <div className="absolute inset-0 bg-black/50 backdrop-blur-[1px] flex items-center justify-center text-[var(--primary)]">
                      <Loader2 className="w-4 h-4 animate-spin" />
                    </div>
                  )}

                  {/* Paused active overlay: show play icon */}
                  {isStationPaused && (
                    <div className="absolute inset-0 bg-black/45 flex items-center justify-center text-white">
                      <Play className="w-4 h-4 fill-current ml-0.5" />
                    </div>
                  )}
                </div>

                {/* Station Info */}
                <div className="relative z-10 flex-1 min-w-0">
                  <div className="flex items-center gap-1.5 min-w-0">
                    {stationHref ? (
                      <a
                        href={stationHref}
                        onClick={e => {
                          e.stopPropagation();
                          if (!e.ctrlKey && !e.metaKey && !e.shiftKey && !e.altKey && e.button === 0) { e.preventDefault(); openStationDetails(st, stationHref); }
                        }}
                        title={t(`${st.name} — страница станции`)}
                        className={`text-sm font-bold truncate hover:underline ${
                          isActive ? 'text-[var(--primary)]' : 'text-[var(--text)] group-hover:text-[var(--primary)]'
                        }`}
                      >
                        {st.name}
                      </a>
                    ) : (
                      <span
                        className={`text-sm font-bold truncate ${
                          isActive ? 'text-[var(--primary)]' : 'text-[var(--text)] group-hover:text-[var(--primary)]'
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
                        className="text-[var(--dim)] hover:text-[var(--primary)] shrink-0 opacity-65 hover:opacity-100 transition-opacity"
                      >
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                    {st.country && (
                      <span className="text-xs shrink-0" title={localizeCountryName(st, isEn)}>
                        {getCountryFlag(st.country)}
                      </span>
                    )}
                  </div>
                  {st.searchMatch === 'similar' && <p className="text-[10px] text-[var(--primary)] mt-1">{isEn ? 'Similar name — check before listening' : 'Похожее название — проверьте перед прослушиванием'}</p>}
                  <div className="text-xs text-[var(--dim)] truncate flex items-center gap-1.5 mt-0.5">
                    <span className="truncate">{stationGenre(st, isEn) || t('Прямой эфир')}</span>
                    {streamStatus === 'offline' ? (
                      <>
                        <span className="opacity-45">·</span>
                        <span
                          className="inline-flex items-center text-rose-400 shrink-0"
                          title={t("Проверка не подтвердила доступность потока")}
                          aria-label={t("Проверка не подтвердила доступность потока")}
                        >
                          <StreamOfflineIcon className="w-3.5 h-3.5" />
                        </span>
                      </>
                    ) : streamStatus === 'checking' ? (
                      <>
                        <span className="opacity-45">·</span>
                        <span
                          className="inline-flex items-center gap-1 shrink-0 font-mono text-[11px] tabular-nums"
                          title={t("Проверка потока вещания...")}
                        >
                          <Loader2 className="w-3 h-3 animate-spin text-[var(--primary)]" />
                          {st.bitrate > 0 && <span className="opacity-70">{st.bitrate} {t('кбит/с')}</span>}
                        </span>
                      </>
                    ) : st.bitrate > 0 ? (
                      <>
                        <span className="opacity-45">·</span>
                        <span className="shrink-0 font-mono text-[11px] tabular-nums">
                          {st.bitrate} {t('кбит/с')}
                        </span>
                      </>
                    ) : null}
                  </div>
                </div>

                {/* Right Actions: Play Link + Favorite Toggle */}
                <div className="relative z-10 flex items-center gap-1 shrink-0">
                  <a
                    href={playHref}
                    onClick={e => {
                      e.preventDefault();
                      e.stopPropagation();
                      playStation(st);
                    }}
                    title={isStationPlaying ? t(`Пауза: ${st.name}`) : t(`Слушать: ${st.name}`)}
                    aria-label={isStationPlaying ? t(`Пауза ${st.name}`) : t(`Слушать ${st.name}`)}
                    className={`w-8 h-8 rounded-full flex items-center justify-center transition-colors ${
                      isActive
                        ? 'bg-[var(--primary)] text-[var(--primary-ink)] shadow-xs'
                        : 'text-[var(--dim)] hover:text-[var(--primary-ink)] hover:bg-[var(--primary)] bg-[var(--surface2)]/70'
                    }`}
                  >
                    {isStationPlaying ? (
                      <Pause className="w-3.5 h-3.5 fill-current" />
                    ) : (
                      <Play className="w-3.5 h-3.5 fill-current translate-x-[0.5px]" />
                    )}
                  </a>
                  <button
                    type="button"
                    onClick={e => {
                      e.stopPropagation();
                      toggleFavorite(st);
                    }}
                    className={`w-8 h-8 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
                      isFav
                        ? 'text-amber-400 hover:text-amber-300 bg-amber-400/10'
                        : 'text-[var(--dim)] hover:text-[var(--text)] opacity-50 group-hover:opacity-100 hover:bg-[var(--surface2)]'
                    }`}
                    title={isFav ? t('Удалить из избранного') : t('Добавить в избранное')}
                    aria-label={t("В избранное")}
                  >
                    <Star className={`w-4 h-4 ${isFav ? 'fill-current' : ''}`} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Loading Spinner / Load More Button */}
      {isLoading && (
        <div className="py-8 flex items-center justify-center gap-2 text-xs text-[var(--dim)]">
          <Loader2 className="w-4 h-4 animate-spin text-[var(--primary)]" />
          <span>{t("Проверка потоков и загрузка станций...")}</span>
        </div>
      )}

      {hasMore && !isLoading && (
        <div className="pt-4 pb-2 flex justify-center">
          <button
            type="button"
            onClick={onLoadMore}
            className="h-10 px-6 text-xs font-bold rounded-full bg-[var(--surface)] hover:bg-[var(--surface2)] text-[var(--text)] border border-[var(--line)] hover:border-[var(--primary-line)] transition-all shadow-sm active:scale-95 cursor-pointer"
          >
            {t("Загрузить ещё станции")}
          </button>
        </div>
      )}
    </div>
  );
};
