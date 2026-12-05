/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface Station {
  id: string;
  stationuuid?: string;
  name: string;
  searchAliases?: string[];
  searchMatch?: 'similar';
  url: string;
  homepage?: string;
  language?: string;
  genre: string;
  /** Сырые теги станции (латиницей, как их отдаёт каталог) — для перевода на лету */
  genreTags?: string;
  country: string;
  countryName: string;
  favicon: string;
  bitrate: number;
  codec?: string;
  listeners?: number;
  votes?: number;
  m3u?: boolean;
  isCustom?: boolean;
  playedAt?: number;
}

export type PlaybackStatus = 'idle' | 'loading' | 'playing' | 'paused' | 'error';

export interface TrackMetadata {
  raw: string;
  title: string;
  artist: string;
  artwork?: string;
  timestamp: number;
}

export type SourceTab = 'all' | 'favorites' | 'history' | 'm3u' | 'custom';

export type ActiveView = 'stations' | 'player' | 'both';

export type ThemeMode = 'auto' | 'light' | 'dark';

export interface CountryItem {
  code: string;
  nameEn: string;
  nameRu: string;
  stationCount: number;
  flag: string;
}

export interface GenreItem {
  tag: string;
  nameRu: string;
  count: number;
}

export interface SleepTimerOption {
  minutes: number;
  label: string;
}

export type EqualizerPreset = 'flat' | 'bass_boost' | 'vocal' | 'treble' | 'electronic';

export type EqualizerStyle =
  | 'led'
  | 'waves'
  | 'aurora'
  | 'vu'
  | 'matrix'
  | 'oscilloscope'
  | 'analog'
  | 'constellation';

export type PlayerMoodId = 'ocean' | 'night_chill' | 'aurora' | 'pulse' | 'sunset' | 'cover';

declare global {
  interface Window {
    documentPictureInPicture?: {
      requestWindow: (options?: { width?: number; height?: number; preferInitialWindowPlacement?: boolean }) => Promise<Window>;
      window?: Window;
    };
    ym?: (id: number, action: string, ...args: unknown[]) => void;
  }
}
