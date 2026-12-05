/** Existing generated EN coverage. All other footer countries have RU pages. */
export const EN_COUNTRY_CODES = ['us', 'gb', 'au', 'ca', 'nz', 'ie'];
export type CountrySelection = { code: string; name: string; href: string };
export function countryPageHref(code: string, isEn: boolean) {
  return `${isEn && EN_COUNTRY_CODES.includes(code) ? '/en' : ''}/country/${encodeURIComponent(code)}/`;
}
