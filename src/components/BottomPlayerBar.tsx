import { useLoopingCarousel } from '../hooks/useLoopingCarousel';
import { useHorizontalDragScroll } from '../hooks/useHorizontalDragScroll';
import { useI18n } from '../i18n';
import { stationGenre } from '../utils/localize';
/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useRef, useEffect } from 'react';
import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Volume2,
  Volume1,
  VolumeX,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  ChevronDown,
  Star,
  Loader2,
  RotateCw,
  Check,
  Heart,
  ThumbsUp
} from 'lucide-react';
import { useRadio } from '../context/RadioContext';
import { ActiveView } from '../types';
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

interface BottomPlayerBarProps {
  activeView: ActiveView;
  onToggleExpand: () => void;
}

export const BottomPlayerBar: React.FC<BottomPlayerBarProps> = ({
  activeView,
  onToggleExpand
}) => {

  const { t, isEn, lang } = useI18n();
  const {
    currentStation,
    status,
    track,
    volume,
    muted,
    audioLevels,
    eqStyle,
    setEqStyle,
    authUser,
    likedTrackKeys,
    likedStationKeys,
    signInWithGoogle,
    showToast,
    togglePlay,
    nextStation,
    prevStation,
    setVolume,
    toggleMute,
    toggleFavorite,
    isFavorite,
    retryPlayback
  } = useRadio();

  const [eqMenuOpen, setEqMenuOpen] = useState(false);
  const eqMenuRef = useRef<HTMLDivElement>(null);
  const { ref: compactEqRef, normalize: normalizeCompactEq, scrollBy: scrollCompactEq } = useLoopingCarousel(`compact-eq-${isEn}-${eqMenuOpen}`, 2, true);
  const { dragHandlers: compactEqDragHandlers } = useHorizontalDragScroll(compactEqRef, scrollCompactEq, `${isEn}-${eqMenuOpen}`);
  const [trackAggregate, setTrackAggregate] = useState<TrackAggregateRecord | null>(null);
  const [likingTrack, setLikingTrack] = useState(false);
  const [stationAggregate, setStationAggregate] = useState<StationAggregateRecord | null>(null);
  const [likingStation, setLikingStation] = useState(false);

  const hasDetectedSong = hasDetectedSongMetadata(track);
  const currentTrackKey =
    hasDetectedSong && track ? buildTrackKey(track.artist, track.title) : null;
  const currentStationKey = currentStation ? buildStationKey(currentStation) : null;

  useEffect(() => {
    if (!eqMenuOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (eqMenuRef.current && !eqMenuRef.current.contains(e.target as Node)) {
        setEqMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [eqMenuOpen]);

  useEffect(() => {
    if (!authUser || !currentTrackKey) {
      setTrackAggregate(null);
      return;
    }
    return subscribeTrackAggregate(currentTrackKey, record => {
      setTrackAggregate(record);
    });
  }, [currentTrackKey, authUser?.uid]);

  useEffect(() => {
    if (!authUser || !currentStationKey) {
      setStationAggregate(null);
      return;
    }
    return subscribeStationAggregate(currentStationKey, record => {
      setStationAggregate(record);
    });
  }, [currentStationKey, authUser?.uid]);

  if (!currentStation) return null;

  const isFav = isFavorite(currentStation);
  const isTrackLiked = currentTrackKey ? likedTrackKeys.has(currentTrackKey) : false;
  const isStationLiked = currentStationKey ? likedStationKeys.has(currentStationKey) : false;
  const isPlaying = status === 'playing';
  const isLoading = status === 'loading';
  const isError = status === 'error';
  const isExpanded = activeView === 'both';
  const activeEqMeta = EQUALIZER_STYLES.find(s => s.id === eqStyle) || EQUALIZER_STYLES[0];

  const handleToggleStationLike = async (e: React.MouseEvent) => {
    e.stopPropagation();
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

  const handleToggleTrackLike = async (e: React.MouseEvent) => {
    e.stopPropagation();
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

  return (
    <div className="px-2 sm:px-5 pb-2 sm:pb-3 pt-1 shrink-0 z-30">
      <div className="w-full rounded-2xl bg-[var(--surface)]/92 backdrop-blur-xl border border-[var(--line)] shadow-[0_14px_40px_rgba(2,6,18,0.45)] px-3 sm:px-5 py-2 sm:py-2.5 flex items-center justify-between gap-2.5 md:grid md:grid-cols-[minmax(190px,1fr)_auto_minmax(44px,1fr)] md:gap-4">
        {/* Left: Station Artwork, Title, Live Track, Favorite */}
        <div
          onClick={onToggleExpand}
          className="flex items-center gap-2.5 sm:gap-3 min-w-0 flex-1 md:flex-initial cursor-pointer group"
          title={t("Нажмите, чтобы развернуть плеер")}
        >
          <div className="relative w-10 h-10 sm:w-11 sm:h-11 rounded-xl bg-[var(--surface2)] border border-[var(--line)] overflow-hidden shrink-0 flex items-center justify-center font-bold text-sm text-[var(--dim)]">
            {currentStation.favicon ? (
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
              <span>{currentStation.name.charAt(0).toUpperCase()}</span>
            )}

            {isPlaying && (
              <div className="absolute inset-x-0 bottom-0 h-4 bg-gradient-to-t from-black/70 to-transparent flex items-end justify-center gap-0.5 pb-1 pointer-events-none">
                {audioLevels.slice(0, 4).map((lvl, idx) => (
                  <div
                    key={idx}
                    className="w-[3px] bg-[var(--primary)] rounded-full transition-all duration-100"
                    style={{ height: `${Math.max(25, Math.min(100, lvl))}%` }}
                  />
                ))}
              </div>
            )}
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 min-w-0">
              <p className="text-xs sm:text-sm font-bold text-[var(--text)] group-hover:text-[var(--primary)] transition-colors truncate">
                {currentStation.name}
              </p>
              {isPlaying && (
                <span className="w-1.5 h-1.5 rounded-full bg-[var(--primary)] animate-pulse shrink-0" />
              )}
            </div>
            <p className="text-[11px] text-[var(--dim)] truncate">
              {isError
                ? t('Ошибка потока — нажмите повтор')
                : isLoading
                ? t('Подключение к потоку...')
                : track
                ? `${track.artist} — ${track.title}`
                : stationGenre(currentStation, isEn) || t('Прямой эфир')}
            </p>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={e => {
                e.stopPropagation();
                toggleFavorite(currentStation);
              }}
              className={`hidden sm:flex w-8 h-8 rounded-lg items-center justify-center transition-colors shrink-0 cursor-pointer ${
                isFav
                  ? 'text-amber-400 hover:text-amber-300'
                  : 'text-[var(--dim)] hover:text-[var(--text)] hover:bg-[var(--surface2)]'
              }`}
              title={isFav ? t('Удалить из избранного') : t('Добавить в избранное')}
              aria-label={t("В избранное")}
            >
              <Star className={`w-4 h-4 ${isFav ? 'fill-current' : ''}`} />
            </button>

            {/* Station Like Button (tracked separately from songs) */}
            <button
              type="button"
              onClick={handleToggleStationLike}
              disabled={likingStation}
              aria-pressed={isStationLiked}
              className={`inline-flex h-8 px-2 rounded-lg items-center justify-center gap-1 transition-colors shrink-0 cursor-pointer disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)] ${
                isStationLiked
                  ? 'bg-[var(--primary-soft)] text-[var(--primary)]'
                  : 'text-[var(--dim)] hover:text-[var(--primary)] hover:bg-[var(--surface2)]'
              }`}
              title={
                authUser
                  ? isStationLiked
                    ? t('Убрать лайк радиостанции')
                    : t('Поставить лайк радиостанции')
                  : t('Войти через Google и поставить лайк радиостанции')
              }
              aria-label={t("Лайк радиостанции")}
            >
              {likingStation ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
              ) : (
                <ThumbsUp className={`w-3.5 h-3.5 shrink-0 ${isStationLiked ? 'fill-current' : ''}`} />
              )}
              {authUser && stationAggregate && stationAggregate.likesCount > 0 && (
                <span className="font-mono text-[11px] font-semibold tabular-nums">
                  {stationAggregate.likesCount}
                </span>
              )}
            </button>

            {/* Song Like Button (visible when track artist & title are detected) */}
            {hasDetectedSong && track && (
              <button
                type="button"
                onClick={handleToggleTrackLike}
                disabled={likingTrack}
                aria-pressed={isTrackLiked}
                className={`inline-flex h-8 px-2 rounded-lg items-center justify-center gap-1 transition-colors shrink-0 cursor-pointer disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)] ${
                  isTrackLiked
                    ? 'bg-rose-500/15 text-rose-400'
                    : 'text-[var(--dim)] hover:text-rose-400 hover:bg-rose-500/10'
                }`}
                title={
                  authUser
                    ? isTrackLiked
                      ? t(`Убрать лайк песне «${track.title}»`)
                      : t(`Поставить лайк песне «${track.artist} — ${track.title}»`)
                    : t(`Войти через Google и поставить лайк песне «${track.title}»`)
                }
                aria-label={t("Лайк песне")}
              >
                {likingTrack ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                ) : (
                  <Heart className={`w-3.5 h-3.5 shrink-0 ${isTrackLiked ? 'fill-current' : ''}`} />
                )}
                {authUser && trackAggregate && trackAggregate.likesCount > 0 && (
                  <span className="font-mono text-[11px] font-semibold tabular-nums">
                    {trackAggregate.likesCount}
                  </span>
                )}
              </button>
            )}
          </div>
        </div>

        {/* Center: Playback Controls, Volume Control & Music Equalizer */}
        <div className="flex items-center justify-center gap-1 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={prevStation}
            className="w-8 h-8 sm:w-9 sm:h-9 rounded-full flex items-center justify-center text-[var(--dim)] hover:text-[var(--text)] hover:bg-[var(--surface2)] transition-colors cursor-pointer active:scale-95"
            title={t("Предыдущая станция (←)")}
            aria-label={t("Предыдущая станция")}
          >
            <SkipBack className="w-4 h-4 fill-current" />
          </button>

          {isError ? (
            <button
              type="button"
              onClick={retryPlayback}
              className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-red-500 hover:bg-red-400 text-white flex items-center justify-center shadow-md transition-all cursor-pointer active:scale-95"
              title={t("Повторить подключение")}
              aria-label={t("Повторить подключение")}
            >
              <RotateCw className="w-4 h-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={togglePlay}
              className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-[var(--text)] hover:scale-105 active:scale-95 text-[var(--bg)] flex items-center justify-center shadow-lg transition-all cursor-pointer"
              title={isPlaying ? t('Пауза (Пробел)') : t('Играть (Пробел)')}
              aria-label={isPlaying ? t('Пауза') : t('Играть')}
            >
              {isLoading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : isPlaying ? (
                <Pause className="w-4 h-4 fill-current" />
              ) : (
                <Play className="w-4 h-4 fill-current translate-x-[1px]" />
              )}
            </button>
          )}

          <button
            type="button"
            onClick={nextStation}
            className="w-8 h-8 sm:w-9 sm:h-9 rounded-full flex items-center justify-center text-[var(--dim)] hover:text-[var(--text)] hover:bg-[var(--surface2)] transition-colors cursor-pointer active:scale-95"
            title={t("Следующая станция (→)")}
            aria-label={t("Следующая станция")}
          >
            <SkipForward className="w-4 h-4 fill-current" />
          </button>

          {/* Volume Control + Music Equalizer side by side */}
          <div className="hidden sm:flex items-center gap-2 ml-1.5 pl-2.5 border-l border-[var(--line)]">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={toggleMute}
                className="w-8 h-8 rounded-full flex items-center justify-center text-[var(--dim)] hover:text-[var(--text)] hover:bg-[var(--surface2)] transition-colors cursor-pointer"
                title={muted ? t('Включить звук (M)') : t('Выключить звук (M)')}
                aria-label={t("Звук")}
              >
                {muted || volume === 0 ? (
                  <VolumeX className="w-4 h-4 text-red-400" />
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
                className="w-16 md:w-20 lg:w-24 h-1.5 rounded-full appearance-none cursor-pointer"
                aria-label={t("Громкость")}
              />
            </div>

            {/* Interactive 8-style Music Equalizer right next to volume */}
            <div className="relative hidden md:block ml-1" ref={eqMenuRef}>
              <button
                type="button"
                onClick={() => setEqMenuOpen(prev => !prev)}
                title={t(`Эквалайзер: ${t(activeEqMeta.label)} (нажмите для выбора вида)`)}
                aria-label={t("Выбрать вид эквалайзера")}
                aria-expanded={eqMenuOpen}
                className={`flex items-center justify-center h-9 w-[108px] px-2.5 rounded-xl bg-[var(--surface2)]/65 hover:bg-[var(--surface2)] border transition-all relative overflow-hidden shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)] ${
                  eqMenuOpen
                    ? 'border-[var(--primary)] shadow-[0_0_14px_var(--primary-glow)]'
                    : 'border-[var(--line)]/80 hover:border-[var(--primary-line)]'
                }`}
              >
                {isPlaying && (
                  <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,var(--primary-soft)_0%,transparent_75%)] opacity-80" />
                )}
                <div className="relative z-10 w-full h-6 flex items-center justify-center">
                  <AudioEqualizer
                    style={eqStyle}
                    audioLevels={audioLevels}
                    status={status}
                    volume={volume}
                    muted={muted}
                    variant="compact"
                  />
                </div>
              </button>

              {eqMenuOpen && (
                <div
                  role="menu"
                  aria-label={t("Вид эквалайзера")}
                  className="absolute bottom-full right-0 mb-2.5 w-64 max-h-[70vh] overflow-y-auto rounded-2xl bg-[var(--surface)]/95 backdrop-blur-xl border border-[var(--line)] shadow-[var(--shadow)] p-1.5 z-50 animate-fade-in"
                >
                  <div className="px-2.5 py-1.5 text-[11px] font-bold text-[var(--dim)]">
                    {t("Вид эквалайзера")}
                  </div>
                  <div className="flex items-center justify-end gap-2 px-2 mb-1">
                    <button type="button" onClick={() => scrollCompactEq(-224)} aria-label={t("Прокрутить стили эквалайзера влево")} className="p-1 rounded-lg hover:bg-[var(--surface2)]"><ChevronLeft className="w-4 h-4" /></button>
                    <button type="button" onClick={() => scrollCompactEq(224)} aria-label={t("Прокрутить стили эквалайзера вправо")} className="p-1 rounded-lg hover:bg-[var(--surface2)]"><ChevronRight className="w-4 h-4" /></button>
                  </div>
                  <div ref={compactEqRef} data-loop-carousel="compact-equalizers" onScroll={normalizeCompactEq} {...compactEqDragHandlers} style={{ overflowAnchor: 'none', overscrollBehaviorX: 'contain' }} className="flex gap-0.5 overflow-x-auto no-scrollbar select-none">
                    {[0, 1, 2, 3, 4].flatMap(copyIndex => EQUALIZER_STYLES.map(opt => {
                      const active = eqStyle === opt.id;
                      return (
                        <button
                          key={`${copyIndex}-${opt.id}`}
                          data-loop-copy={copyIndex}
                          data-compact-eq-style={opt.id}
                          aria-hidden={copyIndex !== 2 || undefined}
                          tabIndex={copyIndex === 2 ? 0 : -1}
                          type="button"
                          role="menuitemradio"
                          aria-checked={active}
                          onClick={() => {
                            setEqStyle(opt.id);
                            setEqMenuOpen(false);
                          }}
                          className={`w-[224px] shrink-0 px-2.5 py-2 rounded-xl flex items-center gap-2.5 text-left transition-colors cursor-pointer ${
                            active
                              ? 'bg-[var(--primary-soft)] text-[var(--primary)]'
                              : 'text-[var(--text)] hover:bg-[var(--surface2)]'
                          }`}
                        >
                          <div
                            className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 border ${
                              active
                                ? 'bg-[var(--primary)] text-[var(--primary-ink)] border-[var(--primary)]'
                                : 'bg-[var(--surface2)] text-[var(--dim)] border-[var(--line)]'
                            }`}
                          >
                            <EqualizerStyleIcon styleId={opt.id} className="w-3.5 h-3.5" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="text-xs font-semibold truncate">{t(opt.label)}</div>
                            <div className="text-[10.5px] text-[var(--dim)] truncate">
                              {t(opt.description)}
                            </div>
                          </div>
                          {active && <Check className="w-3.5 h-3.5 text-[var(--primary)] shrink-0" />}
                        </button>
                      );
                    }))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Right: Expand / Collapse full PlayerPanel */}
        <div className="flex items-center justify-end shrink-0">
          <button
            type="button"
            onClick={onToggleExpand}
            className={`w-8 h-8 sm:w-9 sm:h-9 rounded-full flex items-center justify-center transition-colors cursor-pointer shrink-0 ${
              isExpanded
                ? 'bg-[var(--primary-soft)] text-[var(--primary)]'
                : 'text-[var(--dim)] hover:text-[var(--text)] hover:bg-[var(--surface2)]'
            }`}
            title={isExpanded ? t('Свернуть панель плеера') : t('Развернуть панель плеера')}
            aria-label={isExpanded ? t('Свернуть панель плеера') : t('Развернуть панель плеера')}
          >
            {isExpanded ? (
              <ChevronDown className="w-4 h-4" />
            ) : (
              <ChevronUp className="w-4 h-4" />
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
