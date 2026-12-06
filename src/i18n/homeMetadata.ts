import metadata from '../../seo/home-metadata.json';
import type { Lang } from './core';

// A language switch keeps the same React tree/audio; update only the head.
export function updateHomeMetadata(lang: Lang) {
  if (typeof document === 'undefined' || typeof window === 'undefined') return;
  if (window.location.pathname !== '/' && !/^\/en\/?$/.test(window.location.pathname)) return;
  const value = metadata[lang], canonical = 'https://float-radio.com' + (lang === 'en' ? '/en/' : '/');
  document.title = value.title;
  for (const [selector, content] of [
    ['meta[name="description"]', value.description],
    ['meta[property="og:title"]', value.title],
    ['meta[property="og:description"]', value.description],
    ['meta[name="twitter:title"]', value.title],
    ['meta[name="twitter:description"]', value.description],
    ['meta[property="og:url"]', canonical],
    ['meta[property="og:locale"]', lang === 'en' ? 'en_US' : 'ru_RU'],
    ['meta[property="og:locale:alternate"]', lang === 'en' ? 'ru_RU' : 'en_US'],
  ]) document.querySelector(selector)?.setAttribute('content', content);
  document.querySelector('link[rel="canonical"]')?.setAttribute('href', canonical);
  document.head.querySelectorAll('script[type="application/ld+json"]').forEach(script => {
    try {
      const data = JSON.parse(script.textContent || '{}');
      if (data['@type'] !== 'WebApplication') return;
      data.name = value.title; data.description = value.description;
      data.inLanguage = lang; data.url = canonical;
      script.textContent = JSON.stringify(data).replace(/</g, '\\u003c');
    } catch { /* Never break player interaction because of unrelated metadata. */ }
  });
}
