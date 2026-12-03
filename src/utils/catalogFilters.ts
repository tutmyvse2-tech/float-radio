import type { CountryItem } from '../types';

// Parse only supported catalog filters; never inject query values into markup.
export function readCatalogFilters(search: string): {
  q: string; country: CountryItem | null; genre: string;
} {
  const params = new URLSearchParams(search);
  const code = (params.get('country') || '').trim().toUpperCase();
  let country: CountryItem | null = null;
  if (/^[A-Z]{2}$/.test(code)) {
    const name = (lang: string) => {
      try { return new Intl.DisplayNames([lang], { type: 'region' }).of(code) || code; }
      catch { return code; }
    };
    country = {
      code, nameEn: name('en'), nameRu: name('ru'), stationCount: 0,
      flag: String.fromCodePoint(...[...code].map((c) => 127397 + c.charCodeAt(0)))
    };
  }
  const rawGenre = (params.get('genre') || '').trim().toLowerCase();
  return {
    q: (params.get('q') || '').trim().slice(0, 200),
    country,
    genre: /^[a-z0-9][a-z0-9 +&-]{0,79}$/.test(rawGenre) ? rawGenre : ''
  };
}
