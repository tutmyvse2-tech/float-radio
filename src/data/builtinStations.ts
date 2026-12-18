import CURATED_STATIONS from './curatedStations.json';
/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Station } from '../types';

export const BUILTIN_STATIONS: Station[] = [
  {
    id: 'somafm-groovesalad',
    stationuuid: '960cf833-0601-11e8-ae97-52543be04c81',
    name: 'SomaFM Groove Salad',
    url: 'https://ice5.somafm.com/groovesalad-128-mp3',
    homepage: 'https://somafm.com/groovesalad/',
    genre: 'Эмбиент, Даунтемпо, Чиллаут',
    country: 'US',
    countryName: 'США',
    favicon: 'https://somafm.com/img/groovesalad120.png',
    bitrate: 128,
    codec: 'MP3',
    listeners: 4500,
    votes: 980
  },
  {
    id: 'somafm-dronezone',
    stationuuid: '960e3746-0601-11e8-ae97-52543be04c81',
    name: 'SomaFM Drone Zone',
    url: 'https://ice5.somafm.com/dronezone-128-mp3',
    homepage: 'https://somafm.com/dronezone/',
    genre: 'Эмбиент, Спейс-музыка',
    country: 'US',
    countryName: 'США',
    favicon: 'https://somafm.com/img/dronezone120.jpg',
    bitrate: 128,
    codec: 'MP3',
    listeners: 2800,
    votes: 620
  },
  {
    id: 'somafm-secretagent',
    stationuuid: '960c7c81-0601-11e8-ae97-52543be04c81',
    name: 'SomaFM Secret Agent',
    url: 'https://ice5.somafm.com/secretagent-128-mp3',
    homepage: 'https://somafm.com/secretagent/',
    genre: 'Лаунж, Шпионский джаз, 60s',
    country: 'US',
    countryName: 'США',
    favicon: 'https://somafm.com/img/secretagent120.jpg',
    bitrate: 128,
    codec: 'MP3',
    listeners: 1900,
    votes: 410
  },
  {
    id: 'somafm-defcon',
    stationuuid: '5b59ea80-6ce9-11e8-b15b-52543be04c81',
    name: 'SomaFM DEF CON Radio',
    url: 'https://ice5.somafm.com/defcon-128-mp3',
    homepage: 'https://somafm.com/defcon/',
    genre: 'Электроника, IDM, Хакер',
    country: 'US',
    countryName: 'США',
    favicon: 'https://somafm.com/img/defcon120.png',
    bitrate: 128,
    codec: 'MP3',
    listeners: 3100,
    votes: 890
  },
  {
    id: 'somafm-indiepop',
    stationuuid: '96394224-0601-11e8-ae97-52543be04c81',
    name: 'SomaFM Indie Pop Rocks!',
    url: 'https://ice5.somafm.com/indiepop-128-mp3',
    homepage: 'https://somafm.com/indiepop/',
    genre: 'Инди-рок, Альтернатива',
    country: 'US',
    countryName: 'США',
    favicon: 'https://somafm.com/img/indiepop120.png',
    bitrate: 128,
    codec: 'MP3',
    listeners: 2400,
    votes: 530
  },
  {
    id: 'radioparadise-main',
    name: 'Radio Paradise (Main Mix)',
    url: 'https://stream.radioparadise.com/mp3-320',
    homepage: 'https://radioparadise.com/',
    genre: 'Эклектика, Рок, Акустика',
    country: 'US',
    countryName: 'США',
    favicon: 'https://radioparadise.com/graphics/rp_logo_300.png',
    bitrate: 320,
    codec: 'MP3',
    listeners: 7200,
    votes: 1850
  },
  {
    id: 'radioparadise-mellow',
    name: 'Radio Paradise (Mellow Mix)',
    url: 'https://stream.radioparadise.com/mellow-320',
    homepage: 'https://radioparadise.com/',
    genre: 'Акустика, Чиллаут, Мелодик',
    country: 'US',
    countryName: 'США',
    favicon: 'https://radioparadise.com/graphics/rp_logo_300.png',
    bitrate: 320,
    codec: 'MP3',
    listeners: 4100,
    votes: 940
  },
  {
    id: 'radioparadise-rock',
    name: 'Radio Paradise (Rock Mix)',
    url: 'https://stream.radioparadise.com/rock-320',
    homepage: 'https://radioparadise.com/',
    genre: 'Классический рок, Инди-рок',
    country: 'US',
    countryName: 'США',
    favicon: 'https://radioparadise.com/graphics/rp_logo_300.png',
    bitrate: 320,
    codec: 'MP3',
    listeners: 5300,
    votes: 1240
  },
  {
    id: 'swiss-jazz',
    stationuuid: '62448837-cbcd-11e8-a54a-52543be04c81',
    name: 'Radio Swiss Jazz',
    url: 'https://stream.srg-ssr.ch/m/rsj/mp3_128',
    homepage: 'https://www.radioswissjazz.ch/',
    genre: 'Джаз, Свинг, Блюз, Соул',
    country: 'CH',
    countryName: 'Швейцария',
    favicon: 'https://www.radioswissjazz.ch/static/img/meta/rsj_social_share_1200x630.png',
    bitrate: 128,
    codec: 'MP3',
    listeners: 6800,
    votes: 1420
  },
  {
    id: 'swiss-classic',
    stationuuid: 'eea19a83-97f4-4601-a943-ea12a379840c',
    name: 'Radio Swiss Classic',
    url: 'https://stream.srg-ssr.ch/m/rsc_de/mp3_128',
    homepage: 'https://www.radioswissclassic.ch/',
    genre: 'Классика, Симфоническая, Опера',
    country: 'CH',
    countryName: 'Швейцария',
    favicon: 'https://www.radioswissclassic.ch/static/img/meta/rsc_social_share_1200x630.png',
    bitrate: 128,
    codec: 'MP3',
    listeners: 4900,
    votes: 890
  },
  {
    id: 'fip-paris',
    name: 'FIP (Radio France)',
    url: 'https://icecast.radiofrance.fr/fip-midfi.mp3',
    homepage: 'https://www.radiofrance.fr/fip',
    genre: 'Эклектика, Джаз, Мировая',
    country: 'FR',
    countryName: 'Франция',
    favicon: 'https://www.radiofrance.fr/sites/default/files/styles/square_600/public/2022-03/fip-carre.png',
    bitrate: 128,
    codec: 'MP3',
    listeners: 8100,
    votes: 2100
  },
  {
    id: 'fip-jazz',
    stationuuid: 'e1048fc7-d40e-4e3c-a72c-962fc31d7b7e',
    name: 'FIP Jazz',
    url: 'https://icecast.radiofrance.fr/fipjazz-midfi.mp3',
    homepage: 'https://www.radiofrance.fr/fip/radio-jazz',
    genre: 'Джаз, Фьюжн, Боп',
    country: 'FR',
    countryName: 'Франция',
    favicon: 'https://www.radiofrance.fr/sites/default/files/styles/square_600/public/2022-03/fip-carre.png',
    bitrate: 128,
    codec: 'MP3',
    listeners: 3900,
    votes: 910
  },
  {
    id: 'fip-rock',
    stationuuid: 'b1e41584-2913-4d7e-bc12-3f2446d44a4a',
    name: 'FIP Rock',
    url: 'https://icecast.radiofrance.fr/fiprock-midfi.mp3',
    homepage: 'https://www.radiofrance.fr/fip/radio-rock',
    genre: 'Рок, Гараж, Пост-панк',
    country: 'FR',
    countryName: 'Франция',
    favicon: 'https://www.radiofrance.fr/sites/default/files/styles/square_600/public/2022-03/fip-carre.png',
    bitrate: 128,
    codec: 'MP3',
    listeners: 4300,
    votes: 870
  },
  {
    id: 'nightride-fm',
    stationuuid: 'e50b0b40-c0a2-4953-bf77-689890f60ce1',
    name: 'Nightride FM Synthwave',
    url: 'https://stream.nightride.fm/nightride.mp3',
    homepage: 'https://nightride.fm/',
    genre: 'Синтвейв, Ретровейв, Darksynth',
    country: 'FI',
    countryName: 'Финляндия',
    favicon: 'https://nightride.fm/assets/img/logo.png',
    bitrate: 128,
    codec: 'MP3',
    listeners: 4600,
    votes: 1120
  },
  {
    id: 'radioparadise-global',
    name: 'Radio Paradise (Global Mix)',
    url: 'https://stream.radioparadise.com/global-320',
    homepage: 'https://radioparadise.com/',
    genre: 'Мировая, Эклектика, Чиллаут',
    country: 'US',
    countryName: 'США',
    favicon: 'https://radioparadise.com/graphics/rp_logo_300.png',
    bitrate: 320,
    codec: 'AAC',
    listeners: 3800,
    votes: 860
  },
  {
    id: 'swiss-pop',
    name: 'Radio Swiss Pop',
    url: 'https://stream.srg-ssr.ch/m/rsp/mp3_128',
    homepage: 'https://www.radioswisspop.ch/',
    genre: 'Поп, Хиты, Лёгкая музыка',
    country: 'CH',
    countryName: 'Швейцария',
    favicon: 'https://www.radioswisspop.ch/static/img/meta/rsp_social_share_1200x630.png',
    bitrate: 128,
    codec: 'MP3',
    listeners: 5600,
    votes: 1180
  },
  {
    id: 'fip-electro',
    stationuuid: 'd2a69af8-4acb-4ca2-b0df-beec312e0135',
    name: 'FIP Electro',
    url: 'https://icecast.radiofrance.fr/fipelectro-midfi.mp3',
    homepage: 'https://www.radiofrance.fr/fip/radio-electro',
    genre: 'Электроника, Хаус, Техно, IDM',
    country: 'FR',
    countryName: 'Франция',
    favicon: 'https://www.radiofrance.fr/sites/default/files/styles/square_600/public/2022-03/fip-carre.png',
    bitrate: 128,
    codec: 'MP3',
    listeners: 4700,
    votes: 1090
  },
  {
    id: 'fip-groove',
    stationuuid: '10bf9244-527b-4086-b2cc-87e5b20ae360',
    name: 'FIP Groove',
    url: 'https://icecast.radiofrance.fr/fipgroove-midfi.mp3',
    homepage: 'https://www.radiofrance.fr/fip/radio-groove',
    genre: 'Фанк, Соул, Хип-хоп, Грув',
    country: 'FR',
    countryName: 'Франция',
    favicon: 'https://www.radiofrance.fr/sites/default/files/styles/square_600/public/2022-03/fip-carre.png',
    bitrate: 128,
    codec: 'MP3',
    listeners: 4200,
    votes: 960
  },
  {
    id: 'fip-reggae',
    stationuuid: '25bddd56-c877-4dec-b21d-921cd871f612',
    name: 'FIP Reggae',
    url: 'https://icecast.radiofrance.fr/fipreggae-midfi.mp3',
    homepage: 'https://www.radiofrance.fr/fip/radio-reggae',
    genre: 'Регги, Даб, Мировая',
    country: 'FR',
    countryName: 'Франция',
    favicon: 'https://www.radiofrance.fr/sites/default/files/styles/square_600/public/2022-03/fip-carre.png',
    bitrate: 128,
    codec: 'MP3',
    listeners: 3600,
    votes: 820
  },
  {
    id: 'ambient-sleeping-pill',
    stationuuid: '5886456b-6ed3-40c8-a2c4-4167793d225b',
    name: 'Ambient Sleeping Pill',
    url: 'https://radio.stereoscenic.com/asp-h',
    homepage: 'https://ambientsleepingpill.com/',
    genre: 'Эмбиент, Для сна, Дрон, Lo-Fi',
    country: 'US',
    countryName: 'США',
    favicon: '',
    bitrate: 256,
    codec: 'MP3',
    listeners: 3400,
    votes: 750
  },
  {
    id: 'kexp-seattle',
    stationuuid: '399ca326-0f67-4015-a51b-d7ba2bd4ebbe',
    name: 'KEXP 90.3 FM Seattle',
    url: 'https://kexp-mp3-128.streamguys1.com/kexp128.mp3',
    homepage: 'https://www.kexp.org/',
    genre: 'Инди, Альтернатива, Рок, Live',
    country: 'US',
    countryName: 'США',
    favicon: '',
    bitrate: 128,
    codec: 'MP3',
    listeners: 8900,
    votes: 2450
  },
  ...CURATED_STATIONS
];

