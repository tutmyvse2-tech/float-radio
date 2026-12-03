/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { TAG_RU, RU_NAME, CC_EN, getTagRussianLabel } from '../data/builtinStations';

/** Есть ли в строке кириллица */
const CYRILLIC_RE = /[А-Яа-яЁё]/;

export function hasCyrillic(value: string): boolean {
  return CYRILLIC_RE.test(value);
}

/** Русская подпись жанра -> английская подпись */
const TAG_EN_BY_RU: Record<string, string> = {
  'джаз': 'Jazz',
  'рок': 'Rock',
  'поп': 'Pop',
  'электроника': 'Electronic',
  'электро': 'Electro',
  'танцевальная': 'Dance',
  'хаус': 'House',
  'техно': 'Techno',
  'транс': 'Trance',
  'дабстеп': 'Dubstep',
  'драм-н-бейс': 'Drum & Bass',
  'хип-хоп': 'Hip-Hop',
  'рэп': 'Rap',
  'r&b': 'R&B',
  'соул': 'Soul',
  'фанк': 'Funk',
  'диско': 'Disco',
  'регги': 'Reggae',
  'реггетон': 'Reggaeton',
  'латина': 'Latin',
  'кантри': 'Country',
  'фолк': 'Folk',
  'блюз': 'Blues',
  'метал': 'Metal',
  'хард-рок': 'Hard Rock',
  'панк': 'Punk',
  'инди': 'Indie',
  'альтернатива': 'Alternative',
  'эмбиент': 'Ambient',
  'чилаут': 'Chillout',
  'лаунж': 'Lounge',
  'лёгкая музыка': 'Easy Listening',
  'ретро': 'Oldies',
  'хиты': 'Hits',
  'топ-40': 'Top 40',
  'классика': 'Classical',
  'опера': 'Opera',
  'саундтреки': 'Soundtracks',
  'синтвейв': 'Synthwave',
  'lo-fi': 'Lo-Fi',
  'даунтемпо': 'Downtempo',
  'акустика': 'Acoustic',
  'релакс': 'Relax',
  'для сна': 'Sleep',
  'для учёбы': 'Study',
  'для тренировок': 'Workout',
  'эклектика': 'Eclectic',
  'разное': 'Variety',
  '80-е': '80s',
  '90-е': '90s',
  '2000-е': '2000s',
  '70-е': '70s'
};

/** Только первая буква заглавная — остальное не трогаем (чтобы не ломать "Afro house") */
function sentenceCase(value: string): string {
  return value ? value.charAt(0).toUpperCase() + value.slice(1) : value;
}

/** Английская подпись одного тега/жанра */
export function getTagEnglishLabel(tag: string): string {
  const norm = tag.trim().toLowerCase();
  if (!norm) return '';
  if (!hasCyrillic(norm)) return sentenceCase(norm);
  const direct = TAG_EN_BY_RU[norm];
  if (direct) return direct;
  // Обратный поиск по словарю: "Румыния"-подобные подписи не нужны, но частичные совпадения ловим
  for (const [tagEn, ru] of Object.entries(TAG_RU)) {
    if (ru.toLowerCase() === norm) {
      return TAG_EN_BY_RU[ru.toLowerCase()] || sentenceCase(tagEn);
    }
  }
  return sentenceCase(norm.replace(/ё/g, 'e'));
}

/**
 * Жанры станции ("Afro house, Chill, Танцевальная") в нужном языке.
 * В русском режиме строка возвращается как есть — там уже русские подписи.
 */
export function localizeGenreList(value: string | undefined | null, isEn: boolean): string {
  const raw = (value || '').trim();
  if (!raw) return '';
  if (!isEn) return raw;
  return raw
    .split(',')
    .map(part => part.trim())
    .filter(Boolean)
    .map(part => getTagEnglishLabel(part))
    .join(', ');
}

/** Название страны для станции */
export function localizeCountryName(
  station: { country?: string; countryName?: string } | null | undefined,
  isEn: boolean
): string {
  if (!station) return '';
  const ru = (station.countryName || '').trim();
  const code = (station.country || '').trim().toUpperCase();
  if (!isEn) return ru || code;
  if (ru && !hasCyrillic(ru)) return ru;
  if (code && CC_EN[code]) return CC_EN[code];
  if (ru) {
    const fromRu = Object.entries(RU_NAME).find(([, value]) => value === ru)?.[0];
    if (fromRu) return fromRu;
  }
  return ru || code;
}

/** Подпись страны в фильтрах: RU — nameRu, EN — nameEn */
export function localizeCountryItem(
  item: { nameEn: string; nameRu: string } | null | undefined,
  isEn: boolean
): string {
  if (!item) return '';
  return isEn ? item.nameEn || item.nameRu : item.nameRu || item.nameEn;
}

/** Подпись жанра в фильтрах: RU — getTagRussianLabel, EN — английский тег */
export function localizeGenreLabel(tag: string, isEn: boolean): string {
  if (!tag) return '';
  return isEn ? getTagEnglishLabel(tag) : getTagRussianLabel(tag);
}
