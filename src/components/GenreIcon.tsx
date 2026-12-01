/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';

interface GenreIconProps {
  genre: string;
  className?: string;
}

type GenreIconType =
  | 'rock'
  | 'metal'
  | 'jazz'
  | 'electronic'
  | 'club'
  | 'chill'
  | 'lofi'
  | 'classical'
  | 'pop'
  | 'hiphop'
  | 'funk'
  | 'reggae'
  | 'folk'
  | 'retro'
  | 'default';

export function resolveGenreIconType(rawGenre: string): GenreIconType {
  const g = rawGenre.trim().toLowerCase();
  if (!g) return 'default';

  if (/(metal|heavy|thrash|death|doom|darksynth|метал|тяж)/.test(g)) return 'metal';
  if (/(rock|indie|punk|grunge|alternative|рок|инди|панк|альтерн)/.test(g)) return 'rock';
  if (/(jazz|swing|blues|soul|bop|fusion|джаз|блюз|соул|свинг)/.test(g)) return 'jazz';
  if (/(house|techno|trance|dance|disco|dubstep|dnb|drum and bass|club|edm|хаус|техно|транс|танцев|диско|дабстеп|драм|клуб)/.test(g)) {
    return 'club';
  }
  if (/(electronic|electro|synthwave|retrowave|idm|synth|электро|синтвейв|ретровейв)/.test(g)) {
    return 'electronic';
  }
  if (/(lofi|lo-fi|chillhop|study|beats|лоу-фай|учёб|бит)/.test(g)) return 'lofi';
  if (/(chill|ambient|lounge|downtempo|relax|sleep|drone|space|easy listening|чилаут|чиллаут|эмбиент|лаунж|релакс|сна|даунтемпо|дрон|спейс|лёгк)/.test(g)) {
    return 'chill';
  }
  if (/(classic|symphon|opera|piano|instrumental|acoustic|классик|симфон|опер|фортеп|акустик)/.test(g)) {
    return 'classical';
  }
  if (/(hip hop|hip-hop|hiphop|rap|rnb|r&b|хип-хоп|рэп)/.test(g)) return 'hiphop';
  if (/(funk|groove|фанк|грув)/.test(g)) return 'funk';
  if (/(reggae|reggaeton|latin|salsa|tropical|dub|регги|реггетон|латин|сальса)/.test(g)) {
    return 'reggae';
  }
  if (/(country|folk|world|celtic|eclectic|кантри|фолк|миров|эклектик)/.test(g)) return 'folk';
  if (/(oldies|retro|vintage|60s|70s|80s|90s|00s|ретро|70-е|80-е|90-е|2000-е)/.test(g)) {
    return 'retro';
  }
  if (/(pop|hits|top40|chart|поп|хит|топ)/.test(g)) return 'pop';

  return 'default';
}