export const RU_NAME: Record<string, string> = {
  'Russia': 'Россия',
  'United States': 'США',
  'United States of America': 'США',
  'Germany': 'Германия',
  'France': 'Франция',
  'United Kingdom': 'Великобритания',
  'Italy': 'Италия',
  'Spain': 'Испания',
  'Netherlands': 'Нидерланды',
  'Poland': 'Польша',
  'Ukraine': 'Украина',
  'Turkey': 'Турция',
  'Brazil': 'Бразилия',
  'India': 'Индия',
  'Canada': 'Канада',
  'Australia': 'Австралия',
  'Czech Republic': 'Чехия',
  'Czechia': 'Чехия',
  'Sweden': 'Швеция',
  'Norway': 'Норвегия',
  'Finland': 'Финляндия',
  'Denmark': 'Дания',
  'Austria': 'Австрия',
  'Switzerland': 'Швейцария',
  'Belgium': 'Бельгия',
  'Ireland': 'Ирландия',
  'Portugal': 'Португалия',
  'Greece': 'Греция',
  'Romania': 'Румыния',
  'Hungary': 'Венгрия',
  'Bulgaria': 'Болгария',
  'Slovakia': 'Словакия',
  'Lithuania': 'Литва',
  'Latvia': 'Латвия',
  'Estonia': 'Эстония',
  'Serbia': 'Сербия',
  'Croatia': 'Хорватия',
  'Slovenia': 'Словения',
  'China': 'Китай',
  'Japan': 'Япония',
  'South Korea': 'Южная Корея',
  'Mexico': 'Мексика',
  'Argentina': 'Аргентина',
  'South Africa': 'ЮАР',
  'Egypt': 'Египет',
  'New Zealand': 'Новая Зеландия',
  'Chile': 'Чили',
  'Kazakhstan': 'Казахстан',
  'Belarus': 'Беларусь',
  'United Arab Emirates': 'ОАЭ',
  'Saudi Arabia': 'Саудовская Аравия',
  'Israel': 'Израиль',
  'Taiwan': 'Тайвань',
  'Hong Kong': 'Гонконг',
  'Indonesia': 'Индонезия',
  'Thailand': 'Таиланд',
  'Vietnam': 'Вьетнам',
  'Philippines': 'Филиппины',
  'Malaysia': 'Малайзия',
  'Singapore': 'Сингапур',
  'Armenia': 'Армения',
  'Georgia': 'Грузия',
  'Azerbaijan': 'Азербайджан',
  'Uzbekistan': 'Узбекистан',
  'Moldova': 'Молдова',
  'Iceland': 'Исландия',
  'Cyprus': 'Кипр',
  'Colombia': 'Колумбия'
};

