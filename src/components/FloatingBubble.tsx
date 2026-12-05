import { floatingBubblePosition } from '../utils/playerWindowLayout';
import { useI18n } from '../i18n';
/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useRef, useLayoutEffect, useMemo } from 'react';
import { Play, Pause, SkipBack, SkipForward, Loader2, ExternalLink } from 'lucide-react';
import { useRadio } from '../context/RadioContext';
import { BubbleVolume } from './BubbleVolume';

export const FloatingBubble: React.FC = () => {

  const { t, isEn, lang } = useI18n();
  const {
    currentStation,
    status,
    togglePlay,
    nextStation,
    prevStation,
    activeQueue,
    setIsCollapsedToBubble,
    isCollapsedToBubble,
    audioLevels,
    openPictureInPicture
  } = useRadio();

  const clusterRef = useRef<HTMLDivElement>(null);

  // Position state (clamped to keep satellite buttons and station badge within screen)
  const [position, setPosition] = useState<{ x: number; y: number }>(() => {
    return {
      x: typeof window !== 'undefined' ? Math.max(16, window.innerWidth - 180) : 20,
      y: 16
    };
  });

  const isDraggingRef = useRef(false);
  const dragStartRef = useRef<{ startX: number; startY: number; initX: number; initY: number }>({
    startX: 0,
    startY: 0,
    initX: 0,
    initY: 0
  });
  const hasMovedRef = useRef(false);
  const longPressTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isLongPressTriggeredRef = useRef(false);

  // Keep entire cluster inside bounds on window resize
  useLayoutEffect(() => {
    const handleResize = () => {
      setPosition(prev => ({
        x: Math.max(12, Math.min(prev.x, window.innerWidth - (clusterRef.current?.offsetWidth || 180) - 12)),
        y: Math.max(12, Math.min(prev.y, window.innerHeight - (clusterRef.current?.offsetHeight || 188) - 12))
      }));
    };
    if (isCollapsedToBubble) {
      setPosition(floatingBubblePosition(window.innerWidth, window.innerHeight, clusterRef.current?.offsetWidth || 180, clusterRef.current?.offsetHeight || 188, document.querySelector('header')?.getBoundingClientRect().bottom || 0));
    } else handleResize();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [isCollapsedToBubble]);

  // Compute next and previous station names for rich tooltips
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

  if (!isCollapsedToBubble) return null;

  const handlePointerDown = (e: React.PointerEvent) => {
    // Only drag on left click (button 0) or touch
    if (e.button !== 0 && e.pointerType === 'mouse') return;

    isDraggingRef.current = true;
    hasMovedRef.current = false;
    isLongPressTriggeredRef.current = false;
    dragStartRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      initX: position.x,
      initY: position.y
    };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);

    // Support long press for mobile touch to expand player
    if (e.pointerType === 'touch') {
      if (longPressTimerRef.current) clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = setTimeout(() => {
        if (!hasMovedRef.current) {
          isLongPressTriggeredRef.current = true;
          setIsCollapsedToBubble(false);
        }
      }, 500);
    }
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!isDraggingRef.current) return;
    const dx = e.clientX - dragStartRef.current.startX;
    const dy = e.clientY - dragStartRef.current.startY;

    if (Math.abs(dx) > 3 || Math.abs(dy) > 3) {
      hasMovedRef.current = true;
      if (longPressTimerRef.current) {
        clearTimeout(longPressTimerRef.current);
        longPressTimerRef.current = null;
      }
    }

    const nextX = Math.max(12, Math.min(window.innerWidth - (clusterRef.current?.offsetWidth || 180) - 12, dragStartRef.current.initX + dx));
    const nextY = Math.max(12, Math.min(window.innerHeight - (clusterRef.current?.offsetHeight || 188) - 12, dragStartRef.current.initY + dy));

    setPosition({ x: nextX, y: nextY });
  };

  const handlePointerUp = (e: React.PointerEvent) => {
    if (longPressTimerRef.current) {
      clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }

    if (!isDraggingRef.current) return;
    isDraggingRef.current = false;

    if (isLongPressTriggeredRef.current) {
      isLongPressTriggeredRef.current = false;
      return;
    }

    // Tap or left click without movement: Toggle Play / Pause
    if (!hasMovedRef.current && (e.button === 0 || e.pointerType === 'touch')) {
      togglePlay();
    }
  };

  return (
    <div
      ref={clusterRef}
      data-floating-bubble
      style={{
        left: `${position.x}px`,
        top: `${position.y}px`
      }}
      className="fixed z-50 flex flex-col items-center select-none filter drop-shadow-[0_12px_28px_rgba(0,0,0,0.55)]"
    >
      {/* Вынести пузырь в отдельное окно поверх других приложений.
          Сам пузырь — элемент страницы и физически не может выйти за её
          пределы; системное окно (Document PiP) может. */}
      <button
        type="button"
        onClick={async e => {
          e.stopPropagation();
          const opened = await openPictureInPicture({ bubble: true });
          if (opened) setIsCollapsedToBubble(false);
        }}
        className="mb-1.5 h-6 px-2.5 rounded-full bg-[var(--surface)]/90 hover:bg-[var(--primary)] text-[var(--dim)] hover:text-[var(--primary-ink)] border border-[var(--line)] hover:border-[var(--primary)] backdrop-blur-md shadow-md flex items-center justify-center gap-1 text-[10px] font-bold transition-all cursor-pointer"
        title={t('Вынести пузырь в отдельное окно поверх других приложений')}
        aria-label={t('Вынести пузырь в отдельное окно поверх других приложений')}
      >
        <ExternalLink className="w-3 h-3 stroke-[2.5]" />
        <span>{t('В окно')}</span>
      </button>

      {/* Cluster row: Prev Button + Main Circular Bubble + Next Button */}
      <div className="flex items-center gap-2">
        {/* Left Satellite: Previous Station */}
        <button
          type="button"
          onPointerDown={e => e.stopPropagation()}
          onTouchStart={e => e.stopPropagation()}
          onClick={e => {
            e.stopPropagation();
            prevStation();
          }}
          className="w-9 h-9 rounded-full bg-[var(--surface)]/90 hover:bg-[var(--surface2)] active:bg-[var(--primary-soft)] text-[var(--dim)] hover:text-[var(--primary)] border border-[var(--line)] hover:border-[var(--primary)] shadow-md hover:shadow-[0_0_16px_var(--primary-glow)] backdrop-blur-md flex items-center justify-center transition-all duration-150 active:scale-90 cursor-pointer group"
          title={prevName ? t(`Предыдущая станция: ${prevName}`) : t('Предыдущая станция (⏮)')}
          aria-label={t("Предыдущая станция")}
        >
          <SkipBack className="w-4 h-4 transition-transform group-hover:-translate-x-0.5 group-active:scale-90" />
        </button>

        {/* Main Center Circular Bubble: Click = Play/Pause, Right Click = Expand */}
        <div
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          onContextMenu={e => {
            e.preventDefault();
            e.stopPropagation();
            setIsCollapsedToBubble(false);
          }}
          onDoubleClick={e => {
            e.stopPropagation();
            setIsCollapsedToBubble(false);
          }}
          className="relative w-16 h-16 rounded-full bg-[var(--surface)] border-2 border-[var(--primary)] shadow-[0_10px_25px_rgba(0,0,0,0.45),0_0_20px_var(--primary-glow)] touch-none cursor-grab active:cursor-grabbing p-1 backdrop-blur-md transition-transform duration-200 hover:scale-105 active:scale-95 group/center"
          title={t(`${currentStation?.name || 'Float Radio'} (Клик: пауза/старт, ПКМ: развернуть плеер)`)}
        >
          {/* Ambient pulse halo when playing */}
          {status === 'playing' && (
            <div className="absolute -inset-1 rounded-full bg-[var(--primary)]/25 blur-sm animate-pulse -z-10 pointer-events-none" />
          )}

          {/* Artwork or initial in circular mask */}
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

            {/* Playback Indicator & Equalizer */}
            {status === 'playing' ? (
              <>
                {/* Equalizer bars */}
                <div className="absolute inset-x-0 bottom-1.5 flex items-end justify-center gap-0.5 h-3 pointer-events-none group-hover/center:opacity-0 transition-opacity">
                  {audioLevels.slice(0, 4).map((lvl, idx) => (
                    <div
                      key={idx}
                      className="w-1 bg-[var(--primary)] rounded-full transition-all duration-100 shadow-[0_0_6px_var(--primary)]"
                      style={{ height: `${Math.max(25, Math.min(100, lvl))}%` }}
                    />
                  ))}
                </div>
                {/* Hover Pause Icon */}
                <div className="absolute inset-0 bg-black/40 opacity-0 group-hover/center:opacity-100 flex items-center justify-center text-white transition-opacity pointer-events-none">
                  <Pause className="w-5 h-5 fill-current opacity-90" />
                </div>
              </>
            ) : status === 'loading' ? (
              <div className="absolute inset-0 bg-black/50 backdrop-blur-[2px] flex items-center justify-center text-[var(--primary)] pointer-events-none">
                <Loader2 className="w-5 h-5 animate-spin" />
              </div>
            ) : (
              <div className="absolute inset-0 bg-black/40 flex items-center justify-center text-white pointer-events-none">
                <Play className="w-5 h-5 fill-current ml-0.5 opacity-90" />
              </div>
            )}
          </div>
        </div>

        {/* Right Satellite: Next Station */}
        <button
          type="button"
          onPointerDown={e => e.stopPropagation()}
          onTouchStart={e => e.stopPropagation()}
          onClick={e => {
            e.stopPropagation();
            nextStation();
          }}
          className="w-9 h-9 rounded-full bg-[var(--surface)]/90 hover:bg-[var(--surface2)] active:bg-[var(--primary-soft)] text-[var(--dim)] hover:text-[var(--primary)] border border-[var(--line)] hover:border-[var(--primary)] shadow-md hover:shadow-[0_0_16px_var(--primary-glow)] backdrop-blur-md flex items-center justify-center transition-all duration-150 active:scale-90 cursor-pointer group"
          title={nextName ? t(`Следующая станция: ${nextName}`) : t('Следующая станция (⏭)')}
          aria-label={t("Следующая станция")}
        >
          <SkipForward className="w-4 h-4 transition-transform group-hover:translate-x-0.5 group-active:scale-90" />
        </button>
      </div>

      <BubbleVolume />

      {/* Station Name Badge below the cluster in matching visual style */}
      <div
        onClick={() => setIsCollapsedToBubble(false)}
        onContextMenu={e => {
          e.preventDefault();
          e.stopPropagation();
          setIsCollapsedToBubble(false);
        }}
        className="mt-1.5 px-3 py-0.5 max-w-[170px] truncate text-center text-[11px] font-semibold tracking-tight rounded-full bg-[var(--surface)]/95 text-[var(--text)] border border-[var(--line)] hover:border-[var(--primary)] shadow-[0_4px_16px_rgba(0,0,0,0.45)] backdrop-blur-md transition-all flex items-center justify-center gap-1.5 cursor-pointer group"
        title={t(`${currentStation?.name || 'Float Radio'} (Клик: развернуть плеер)`)}
      >
        {status === 'playing' ? (
          <span className="w-1.5 h-1.5 rounded-full bg-[var(--primary)] shadow-[0_0_6px_var(--primary)] animate-pulse shrink-0" />
        ) : (
          <span className="w-1.5 h-1.5 rounded-full bg-[var(--dim)]/50 shrink-0" />
        )}
        <span className="truncate">
          {currentStation?.name || 'Float Radio'}
        </span>
      </div>
    </div>
  );
};
