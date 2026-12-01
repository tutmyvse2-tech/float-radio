/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Station } from '../types';

export function parseM3U(text: string): Station[] {
  const result: Station[] = [];
  let pendingTitle = '';
  let pendingGroup = '';
  let pendingLogo = '';

  const lines = text.split(/\r?\n/);

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;

    const upper = line.toUpperCase();
    if (upper.startsWith('#EXTM3U')) {
      continue;
    }

    if (upper.startsWith('#EXTINF:')) {
      const commaIdx = line.indexOf(',');
      const header = commaIdx >= 0 ? line.slice(0, commaIdx) : line;
      const title = commaIdx >= 0 ? line.slice(commaIdx + 1).trim() : '';

      const matchAttr = (re: RegExp) => {
        const m = re.exec(header);
        return m ? m[1].trim() : '';
      };

      const logo = matchAttr(/tvg-logo\s*=\s*"([^"]*)"/i);
      const group = matchAttr(/group-title\s*=\s*"([^"]*)"/i);
      const nameAttr = matchAttr(/tvg-name\s*=\s*"([^"]*)"/i);

      pendingTitle = title || nameAttr;
      pendingGroup = group;
      pendingLogo = logo;
      continue;
    }

    if (upper.startsWith('#EXTGRP:')) {
      pendingGroup = line.slice(8).trim();
      continue;
    }

    if (upper.startsWith('#EXTIMG:')) {
      pendingLogo = line.slice(8).trim();
      continue;
    }

    if (line.startsWith('#')) {
      continue;
    }

    // Likely a stream URL
    if (/^(https?|icyx?|mms|rtsp):\/\//i.test(line)) {
      const streamUrl = line.replace(/^icyx?:\/\//i, 'http://');
      const fallbackName = guessNameFromUrl(streamUrl);
      const stationName = pendingTitle || (pendingGroup ? `${pendingGroup} — ${fallbackName}` : fallbackName);

      result.push({
        id: `m3u-${Math.random().toString(36).slice(2, 9)}`,
        name: stationName,
        url: streamUrl,
        genre: pendingGroup || 'M3U Плейлист',
        country: '',
        countryName: '',
        favicon: pendingLogo || '',
        bitrate: 0,
        m3u: true,
        listeners: 0
      });

      pendingTitle = '';
      pendingLogo = '';
    } else if (!pendingTitle) {
      pendingGroup = line;
    }
  }

  return result;
}

export function exportStationsToM3U(stations: Station[], playlistTitle = 'Float Radio Playlist'): string {
  const lines: string[] = ['#EXTM3U'];

  for (const s of stations) {
    const logoAttr = s.favicon ? ` tvg-logo="${s.favicon}"` : '';
    const groupAttr = s.genre ? ` group-title="${s.genre}"` : '';
    lines.push(`#EXTINF:-1${logoAttr}${groupAttr},${s.name}`);
    lines.push(s.url);
  }

  return lines.join('\n');
}

export function downloadM3U(stations: Station[], filename = 'float-radio-favorites.m3u8') {
  const content = exportStationsToM3U(stations);
  const blob = new Blob([content], { type: 'audio/x-mpegurl;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function guessNameFromUrl(url: string): string {
  try {
    const u = new URL(url);
    const p = u.pathname.split('/').filter(Boolean).pop() || u.hostname;
    return decodeURIComponent(p)
      .replace(/\.(mp3|aac|m3u8|pls|ogg|opus|flac)(\?.*)?$/i, '')
      .replace(/[-_+]+/g, ' ')
      .trim()
      .slice(0, 60) || u.hostname;
  } catch {
    return url.slice(0, 40);
  }
}