export const CC_EN: Record<string, string> = {
  US: 'United States', GB: 'United Kingdom', CH: 'Switzerland', FR: 'France', FI: 'Finland',
  DE: 'Germany', RU: 'Russia', BY: 'Belarus', KZ: 'Kazakhstan', UA: 'Ukraine', PL: 'Poland',
  NL: 'Netherlands', IT: 'Italy', ES: 'Spain', SE: 'Sweden', NO: 'Norway', DK: 'Denmark',
  AT: 'Austria', BE: 'Belgium', CA: 'Canada', AU: 'Australia', JP: 'Japan', CN: 'China',
  BR: 'Brazil', IN: 'India', IL: 'Israel', TR: 'Turkey', CZ: 'Czechia', GR: 'Greece',
  PT: 'Portugal', IE: 'Ireland', MX: 'Mexico', AR: 'Argentina', ZA: 'South Africa',
  NZ: 'New Zealand', EE: 'Estonia', LV: 'Latvia', LT: 'Lithuania', MD: 'Moldova',
  AM: 'Armenia', GE: 'Georgia', AZ: 'Azerbaijan', UZ: 'Uzbekistan', KR: 'South Korea',
  TW: 'Taiwan', HK: 'Hong Kong', SG: 'Singapore', TH: 'Thailand', ID: 'Indonesia',
  MY: 'Malaysia', PH: 'Philippines', VN: 'Vietnam', RS: 'Serbia', HR: 'Croatia',
  SI: 'Slovenia', BG: 'Bulgaria', SK: 'Slovakia', HU: 'Hungary', RO: 'Romania',
  IS: 'Iceland', LU: 'Luxembourg', MT: 'Malta', CY: 'Cyprus', AE: 'United Arab Emirates'
};

