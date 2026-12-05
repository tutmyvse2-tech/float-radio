import { useI18n } from '../i18n';
import { translate } from '../i18n/core';
/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { EqualizerStyle, PlaybackStatus } from '../types';

export interface EqualizerStyleOption {
  id: EqualizerStyle;
  label: string;
  shortLabel: string;
  description: string;
}

export const EQUALIZER_STYLES: EqualizerStyleOption[] = [
  {
    id: 'led',
    label: translate('LED-спектр с пиками'),
    shortLabel: 'LED',
    description: translate('Сегментные полосы с пиковыми метками')
  },
  {
    id: 'waves',
    label: translate('Океанические волны'),
    shortLabel: translate('Волны'),
    description: translate('Плавные многослойные неоновые ленты')
  },
  {
    id: 'aurora',
    label: translate('Северная Аврора'),
    shortLabel: translate('Аврора'),
    description: translate('Переливающиеся полярные лучи и завесы')
  },
  {
    id: 'vu',
    label: translate('Стерео VU-шкалы'),
    shortLabel: 'VU',
    description: translate('Симметричные левый и правый каналы')
  },
  {
    id: 'matrix',
    label: translate('Точечная матрица'),
    shortLabel: translate('Матрица'),
    description: translate('Сетка светящихся микроиндикаторов')
  },
  {
    id: 'oscilloscope',
    label: translate('Осциллограф'),
    shortLabel: translate('Осциллограф'),
    description: translate('Светящаяся осциллограмма на сетке прибора')
  },
  {
    id: 'analog',
    label: translate('Аналог'),
    shortLabel: translate('Аналог'),
    description: translate('Две стрелочные аналоговые шкалы VU')
  },
  {
    id: 'constellation',
    label: translate('Созвездие'),
    shortLabel: translate('Созвездие'),
    description: translate('Подвижная сеть светящихся точек и связей')
  }
];

export const EqualizerStyleIcon: React.FC<{ styleId: EqualizerStyle; className?: string }> = ({
  styleId,
  className = 'w-3.5 h-3.5'
}) => {
  switch (styleId) {
    case 'led':
      return (
        <svg viewBox="0 0 16 16" fill="currentColor" className={className} aria-hidden="true">
          <rect x="2" y="9" width="2.5" height="5" rx="0.8" />
          <rect x="6.75" y="4" width="2.5" height="10" rx="0.8" />
          <rect x="11.5" y="7" width="2.5" height="7" rx="0.8" />
          <rect x="6.75" y="1.5" width="2.5" height="1.5" rx="0.6" opacity="0.65" />
        </svg>
      );
    case 'waves':
      return (
        <svg
          viewBox="0 0 16 16"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
          className={className}
          aria-hidden="true"
        >
          <path d="M1.5 9C3.2 5.2 4.8 5.2 6.5 9C8.2 12.8 9.8 12.8 11.5 9C12.7 6.3 13.7 6.3 14.5 8" />
          <path d="M1.5 11.5C3.5 9.2 5.2 9.2 7 11.5C8.8 13.5 10.6 13.5 12.5 11.5L14.5 9.5" opacity="0.55" />
        </svg>
      );
    case 'aurora':
      return (
        <svg
          viewBox="0 0 16 16"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          className={className}
          aria-hidden="true"
        >
          <path d="M2 12.5C4.5 10.2 6.5 13 9 11C11 9.4 12.5 11.2 14 9.5" />
          <path d="M3.5 11.5V4.5M6.5 11.8V2.5M9.5 10.6V3.5M12.5 10.3V5.5" opacity="0.78" />
        </svg>
      );
    case 'vu':
      return (
        <svg viewBox="0 0 16 16" fill="currentColor" className={className} aria-hidden="true">
          <rect x="1.5" y="4" width="10.5" height="2.6" rx="1.2" />
          <rect x="13" y="4" width="1.5" height="2.6" rx="0.7" opacity="0.6" />
          <rect x="1.5" y="9.4" width="8.2" height="2.6" rx="1.2" />
          <rect x="11" y="9.4" width="1.5" height="2.6" rx="0.7" opacity="0.6" />
        </svg>
      );
    case 'matrix':
      return (
        <svg viewBox="0 0 16 16" fill="currentColor" className={className} aria-hidden="true">
          <circle cx="3.5" cy="12" r="1.2" />
          <circle cx="8" cy="12" r="1.2" />
          <circle cx="12.5" cy="12" r="1.2" />
          <circle cx="3.5" cy="8" r="1.2" />
          <circle cx="8" cy="8" r="1.2" />
          <circle cx="12.5" cy="8" r="1.2" opacity="0.35" />
          <circle cx="3.5" cy="4" r="1.2" opacity="0.35" />
          <circle cx="8" cy="4" r="1.2" />
          <circle cx="12.5" cy="4" r="1.2" opacity="0.2" />
        </svg>
      );
    case 'oscilloscope':
      return (
        <svg
          viewBox="0 0 16 16"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={className}
          aria-hidden="true"
        >
          <path d="M1.5 8H14.5" opacity="0.25" strokeWidth="1" />
          <path d="M8 2.5V13.5" opacity="0.25" strokeWidth="1" />
          <path d="M1.5 8C2.8 8 3.2 10.6 4.4 10.6C5.6 10.6 6.2 3.2 8 3.2C9.8 3.2 10.4 12.6 11.6 12.6C12.8 12.6 13.2 8 14.5 8" />
        </svg>
      );
    case 'analog':
      return (
        <svg
          viewBox="0 0 16 16"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          className={className}
          aria-hidden="true"
        >
          <path d="M2.2 11.2A6.5 6.5 0 0 1 13.8 11.2" opacity="0.55" />
          <path d="M8 12.5L5.2 5.4" />
          <circle cx="8" cy="12.5" r="1.2" fill="currentColor" stroke="none" />
        </svg>
      );
    case 'constellation':
      return (
        <svg
          viewBox="0 0 16 16"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.1"
          className={className}
          aria-hidden="true"
        >
          <path d="M3 11L6.5 4.5L12.5 6.5L10 12.5L3 11ZM6.5 4.5L10 12.5" opacity="0.5" />
          <circle cx="3" cy="11" r="1.35" fill="currentColor" stroke="none" />
          <circle cx="6.5" cy="4.5" r="1.45" fill="currentColor" stroke="none" />
          <circle cx="12.5" cy="6.5" r="1.35" fill="currentColor" stroke="none" />
          <circle cx="10" cy="12.5" r="1.25" fill="currentColor" stroke="none" />
        </svg>
      );
  }
};

