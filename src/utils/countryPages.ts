/** Generated EN country coverage; checked against seo/texts.en.json at build time. */
import englishCountryPages from '../data/englishCountryPages.json';
export const EN_COUNTRY_CODES: string[] = englishCountryPages;
export type CountrySelection = { code: string; name: string; href: string };
export function countryPageHref(code: string, isEn: boolean) {
  return `${isEn && EN_COUNTRY_CODES.includes(code) ? '/en' : ''}/country/${encodeURIComponent(code)}/`;
}