export const GenreIcon: React.FC<GenreIconProps> = ({ genre, className = 'w-3.5 h-3.5' }) => {
  const type = resolveGenreIconType(genre);

  switch (type) {
    // Electric guitar silhouette
    case 'rock':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
          <path d="M19.5 3.5L21 5l-6.5 6.5" />
          <path d="M17.5 2.5l3 3" />
          <path d="M12.5 11.5c-1.8-1.2-4-.7-5 .6-.8 1-.6 2.1-1.5 2.8-1.1.8-2.8.8-3.6 2-.9 1.4-.2 3.5 1.3 4.4 1.5.9 3.6.7 4.7-.5.9-.9.8-2.4 1.7-3.2 1.2-1 2.7-.8 3.6-2 1-1.3.4-3.1-1.2-4.1z" />
          <circle cx="7.5" cy="17.5" r="1" fill="currentColor" stroke="none" />
        </svg>
      );

    // Lightning crest for heavy metal
    case 'metal':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
          <path d="M13 2L4 14h6l-1 8 11-12h-6l-1-8z" />
        </svg>
      );

    // Saxophone for jazz / blues / soul
    case 'jazz':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
          <path d="M7 4c2.5 0 3.5 1.5 4.2 4.5l1.5 7.2c.4 1.8 1.6 3.3 3.4 3.3 1.9 0 3.4-1.5 3.4-3.4 0-1.4-.6-2.4-1.8-3.1l-1.7-1" />
          <path d="M16 11.5h4.5" />
          <path d="M5 4h2.5" />
          <circle cx="11.2" cy="10" r="0.8" fill="currentColor" stroke="none" />
          <circle cx="11.8" cy="13" r="0.8" fill="currentColor" stroke="none" />
        </svg>
      );

    // DJ vinyl deck for house / techno / club / dance
    case 'club':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
          <rect x="3" y="4" width="18" height="16" rx="3" />
          <circle cx="10.5" cy="12" r="4.5" />
          <circle cx="10.5" cy="12" r="1.2" fill="currentColor" stroke="none" />
          <path d="M17.5 7.5v5.5l-2.5 2" />
          <circle cx="17.5" cy="16.5" r="0.8" fill="currentColor" stroke="none" />
        </svg>
      );

    // Synth pulse wave for electronic / synthwave
    case 'electronic':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
          <path d="M2 12h3l2.5-6 3.5 12 3.5-9 2.5 3h5" />
        </svg>
      );

    // Retro cassette tape for Lo-Fi / study / chillhop
    case 'lofi':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
          <rect x="2.5" y="5.5" width="19" height="13" rx="2.5" />
          <circle cx="8" cy="11.5" r="1.8" />
          <circle cx="16" cy="11.5" r="1.8" />
          <path d="M8 13.3h8" />
          <path d="M6.5 18.5l1.5-2.5h8l1.5 2.5" />
        </svg>
      );

    // Crescent moon & calm wave for chill / ambient / lounge
    case 'chill':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
          <path d="M16.5 12.8A6.5 6.5 0 0 1 9.2 5.5a6.5 6.5 0 1 0 7.3 7.3z" />
          <path d="M4 19c2.5-1.5 5 1.5 7.5 0s5-1.5 8.5 0" />
        </svg>
      );

    // Classical treble clef / acoustic harp
    case 'classical':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
          <path d="M12.5 21V4.5c0-1.4 2.2-1.8 2.8-.4.8 1.8-1 3.7-3 4.9-2.8 1.6-4.8 3.6-4.3 6.3.4 2.3 2.8 3.5 5 2.8 2.2-.7 3.2-3 2.2-4.8-.9-1.6-3.1-1.7-4.2-.4" />
        </svg>
      );

    // Studio microphone for hip-hop / rap / rnb
    case 'hiphop':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
          <rect x="9" y="3" width="6" height="10" rx="3" />
          <path d="M5.5 10.5a6.5 6.5 0 0 0 13 0" />
          <path d="M12 17v4" />
          <path d="M8.5 21h7" />
        </svg>
      );

    // Equalizer groove bars for funk
    case 'funk':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" className={className} aria-hidden="true">
          <path d="M4 14v4" />
          <path d="M8 8v10" />
          <path d="M12 5v13" />
          <path d="M16 10v8" />
          <path d="M20 6v12" />
        </svg>
      );

    // Sun & tropical wave for reggae / latin
    case 'reggae':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
          <circle cx="12" cy="10" r="4" />
          <path d="M12 2.5v1.5M4.5 10H3M21 10h-1.5M6.7 4.7l1 1M17.3 4.7l-1 1" />
          <path d="M3 18c2.2-1.6 4.4 1.6 6.6 0s4.4-1.6 6.6 0 3.2.8 4.8 0" />
        </svg>
      );

    // Acoustic guitar body for folk / country / world
    case 'folk':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
          <path d="M19 3l2 2-5.5 5.5" />
          <path d="M14.2 9.8c-1.8-1-3.8-.3-4.6 1.2-.5 1-.3 2-1.2 2.7-1.2.9-3 .9-4 2.3-1.2 1.7-.4 4.1 1.6 5.1 1.9 1 4.3.3 5.2-1.5.6-1.2.4-2.4 1.3-3.2 1.2-1 2.7-1 3.5-2.4.8-1.5.1-3.3-1.8-4.2z" />
          <circle cx="8.8" cy="16.2" r="1.3" />
        </svg>
      );

    // Vinyl disc for retro / 70s / 80s / 90s
    case 'retro':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
          <circle cx="12" cy="12" r="9" />
          <circle cx="12" cy="12" r="2.5" />
          <path d="M12 6.5a5.5 5.5 0 0 1 5.5 5.5" />
        </svg>
      );

    // Sparkling pop star & note for pop / hits
    case 'pop':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
          <path d="M9 18V6l9-2v12" />
          <circle cx="6.5" cy="18" r="2.5" />
          <circle cx="15.5" cy="16" r="2.5" />
          <path d="M4 4l1 2 2 1-2 1-1 2-1-2-2-1 2-1 1-2z" strokeWidth="1.4" />
        </svg>
      );

    // Default crisp double music note
    default:
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
          <path d="M9 18V5l12-2v13" />
          <circle cx="6" cy="18" r="3" />
          <circle cx="18" cy="16" r="3" />
        </svg>
      );
  }
};