interface AudioEqualizerProps {
  style: EqualizerStyle;
  audioLevels: number[];
  status: PlaybackStatus;
  volume: number;
  muted: boolean;
  variant?: 'studio' | 'compact';
  narrow?: boolean;
  className?: string;
}

const BAND_WEIGHTS = [
  0.42, 0.58, 0.74, 0.88, 0.96, 0.82, 0.68, 0.92,
  1.0, 0.88, 0.74, 0.96, 0.9, 0.76, 0.94, 0.8,
  0.64, 0.84, 0.72, 0.58, 0.46, 0.36
];

function computeBands(
  count: number,
  audioLevels: number[],
  status: PlaybackStatus,
  volume: number,
  muted: boolean,
  phase: number
): number[] {
  const levelCount = Math.max(1, audioLevels.length);
  const isPlaying = status === 'playing';
  const isLoading = status === 'loading';
  const volScale = muted ? 0.28 : 0.62 + volume * 0.42;

  return Array.from({ length: count }, (_, idx) => {
    const weight = BAND_WEIGHTS[idx % BAND_WEIGHTS.length];
    if (isPlaying) {
      const a = audioLevels[idx % levelCount] ?? 45;
      const b = audioLevels[(idx * 2 + 1) % levelCount] ?? 35;
      const harmonic = Math.sin(phase * 2.2 + idx * 0.72) * 10;
      const raw = (a * 0.62 + b * 0.38) * weight * volScale + harmonic;
      return Math.max(12, Math.min(100, Math.round(raw)));
    }
    if (isLoading) {
      const pulse = ((Math.sin(phase * 3.1 - idx * 0.55) + 1) * 0.5) * 46 + 18;
      return Math.round(pulse);
    }
    return Math.round(12 + weight * 14);
  });
}