export const POPULAR_GENRES = [
  'jazz', 'rock', 'electronic', 'ambient', 'lofi', 'classical', 'pop', 'synthwave', 'funk', 'lounge', 'metal', 'reggae', 'indie', 'blues'
];

export const TAG_RU: Record<string, string> = {
  'jazz': 'Джаз', 'rock': 'Рок', 'pop': 'Поп', 'electronic': 'Электроника', 'electro': 'Электро',
  'dance': 'Танцевальная', 'house': 'Хаус', 'techno': 'Техно', 'trance': 'Транс', 'dubstep': 'Дабстеп',
  'drum and bass': 'Драм-н-бейс', 'dnb': 'Драм-н-бейс', 'hip hop': 'Хип-хоп', 'hiphop': 'Хип-хоп',
  'rap': 'Рэп', 'rnb': 'R&B', 'soul': 'Соул', 'funk': 'Фанк', 'disco': 'Диско', 'reggae': 'Регги',
  'reggaeton': 'Реггетон', 'latin': 'Латина', 'country': 'Кантри', 'folk': 'Фолк', 'blues': 'Блюз',
  'metal': 'Метал', 'hard rock': 'Хард-рок', 'punk': 'Панк', 'indie': 'Инди', 'alternative': 'Альтернатива',
  'ambient': 'Эмбиент', 'chillout': 'Чилаут', 'lounge': 'Лаунж', 'easy listening': 'Лёгкая музыка',
  'oldies': 'Ретро', 'hits': 'Хиты', 'top40': 'Топ-40', 'classical': 'Классика', 'opera': 'Опера',
  'soundtrack': 'Саундтреки', 'synthwave': 'Синтвейв', 'lofi': 'Lo-Fi', 'lo-fi': 'Lo-Fi',
  'business': 'Бизнес', 'business news': 'Бизнес-новости', 'business talk': 'Деловой эфир',
  'economics': 'Экономика', 'economy': 'Экономика', 'economic': 'Экономический',
  'economic news': 'Экономические новости', 'economia': 'Экономика', 'ekonomi': 'Экономика',
  'finance': 'Финансы', 'financial news': 'Финансовые новости',
  'downtempo': 'Даунтемпо', 'acoustic': 'Акустика', 'relax': 'Релакс', 'sleep': 'Для сна',
  'study': 'Для учёбы', 'workout': 'Для тренировок', 'eclectic': 'Эклектика', 'variety': 'Разное',
  '80s': '80-е', '90s': '90-е', '00s': '2000-е', '70s': '70-е'
};

export function getCountryFlag(cc: string): string {
  if (!cc || cc.length !== 2 || !/^[A-Za-z]{2}$/.test(cc)) return '🌐';
  const up = cc.toUpperCase();
  return String.fromCodePoint(0x1F1E6 + up.charCodeAt(0) - 65, 0x1F1E6 + up.charCodeAt(1) - 65);
}

export function getTagRussianLabel(tag: string): string {
  const norm = tag.trim().toLowerCase();
  return TAG_RU[norm] || (tag.charAt(0).toUpperCase() + tag.slice(1));
}

export function getEnglishTagFromRussian(label: string): string {
  const norm = label.trim().toLowerCase();
  for (const [tag, ru] of Object.entries(TAG_RU)) {
    if (ru.toLowerCase() === norm || norm.includes(ru.toLowerCase())) {
      return tag;
    }
  }
  return norm;
}
