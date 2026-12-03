/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { TAG_RU, RU_NAME, CC_EN, getTagRussianLabel } from '../data/builtinStations';
import { TRANSLATIONS } from '../i18n/core';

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
  '70-е': '70s',
  'бон': 'Bop',
  'симфоническая': 'Symphonic',
  'мировая': 'World',
  'фьюжн': 'Fusion',
  'свинг': 'Swing',
  'гараж': 'Garage',
  'пост-панк': 'Post-punk',
  'грув': 'Groove',
  'даб': 'Dub',
  'ретровейв': 'Retrowave',
  'дрон': 'Drone',
  'мелодик': 'Melodic',
  'хакер': 'Hacker',
  'спейс': 'Space',
  'спейс-музыка': 'Space music',
  'шпионский джаз': 'Spy jazz',
  'инди-рок': 'Indie rock',
  'классический рок': 'Classic rock',
  'чилл-хоп': 'Chillhop',
  'битс': 'Beats',
  'ностальгия': 'Nostalgia',
  'евродэнс': 'Eurodance',
  'евродиско': 'Eurodisco',
  'шлягер': 'Schlager',
  'рождественская': 'Christmas',
  'рождество': 'Christmas',
  'детская': 'Kids',
  'юмор': 'Comedy',
  'спорт': 'Sports',
  'новости': 'News',
  'разговорное': 'Talk'
};

/** Только первая буква заглавная — остальное не трогаем (чтобы не ломать "Afro house") */
function sentenceCase(value: string): string {
  return value ? value.charAt(0).toUpperCase() + value.slice(1) : value;
}

/**
 * Общий словарь проекта RU → EN (src/i18n/core.ts).
 * Нужен, потому что подписи жанров берутся не только из TAG_RU: там «Мировая»,
 * «Фьюжн», «Симфоническая», «Бон», «Свинг» и подобные приходят из других мест,
 * а в словаре интерфейса они уже переведены.
 */
function dictEn(ru: string): string | undefined {
  const hit = TRANSLATIONS[ru];
  if (hit && !hasCyrillic(hit)) return hit;
  const hitLower = TRANSLATIONS[ru.toLocaleLowerCase('ru')];
  if (hitLower && !hasCyrillic(hitLower)) return hitLower;
  return undefined;
}

/** Английская подпись одного тега/жанра */
export function getTagEnglishLabel(tag: string): string {
  const norm = tag.trim().toLowerCase();
  if (!norm) return '';
  if (!hasCyrillic(norm)) return sentenceCase(norm);
  const direct = TAG_EN_BY_RU[norm];
  if (direct) return direct;
  // 1) словарь жанров проекта: русская подпись → английский тег
  for (const [tagEn, ru] of Object.entries(TAG_RU)) {
    if (ru.toLowerCase() === norm) {
      return TAG_EN_BY_RU[ru.toLowerCase()] || sentenceCase(tagEn);
    }
  }
  // 2) общий словарь интерфейса (Мировая → World, Фьюжн → Fusion …)
  const fromDict = dictEn(tag.trim());
  if (fromDict) return fromDict;
  // 3) составные подписи: «Классический рок» → переводим по словам, если сможем
  const words = tag.trim().split(/\s+/);
  if (words.length > 1) {
    const translated = words.map((w) => TAG_EN_BY_RU[w.toLowerCase()] || dictEn(w));
    if (translated.every(Boolean)) return translated.join(' ');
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
  // В английском не оставляем ни одной кириллической подписи: если подпись
  // перевести не удалось, лучше её не показывать (сработает подстановка).
  return raw
    .split(',')
    .map(part => part.trim())
    .filter(Boolean)
    .map(part => getTagEnglishLabel(part).replace(/\.{2,}$/, '').trim())
    .filter(part => part && !hasCyrillic(part))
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

/**
 * Жанр станции для интерфейса.
 * В английском берём сырые теги (genreTags, латиницей) — их не нужно
 * расколдовывать обратно из русских подписей. Если сырых нет, переводим
 * сохранённую строку.
 */
export function stationGenre(
  station: { genre?: string; genreTags?: string } | null | undefined,
  isEn: boolean
): string {
  if (!station) return '';
  if (!isEn) return (station.genre || '').trim();
  const raw = (station.genreTags || station.genre || '').trim();
  return localizeGenreList(raw, true);
}