export const AudioEqualizer: React.FC<AudioEqualizerProps> = ({
  style,
  audioLevels,
  status,
  volume,
  muted,
  variant = 'studio',
  narrow = false,
  className = ''
}) => {
  const rawUid = useId();
  const uid = rawUid.replace(/[^a-zA-Z0-9_-]/g, '');

  const isPlaying = status === 'playing';
  const isLoading = status === 'loading';

  const [animState, setAnimState] = useState<{
    phase: number;
    peaks: number[];
    vuLeft: number;
    vuRight: number;
  }>({
    phase: 0,
    peaks: Array(24).fill(18),
    vuLeft: 18,
    vuRight: 16
  });

  const audioLevelsRef = useRef(audioLevels);
  audioLevelsRef.current = audioLevels;
  const volumeRef = useRef(volume);
  volumeRef.current = volume;
  const mutedRef = useRef(muted);
  mutedRef.current = muted;

  const bandCount = useMemo(() => {
    if (variant === 'compact') {
      if (style === 'led') return 14;
      if (style === 'matrix') return 14;
      if (style === 'aurora') return 14;
      if (style === 'vu') return 16;
      if (style === 'oscilloscope') return 18;
      if (style === 'analog') return 16;
      if (style === 'constellation') return 14;
      return 16;
    }
    if (style === 'aurora') return narrow ? 20 : 28;
    if (style === 'matrix') return narrow ? 16 : 22;
    if (style === 'led') return narrow ? 16 : 22;
    if (style === 'oscilloscope') return 24;
    if (style === 'analog') return 24;
    if (style === 'constellation') return 24;
    if (style === 'vu') return 24;
    return 24;
  }, [variant, style, narrow]);

  // Smooth ~30fps animation loop for phase, peak-hold decay & analog VU needle ballistics
  useEffect(() => {
    if (!isPlaying && !isLoading) return;
    if (typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return;
    }

    let rafId = 0;
    let lastTs = performance.now();

    const step = (now: number) => {
      const elapsed = now - lastTs;
      if (elapsed >= 32) {
        const dt = Math.min(0.08, elapsed / 1000);
        lastTs = now;
        setAnimState(prev => {
          const nextPhase = (prev.phase + dt * (isPlaying ? 3.2 : 2.1)) % (Math.PI * 200);
          const currentBands = computeBands(
            bandCount,
            audioLevelsRef.current,
            status,
            volumeRef.current,
            mutedRef.current,
            nextPhase
          );
          const nextPeaks = prev.peaks.slice(0, 24);
          for (let i = 0; i < currentBands.length; i++) {
            const cur = currentBands[i] ?? 12;
            const prevPeak = nextPeaks[i] ?? 12;
            nextPeaks[i] = cur >= prevPeak ? cur : Math.max(cur, prevPeak - (isPlaying ? 1.8 : 3.5));
          }

          const half = Math.max(1, Math.ceil(currentBands.length / 2));
          const targetL =
            currentBands.slice(0, half).reduce((a, b) => a + b, 0) / half +
            (isPlaying ? Math.sin(nextPhase * 1.9) * 6 : 0);
          const targetR =
            currentBands.slice(Math.floor(currentBands.length / 2)).reduce((a, b) => a + b, 0) / half +
            (isPlaying ? Math.cos(nextPhase * 2.1 + 0.8) * 6 : 0);
          const clampL = Math.max(6, Math.min(100, targetL));
          const clampR = Math.max(6, Math.min(100, targetR));
          const vuLeft = prev.vuLeft + (clampL - prev.vuLeft) * (clampL > prev.vuLeft ? 0.34 : 0.18);
          const vuRight = prev.vuRight + (clampR - prev.vuRight) * (clampR > prev.vuRight ? 0.34 : 0.18);

          return { phase: nextPhase, peaks: nextPeaks, vuLeft, vuRight };
        });
      }
      rafId = requestAnimationFrame(step);
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying, isLoading, status, bandCount]);

  const phase = animState.phase;
  const peaks = animState.peaks;

  const bands = useMemo(
    () => computeBands(bandCount, audioLevels, status, volume, muted, phase),
    [bandCount, audioLevels, status, volume, muted, phase]
  );

  // ------------------------------------------------------------------
  // 1. LED-SPECTRUM WITH PEAK HOLD
  // ------------------------------------------------------------------
  if (style === 'led') {
    const segments = variant === 'compact' ? 5 : 7;
    return (
      <div
        className={`relative flex items-end justify-between w-full h-full ${
          variant === 'compact' ? 'gap-[3px]' : 'gap-1 sm:gap-1.5'
        } ${className}`}
      >
        {bands.map((val, colIdx) => {
          const litCount = Math.max(
            isPlaying ? 1 : 0,
            Math.round((val / 100) * segments)
          );
          const peakSeg = Math.min(
            segments - 1,
            Math.max(0, Math.round(((peaks[colIdx] ?? val) / 100) * (segments - 1)))
          );

          return (
            <div
              key={colIdx}
              className={`flex-1 flex flex-col-reverse justify-between h-full ${
                variant === 'compact' ? 'gap-[2px]' : 'gap-[3px]'
              }`}
            >
              {Array.from({ length: segments }, (_, segIdx) => {
                const isLit = segIdx < litCount;
                const isPeak = isPlaying && segIdx === peakSeg && peakSeg >= litCount;
                const ratio = segIdx / Math.max(1, segments - 1);

                let activeBg = 'bg-sky-400';
                let glow = '';
                if (ratio >= 0.78) {
                  activeBg = 'bg-indigo-400';
                  glow = 'shadow-[0_0_8px_rgba(99,102,241,0.75)]';
                } else if (ratio >= 0.42) {
                  activeBg = 'bg-[#14F1D9]';
                  glow = 'shadow-[0_0_7px_var(--primary-glow)]';
                }

                return (
                  <div
                    key={segIdx}
                    className={`w-full flex-1 rounded-full transition-opacity duration-100 ${
                      isPeak
                        ? 'bg-white/95 opacity-95 shadow-[0_0_6px_#14F1D9]'
                        : isLit
                        ? `${activeBg} ${isPlaying ? 'opacity-95' : isLoading ? 'opacity-55' : 'opacity-35'} ${
                            isPlaying ? glow : ''
                          }`
                        : 'bg-[var(--dim)]/15 opacity-60'
                    }`}
                  />
                );
              })}
            </div>
          );
        })}
      </div>
    );
  }

  // ------------------------------------------------------------------
  // 2. LIQUID OCEANIC WAVES (Multi-ribbon SVG)
  // ------------------------------------------------------------------
  if (style === 'waves') {
    const w = variant === 'compact' ? 120 : 420;
    const h = variant === 'compact' ? 32 : 76;
    const midY = h / 2;
    const energy =
      bands.reduce((acc, v) => acc + v, 0) / Math.max(1, bands.length) / 100;
    const ampBase = isPlaying ? Math.max(0.22, energy) : isLoading ? 0.32 : 0.12;

    const buildWavePath = (
      freq: number,
      speedMult: number,
      phaseOffset: number,
      ampMult: number,
      closed: boolean
    ) => {
      const points = variant === 'compact' ? 28 : 56;
      const coords: Array<[number, number]> = [];
      for (let i = 0; i <= points; i++) {
        const t = i / points;
        const x = t * w;
        const envelope = Math.sin(t * Math.PI); // Smooth tapered ends
        const bandVal = bands[Math.floor(t * (bands.length - 1))] / 100;
        const localAmp = h * 0.42 * ampBase * ampMult * (0.55 + bandVal * 0.65) * envelope;
        const y =
          midY +
          Math.sin(t * Math.PI * freq + phase * speedMult + phaseOffset) * localAmp +
          Math.cos(t * Math.PI * (freq * 0.5) - phase * 0.7 + phaseOffset) * (localAmp * 0.3);
        coords.push([Number(x.toFixed(1)), Number(y.toFixed(1))]);
      }

      const d = coords
        .map((pt, idx) => `${idx === 0 ? 'M' : 'L'}${pt[0]},${pt[1]}`)
        .join(' ');
      if (!closed) return d;
      return `${d} L${w},${h} L0,${h} Z`;
    };

    const gradIndigo = `wave-indigo-${uid}`;
    const gradCyan = `wave-cyan-${uid}`;
    const gradCore = `wave-core-${uid}`;

    return (
      <div className={`relative w-full h-full flex items-center justify-center ${className}`}>
        <svg
          viewBox={`0 0 ${w} ${h}`}
          preserveAspectRatio="none"
          className="w-full h-full overflow-visible"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id={gradIndigo} x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#6366F1" stopOpacity="0.1" />
              <stop offset="50%" stopColor="#6366F1" stopOpacity="0.7" />
              <stop offset="100%" stopColor="#38BDF8" stopOpacity="0.1" />
            </linearGradient>
            <linearGradient id={gradCyan} x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.15" />
              <stop offset="50%" stopColor="#38BDF8" stopOpacity="0.88" />
              <stop offset="100%" stopColor="#14F1D9" stopOpacity="0.15" />
            </linearGradient>
            <linearGradient id={gradCore} x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#14F1D9" stopOpacity="0.2" />
              <stop offset="50%" stopColor="#14F1D9" stopOpacity="1" />
              <stop offset="100%" stopColor="#6366F1" stopOpacity="0.2" />
            </linearGradient>
          </defs>

          {/* Back translucent ribbon */}
          <path
            d={buildWavePath(3.2, 0.8, 1.4, 0.85, true)}
            fill={`url(#${gradIndigo})`}
            opacity={isPlaying ? 0.25 : 0.1}
          />
          <path
            d={buildWavePath(3.2, 0.8, 1.4, 0.85, false)}
            fill="none"
            stroke={`url(#${gradIndigo})`}
            strokeWidth={variant === 'compact' ? 1.4 : 2}
            strokeLinecap="round"
            opacity={isPlaying ? 0.8 : 0.4}
          />

          {/* Mid sky ribbon */}
          <path
            d={buildWavePath(4.5, -1.1, 2.7, 0.95, false)}
            fill="none"
            stroke={`url(#${gradCyan})`}
            strokeWidth={variant === 'compact' ? 1.5 : 2.2}
            strokeLinecap="round"
            opacity={isPlaying ? 0.88 : 0.45}
          />

          {/* Front luminous cyan crest */}
          <path
            d={buildWavePath(5.4, 1.35, 0, 1.05, false)}
            fill="none"
            stroke={`url(#${gradCore})`}
            strokeWidth={variant === 'compact' ? 1.8 : 2.6}
            strokeLinecap="round"
            style={{
              filter: isPlaying ? 'drop-shadow(0 0 6px rgba(20, 241, 217, 0.65))' : 'none'
            }}
          />
        </svg>
      </div>
    );
  }

  // ------------------------------------------------------------------
  // 3. NORTHERN LIGHTS "AURORA" (Flowing Curtains & Vertical Light Rays)
  // ------------------------------------------------------------------
  if (style === 'aurora') {
    const isCompact = variant === 'compact';
    const w = isCompact ? 112 : 420;
    const h = isCompact ? 26 : 96;
    const steps = isCompact ? 22 : 44;
    const pillarCount = bands.length;
    const activeOpacity = isPlaying ? 1 : isLoading ? 0.65 : 0.42;

    const curtainFrontGrad = `aurora-curtain-front-${uid}`;
    const curtainBackGrad = `aurora-curtain-back-${uid}`;
    const horizonGrad = `aurora-horizon-${uid}`;
    const rayCyanGrad = `aurora-ray-cyan-${uid}`;
    const rayVioletGrad = `aurora-ray-violet-${uid}`;

    const getHorizonY = (t: number, shift: number, ampScale: number) => {
      const base = h * 0.82;
      const sway =
        Math.sin(t * Math.PI * 2.4 + phase * 0.85 + shift) * (h * 0.08 * ampScale) +
        Math.cos(t * Math.PI * 4.1 - phase * 0.6 + shift) * (h * 0.04 * ampScale);
      return base + sway;
    };

    const buildCurtainPolygon = (shift: number, reachScale: number, ampScale: number) => {
      const bottomPts: Array<[number, number]> = [];
      const topPts: Array<[number, number]> = [];

      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const x = t * w;
        const bandVal = (bands[Math.min(bands.length - 1, Math.floor(t * bands.length))] ?? 30) / 100;
        const envelope = 0.35 + 0.65 * Math.sin(t * Math.PI);
        const by = getHorizonY(t, shift, ampScale);
        const rise =
          h *
          reachScale *
          envelope *
          ((isPlaying ? 0.36 + bandVal * 0.54 : isLoading ? 0.38 : 0.24) +
            Math.sin(t * Math.PI * 3.5 + phase * 1.15 + shift) * 0.08);
        const ty = Math.max(2, by - rise);
        bottomPts.push([Number(x.toFixed(1)), Number(by.toFixed(1))]);
        topPts.push([Number(x.toFixed(1)), Number(ty.toFixed(1))]);
      }

      const topPath = topPts.map((p, idx) => `${idx === 0 ? 'M' : 'L'}${p[0]},${p[1]}`).join(' ');
      const bottomReversed = [...bottomPts]
        .reverse()
        .map(p => `L${p[0]},${p[1]}`)
        .join(' ');
      return `${topPath} ${bottomReversed} Z`;
    };

    const buildHorizonLine = (shift: number, ampScale: number) => {
      const pts: string[] = [];
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const x = (t * w).toFixed(1);
        const y = getHorizonY(t, shift, ampScale).toFixed(1);
        pts.push(`${i === 0 ? 'M' : 'L'}${x},${y}`);
      }
      return pts.join(' ');
    };

    return (
      <div className={`relative w-full h-full flex items-center justify-center overflow-hidden ${className}`}>
        <svg
          viewBox={`0 0 ${w} ${h}`}
          preserveAspectRatio="none"
          className="w-full h-full"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id={curtainBackGrad} x1="0%" y1="100%" x2="0%" y2="0%">
              <stop offset="0%" stopColor="#6366F1" stopOpacity="0.65" />
              <stop offset="45%" stopColor="#38BDF8" stopOpacity="0.34" />
              <stop offset="100%" stopColor="#A855F7" stopOpacity="0" />
            </linearGradient>
            <linearGradient id={curtainFrontGrad} x1="0%" y1="100%" x2="0%" y2="0%">
              <stop offset="0%" stopColor="#14F1D9" stopOpacity="0.82" />
              <stop offset="42%" stopColor="#2DD4BF" stopOpacity="0.42" />
              <stop offset="80%" stopColor="#818CF8" stopOpacity="0.12" />
              <stop offset="100%" stopColor="#818CF8" stopOpacity="0" />
            </linearGradient>
            <linearGradient id={horizonGrad} x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.2" />
              <stop offset="30%" stopColor="#14F1D9" stopOpacity="1" />
              <stop offset="68%" stopColor="#818CF8" stopOpacity="0.95" />
              <stop offset="100%" stopColor="#14F1D9" stopOpacity="0.25" />
            </linearGradient>
            <linearGradient id={rayCyanGrad} x1="0%" y1="100%" x2="0%" y2="0%">
              <stop offset="0%" stopColor="#14F1D9" stopOpacity="0.95" />
              <stop offset="55%" stopColor="#38BDF8" stopOpacity="0.45" />
              <stop offset="100%" stopColor="#14F1D9" stopOpacity="0" />
            </linearGradient>
            <linearGradient id={rayVioletGrad} x1="0%" y1="100%" x2="0%" y2="0%">
              <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.85" />
              <stop offset="50%" stopColor="#818CF8" stopOpacity="0.48" />
              <stop offset="100%" stopColor="#C084FC" stopOpacity="0" />
            </linearGradient>
          </defs>

          {/* Back indigo-sky aurora veil */}
          <path
            d={buildCurtainPolygon(1.8, 0.82, isPlaying ? 1 : 0.45)}
            fill={`url(#${curtainBackGrad})`}
            opacity={activeOpacity * 0.78}
          />

          {/* Front emerald-cyan aurora veil */}
          <path
            d={buildCurtainPolygon(0, 0.72, isPlaying ? 1 : 0.45)}
            fill={`url(#${curtainFrontGrad})`}
            opacity={activeOpacity * 0.88}
          />

          {/* Shimmering vertical aurora light pillars */}
          {bands.map((val, idx) => {
            const t = (idx + 0.5) / pillarCount;
            const x = t * w;
            const by = getHorizonY(t, 0, isPlaying ? 1 : 0.45);
            const pillarReach = (isPlaying ? 0.24 + (val / 100) * 0.62 : isLoading ? 0.34 : 0.2) * h;
            const ty = Math.max(2, by - pillarReach);
            const rayWidth = isCompact
              ? 2.2
              : narrow
              ? 4.2 + (val / 100) * 3.2
              : 4.5 + (val / 100) * 3.8;
            const useViolet = idx % 3 === 1;

            return (
              <rect
                key={idx}
                x={(x - rayWidth / 2).toFixed(1)}
                y={ty.toFixed(1)}
                width={rayWidth.toFixed(1)}
                height={Math.max(2, by - ty).toFixed(1)}
                rx={(rayWidth / 2).toFixed(1)}
                fill={`url(#${useViolet ? rayVioletGrad : rayCyanGrad})`}
                opacity={activeOpacity * (0.45 + (val / 100) * 0.55)}
              />
            );
          })}

          {/* Crisp luminous aurora horizon crest */}
          <path
            d={buildHorizonLine(0, isPlaying ? 1 : 0.45)}
            fill="none"
            stroke={`url(#${horizonGrad})`}
            strokeWidth={isCompact ? 1.4 : 2.1}
            strokeLinecap="round"
            opacity={activeOpacity}
            style={{
              filter: isPlaying ? 'drop-shadow(0 0 6px rgba(20, 241, 217, 0.75))' : 'none'
            }}
          />

          {/* Subtle starlight motes in studio mode */}
          {!isCompact &&
            [0.14, 0.29, 0.48, 0.66, 0.83].map((sx, idx) => {
              const twinkle = isPlaying
                ? 0.35 + ((Math.sin(phase * 1.9 + idx * 1.7) + 1) * 0.5) * 0.6
                : 0.22;
              return (
                <circle
                  key={idx}
                  cx={(sx * w).toFixed(1)}
                  cy={(8 + (idx % 3) * 6).toFixed(1)}
                  r={idx % 2 === 0 ? 1.15 : 0.85}
                  fill={idx % 2 === 0 ? '#E0F2FE' : '#14F1D9'}
                  opacity={twinkle}
                />
              );
            })}
        </svg>
      </div>
    );
  }

  // ------------------------------------------------------------------
  // 4. MIRRORED STEREO VU METERS (L / R Channels)
  // ------------------------------------------------------------------
  if (style === 'vu') {
    const segCount = variant === 'compact' ? 12 : 22;
    const leftVal =
      bands.slice(0, Math.ceil(bands.length / 2)).reduce((a, b) => a + b, 0) /
      Math.max(1, Math.ceil(bands.length / 2));
    const rightVal =
      bands.slice(Math.floor(bands.length / 2)).reduce((a, b) => a + b, 0) /
      Math.max(1, Math.ceil(bands.length / 2));

    const leftBoosted = Math.min(100, Math.round(leftVal * (isPlaying ? 1.18 : 1)));
    const rightBoosted = Math.min(100, Math.round(rightVal * (isPlaying ? 1.18 : 1)));
    const leftPeak = Math.min(segCount - 1, Math.round(((peaks[0] ?? leftBoosted) / 100) * (segCount - 1)));
    const rightPeak = Math.min(segCount - 1, Math.round(((peaks[1] ?? rightBoosted) / 100) * (segCount - 1)));

    const renderChannel = (label: 'L' | 'R', val: number, peakIdx: number) => {
      const lit = Math.max(isPlaying ? 1 : 0, Math.round((val / 100) * segCount));
      return (
        <div className="flex items-center gap-1.5 w-full">
          <span className="text-[9px] font-mono font-bold text-[var(--dim)] w-2.5 text-center shrink-0">
            {label}
          </span>
          <div className={`flex-1 flex items-center ${variant === 'compact' ? 'gap-[2px]' : 'gap-1'}`}>
            {Array.from({ length: segCount }, (_, i) => {
              const active = i < lit;
              const isPeak = isPlaying && i === peakIdx && peakIdx >= lit;
              const ratio = i / Math.max(1, segCount - 1);

              let colorCls = 'bg-sky-400';
              if (ratio >= 0.78) {
                colorCls = 'bg-indigo-400 shadow-[0_0_6px_rgba(99,102,241,0.7)]';
              } else if (ratio >= 0.45) {
                colorCls = 'bg-[#14F1D9] shadow-[0_0_6px_var(--primary-glow)]';
              }

              return (
                <div
                  key={i}
                  className={`flex-1 rounded-[2px] transition-opacity duration-75 ${
                    variant === 'compact' ? 'h-2' : 'h-[11px]'
                  } ${
                    isPeak
                      ? 'bg-white/95 opacity-95'
                      : active
                      ? `${colorCls} ${isPlaying ? 'opacity-95' : isLoading ? 'opacity-55' : 'opacity-35'}`
                      : 'bg-[var(--dim)]/15 opacity-60'
                  }`}
                />
              );
            })}
          </div>
        </div>
      );
    };

    return (
      <div className={`w-full h-full flex flex-col justify-center ${variant === 'compact' ? 'gap-1' : 'gap-[7px]'} ${className}`}>
        {renderChannel('L', leftBoosted, leftPeak)}
        {renderChannel('R', rightBoosted, rightPeak)}
      </div>
    );
  }

  // ------------------------------------------------------------------
  // 5. GLOWING OSCILLOSCOPE TRACE WITH PRECISION GRID
  // ------------------------------------------------------------------
  if (style === 'oscilloscope') {
    const isCompact = variant === 'compact';
    const w = isCompact ? 112 : 420;
    const h = isCompact ? 26 : 92;
    const midY = h / 2;
    const ptsCount = isCompact ? 32 : 72;
    const energy =
      bands.reduce((acc, v) => acc + v, 0) / Math.max(1, bands.length) / 100;
    const ampScale = isPlaying ? Math.max(0.32, energy * 1.15) : isLoading ? 0.34 : 0.14;

    const coords: Array<[number, number]> = [];
    for (let i = 0; i <= ptsCount; i++) {
      const t = i / ptsCount;
      const x = t * w;
      const edgeTaper = Math.pow(Math.sin(t * Math.PI), 0.55);
      const bIdx = Math.min(bands.length - 1, Math.floor(t * bands.length));
      const bandVal = (bands[bIdx] ?? 40) / 100;
      const centerEmphasis = 0.55 + 0.65 * Math.sin(t * Math.PI);
      const wave =
        Math.sin(t * Math.PI * 9.5 + phase * 1.85) * 0.56 +
        Math.sin(t * Math.PI * 4.2 - phase * 1.15 + 0.9) * 0.34 +
        Math.cos(t * Math.PI * 15.0 + phase * 2.4) * 0.18;
      const y =
        midY +
        wave * (h * 0.38) * ampScale * (0.52 + bandVal * 0.65) * centerEmphasis * edgeTaper;
      coords.push([x, Math.max(3, Math.min(h - 3, y))]);
    }

    // Smooth quadratic midpoint spline for authentic analog oscilloscope phosphor trace
    let traceD = `M${coords[0][0].toFixed(1)},${coords[0][1].toFixed(1)}`;
    for (let i = 1; i < coords.length - 1; i++) {
      const xc = (coords[i][0] + coords[i + 1][0]) / 2;
      const yc = (coords[i][1] + coords[i + 1][1]) / 2;
      traceD += ` Q${coords[i][0].toFixed(1)},${coords[i][1].toFixed(1)} ${xc.toFixed(1)},${yc.toFixed(1)}`;
    }
    const lastPt = coords[coords.length - 1];
    traceD += ` L${lastPt[0].toFixed(1)},${lastPt[1].toFixed(1)}`;

    const hLines = isCompact ? [0.25, 0.5, 0.75] : [0.2, 0.35, 0.5, 0.65, 0.8];
    const vCount = isCompact ? 5 : 10;
    const oscGrad = `osc-trace-${uid}`;

    return (
      <div className={`relative w-full h-full flex items-center justify-center overflow-hidden ${className}`}>
        <svg
          viewBox={`0 0 ${w} ${h}`}
          preserveAspectRatio="none"
          className="w-full h-full"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id={oscGrad} x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#2DD4BF" stopOpacity="0.6" />
              <stop offset="22%" stopColor="#14F1D9" stopOpacity="0.98" />
              <stop offset="50%" stopColor="#67E8F9" stopOpacity="1" />
              <stop offset="78%" stopColor="#14F1D9" stopOpacity="0.98" />
              <stop offset="100%" stopColor="#38BDF8" stopOpacity="0.6" />
            </linearGradient>
          </defs>

          {/* Subtle instrument reticle grid */}
          {hLines.map((ratio, idx) => (
            <line
              key={`h-${idx}`}
              x1={0}
              y1={(h * ratio).toFixed(1)}
              x2={w}
              y2={(h * ratio).toFixed(1)}
              stroke={ratio === 0.5 ? 'rgba(56, 189, 248, 0.16)' : 'rgba(56, 189, 248, 0.08)'}
              strokeWidth={1}
              vectorEffect="non-scaling-stroke"
            />
          ))}
          {Array.from({ length: vCount - 1 }, (_, idx) => {
            const x = ((idx + 1) / vCount) * w;
            return (
              <line
                key={`v-${idx}`}
                x1={x.toFixed(1)}
                y1={0}
                x2={x.toFixed(1)}
                y2={h}
                stroke="rgba(56, 189, 248, 0.08)"
                strokeWidth={1}
                vectorEffect="non-scaling-stroke"
              />
            );
          })}

          {/* Phosphor outer aura */}
          <path
            d={traceD}
            fill="none"
            stroke="#14F1D9"
            strokeWidth={isCompact ? 3.2 : 5}
            strokeLinecap="round"
            strokeLinejoin="round"
            opacity={isPlaying ? 0.24 : isLoading ? 0.14 : 0.08}
          />

          {/* Primary glowing trace */}
          <path
            d={traceD}
            fill="none"
            stroke={`url(#${oscGrad})`}
            strokeWidth={isCompact ? 1.45 : 2.15}
            strokeLinecap="round"
            strokeLinejoin="round"
            opacity={isPlaying ? 0.98 : isLoading ? 0.65 : 0.42}
            style={{
              filter: isPlaying ? 'drop-shadow(0 0 6px rgba(20, 241, 217, 0.8))' : 'none'
            }}
          />
        </svg>
      </div>
    );
  }

  // ------------------------------------------------------------------
  // 6. DUAL ANALOG NEEDLE VU METERS ("LEFT · VU" & "RIGHT · VU")
  // ------------------------------------------------------------------
  if (style === 'analog') {
    const isCompact = variant === 'compact';
    const w = isCompact ? 112 : 360;
    const h = isCompact ? 28 : 112;
    const leftLevel = isPlaying ? animState.vuLeft : isLoading ? 36 + Math.sin(phase * 2) * 14 : 12;
    const rightLevel = isPlaying ? animState.vuRight : isLoading ? 36 + Math.cos(phase * 2) * 14 : 12;

    const dials = isCompact
      ? [
          { cx: 30, cy: 23, r: 17.5, needleLen: 15.5, level: leftLevel, label: '' },
          { cx: 82, cy: 23, r: 17.5, needleLen: 15.5, level: rightLevel, label: '' }
        ]
      : [
          { cx: 91, cy: 98, r: 96, needleLen: 88, level: leftLevel, label: 'LEFT · VU' },
          { cx: 269, cy: 98, r: 96, needleLen: 88, level: rightLevel, label: 'RIGHT · VU' }
        ];

    const tickCount = isCompact ? 11 : 19;
    const minDeg = -64;
    const maxDeg = 64;

    return (
      <div className={`relative w-full h-full flex items-center justify-center overflow-hidden ${className}`}>
        <svg
          data-analogue-meter={variant}
          viewBox={`0 0 ${w} ${h}`}
          preserveAspectRatio="xMidYMid meet"
          className="w-full h-full"
          aria-hidden="true"
        >
          {dials.map((dial, dIdx) => {
            const norm = Math.max(0, Math.min(1, dial.level / 100));
            const needleDeg = -58 + norm * 114;
            const needleRad = ((needleDeg - 90) * Math.PI) / 180;
            const nx = dial.cx + Math.cos(needleRad) * dial.needleLen;
            const ny = dial.cy + Math.sin(needleRad) * dial.needleLen;
            const isPeaking = isPlaying && norm > 0.74;

            return (
              <g key={dIdx}>
                {/* Radial scale ticks */}
                {Array.from({ length: tickCount }, (_, tIdx) => {
                  const ratio = tIdx / (tickCount - 1);
                  const deg = minDeg + ratio * (maxDeg - minDeg);
                  const rad = ((deg - 90) * Math.PI) / 180;
                  const isCenter = tIdx === Math.floor(tickCount / 2);
                  const isRedZone = ratio >= 0.76;
                  const isGreenZone = tIdx < 3;
                  const innerR = dial.r - (isCompact ? (isCenter ? 4.2 : 3.2) : isCenter ? 10 : 7.5);
                  const outerR = dial.r;
                  const x1 = dial.cx + Math.cos(rad) * innerR;
                  const y1 = dial.cy + Math.sin(rad) * innerR;
                  const x2 = dial.cx + Math.cos(rad) * outerR;
                  const y2 = dial.cy + Math.sin(rad) * outerR;

                  const stroke = isRedZone
                    ? isPeaking
                      ? '#FB7185'
                      : 'rgba(248, 113, 113, 0.78)'
                    : isGreenZone
                    ? 'rgba(74, 222, 128, 0.78)'
                    : isCenter
                    ? 'rgba(148, 163, 184, 0.72)'
                    : 'rgba(148, 163, 184, 0.42)';

                  return (
                    <line
                      key={tIdx}
                      data-vu-tick={tIdx}
                      x1={x1.toFixed(1)}
                      y1={y1.toFixed(1)}
                      x2={x2.toFixed(1)}
                      y2={y2.toFixed(1)}
                      stroke={stroke}
                      strokeWidth={isCompact ? (isCenter ? 1.15 : 0.85) : isCenter ? 1.8 : 1.25}
                      strokeLinecap="round"
                    />
                  );
                })}

                {/* Warm needle glow */}
                <line
                  x1={dial.cx}
                  y1={dial.cy}
                  x2={nx.toFixed(1)}
                  y2={ny.toFixed(1)}
                  stroke="#F59E0B"
                  strokeWidth={isCompact ? 2.6 : 4.6}
                  strokeLinecap="round"
                  opacity={isPlaying ? 0.34 : 0.14}
                />

                {/* Crisp warm-amber / cream needle */}
                <line
                  x1={dial.cx}
                  y1={dial.cy}
                  x2={nx.toFixed(1)}
                  y2={ny.toFixed(1)}
                  stroke="#FDE68A"
                  strokeWidth={isCompact ? 1.35 : 2.2}
                  strokeLinecap="round"
                  opacity={isPlaying ? 0.96 : isLoading ? 0.7 : 0.48}
                  style={{
                    filter: isPlaying ? 'drop-shadow(0 0 5px rgba(251, 191, 36, 0.75))' : 'none'
                  }}
                />

                {/* Pivot pin */}
                <circle
                  cx={dial.cx}
                  cy={dial.cy}
                  r={isCompact ? 1.9 : 3.6}
                  fill="#64748B"
                  stroke="rgba(226, 232, 240, 0.35)"
                  strokeWidth={isCompact ? 0.5 : 0.8}
                />

                {/* Channel label */}
                {dial.label && (
                  <text
                    x={dial.cx}
                    y={110}
                    textAnchor="middle"
                    fill="rgba(148, 163, 184, 0.74)"
                    fontSize="9"
                    fontWeight="600"
                    letterSpacing="0.8"
                  >
                    {dial.label}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      </div>
    );
  }

  // ------------------------------------------------------------------
  // 7. CONSTELLATION NETWORK (Drifting Luminous Nodes & Edges)
  // ------------------------------------------------------------------
  if (style === 'constellation') {
    const isCompact = variant === 'compact';
    const w = isCompact ? 112 : 460;
    const h = isCompact ? 28 : 100;
    const nodeCount = isCompact ? 12 : 30;
    const maxDist = isCompact ? 36 : 90;

    const nodes = Array.from({ length: nodeCount }, (_, idx) => {
      // Organic golden-ratio distribution with subtle regional clustering
      const rawU = (idx * 0.61803398875 + 0.07) % 1;
      const u = rawU + Math.sin(rawU * Math.PI * 3.1 + idx * 0.4) * 0.045;
      const v = (idx * 0.38196601125 + 0.14) % 1;
      const bandIdx = idx % bands.length;
      const bandNorm = (bands[bandIdx] ?? 30) / 100;
      const motionScale = isPlaying ? 0.042 + bandNorm * 0.042 : isLoading ? 0.032 : 0.012;
      const fx = 0.55 + (idx % 5) * 0.14;
      const fy = 0.62 + (idx % 4) * 0.16;
      const px = idx * 1.47;
      const py = idx * 2.13;

      const x = Math.max(8, Math.min(w - 8, (0.06 + u * 0.88 + Math.sin(phase * fx + px) * motionScale) * w));
      const y = Math.max(6, Math.min(h - 6, (0.12 + v * 0.76 + Math.cos(phase * fy + py) * motionScale * 1.2) * h));
      return { x, y, bandNorm };
    });

    const edges: Array<{ x1: number; y1: number; x2: number; y2: number; opacity: number }> = [];
    for (let i = 0; i < nodes.length; i++) {
      for (let j = i + 1; j < nodes.length; j++) {
        const dx = nodes[i].x - nodes[j].x;
        const dy = nodes[i].y - nodes[j].y;
        const dist = Math.hypot(dx, dy);
        if (dist < maxDist) {
          const proximity = 1 - dist / maxDist;
          const energyBoost = (nodes[i].bandNorm + nodes[j].bandNorm) * 0.5;
          const alpha = proximity * (isPlaying ? 0.34 + energyBoost * 0.34 : isLoading ? 0.24 : 0.16);
          edges.push({
            x1: nodes[i].x,
            y1: nodes[i].y,
            x2: nodes[j].x,
            y2: nodes[j].y,
            opacity: Math.min(0.75, alpha)
          });
        }
      }
    }

    return (
      <div className={`relative w-full h-full flex items-center justify-center overflow-hidden ${className}`}>
        <svg
          viewBox={`0 0 ${w} ${h}`}
          preserveAspectRatio="xMidYMid slice"
          className="w-full h-full"
          aria-hidden="true"
        >
          {/* Network edges */}
          {edges.map((edge, idx) => (
            <line
              key={`e-${idx}`}
              x1={edge.x1.toFixed(1)}
              y1={edge.y1.toFixed(1)}
              x2={edge.x2.toFixed(1)}
              y2={edge.y2.toFixed(1)}
              stroke="#14F1D9"
              strokeWidth={isCompact ? 0.65 : 0.9}
              opacity={edge.opacity.toFixed(3)}
            />
          ))}

          {/* Luminous nodes */}
          {nodes.map((node, idx) => {
            const baseR = isCompact ? 1.05 : 1.7;
            const pulseR = baseR + (isPlaying ? node.bandNorm * (isCompact ? 0.55 : 1.2) : 0);
            const nodeOpacity = isPlaying ? 0.62 + node.bandNorm * 0.38 : isLoading ? 0.55 : 0.4;
            return (
              <g key={`n-${idx}`}>
                <circle
                  cx={node.x.toFixed(1)}
                  cy={node.y.toFixed(1)}
                  r={(pulseR * 2.3).toFixed(2)}
                  fill="#14F1D9"
                  opacity={(nodeOpacity * 0.22).toFixed(3)}
                />
                <circle
                  cx={node.x.toFixed(1)}
                  cy={node.y.toFixed(1)}
                  r={pulseR.toFixed(2)}
                  fill={idx % 4 === 0 ? '#A5F3FC' : '#5EEAD4'}
                  opacity={nodeOpacity.toFixed(3)}
                />
              </g>
            );
          })}
        </svg>
      </div>
    );
  }

  // ------------------------------------------------------------------
  // 8. MINIMALIST DOT-MATRIX GRID
  // ------------------------------------------------------------------
  const rows = variant === 'compact' ? 4 : 6;
  return (
    <div
      className={`relative flex items-end justify-between w-full h-full ${
        variant === 'compact' ? 'gap-[3px]' : 'gap-1 sm:gap-1.5'
      } ${className}`}
    >
      {bands.map((val, colIdx) => {
        const litRows = Math.max(
          isPlaying ? 1 : 0,
          Math.round((val / 100) * rows)
        );
        return (
          <div
            key={colIdx}
            className={`flex-1 flex flex-col-reverse items-center justify-between h-full ${
              variant === 'compact' ? 'gap-[2px]' : 'gap-1'
            }`}
          >
            {Array.from({ length: rows }, (_, rowIdx) => {
              const isLit = rowIdx < litRows;
              const isCap = isPlaying && rowIdx === litRows - 1 && litRows >= rows - 1;
              const ratio = rowIdx / Math.max(1, rows - 1);

              const dotColor =
                ratio >= 0.75
                  ? 'bg-indigo-400'
                  : ratio >= 0.4
                  ? 'bg-[#14F1D9]'
                  : 'bg-sky-400';

              return (
                <span
                  key={rowIdx}
                  className={`rounded-full transition-all duration-100 ${
                    variant === 'compact' ? 'w-1 h-1' : 'w-[5px] h-[5px]'
                  } ${
                    isCap
                      ? 'bg-white scale-110 shadow-[0_0_6px_#14F1D9]'
                      : isLit
                      ? `${dotColor} ${
                          isPlaying
                            ? 'opacity-95 shadow-[0_0_5px_var(--primary-glow)]'
                            : isLoading
                            ? 'opacity-55'
                            : 'opacity-35'
                        }`
                      : 'bg-[var(--dim)]/20 opacity-50'
                  }`}
                />
              );
            })}
          </div>
        );
      })}
    </div>
  );
};
