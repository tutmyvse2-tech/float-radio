import type { GenreSelection } from './GenreDetails';
import { countryPageHref, type CountrySelection } from '../utils/countryPages';
import STYLE_LINKS from '../data/styleLinks.json';
import { useI18n } from '../i18n';
/**
 * SiteFooter — SEO-подвал приложения Float Radio.
 *
 * Зачем нужен:
 *  - внутренние ссылки с главной на все настроенные страницы стилей и страны
 *    (без них эти страницы «сиротские» — Google их не ценит);
 *  - ссылка на /about/, /m3u/ и sitemap.xml;
 *  - блок «Источники данных» с честным указанием Radio Browser.
 *
 * Важно: все ссылки — настоящие <a href>{translate(", а не")} <button onClick>,
 * иначе поисковые роботы их не увидят.
 */

import React from 'react';

/** All style pages have RU and EN counterparts. */
const GENRES = STYLE_LINKS;
const GENRE_SPLIT = Math.ceil(GENRES.length / 2);

/** 50 стран из sitemap — только те, для которых реально есть страница */
const COUNTRIES: Array<{ code: string; label: string }> = [
  { code: 'ru', label: 'Россия' },
  { code: 'us', label: 'США' },
  { code: 'de', label: 'Германия' },
  { code: 'fr', label: 'Франция' },
  { code: 'gb', label: 'Великобритания' },
  { code: 'ua', label: 'Украина' },
  { code: 'pl', label: 'Польша' },
  { code: 'it', label: 'Италия' },
  { code: 'es', label: 'Испания' },
  { code: 'nl', label: 'Нидерланды' },
  { code: 'se', label: 'Швеция' },
  { code: 'no', label: 'Норвегия' },
  { code: 'dk', label: 'Дания' },
  { code: 'cz', label: 'Чехия' },
  { code: 'at', label: 'Австрия' },
  { code: 'ch', label: 'Швейцария' },
  { code: 'be', label: 'Бельгия' },
  { code: 'pt', label: 'Португалия' },
  { code: 'gr', label: 'Греция' },
  { code: 'tr', label: 'Турция' },
  { code: 'ca', label: 'Канада' },
  { code: 'br', label: 'Бразилия' },
  { code: 'mx', label: 'Мексика' },
  { code: 'ar', label: 'Аргентина' },
  { code: 'in', label: 'Индия' },
  { code: 'cn', label: 'Китай' },
  { code: 'au', label: 'Австралия' },
].filter((c) =>
  // Оставляем только страны, для которых есть статическая страница
  [
    'ae', 'ar', 'at', 'au', 'ba', 'be', 'bg', 'br', 'ca', 'ch', 'cl', 'cn',
    'co', 'cz', 'de', 'dk', 'es', 'fr', 'gb', 'gh', 'gr', 'hr', 'hu', 'id',
    'ie', 'il', 'in', 'it', 'kw', 'lv', 'mx', 'nl', 'no', 'np', 'nz', 'pe',
    'ph', 'pl', 'pt', 'ro', 'rs', 'ru', 'se', 'tr', 'tw', 'ua', 'ug', 'us',
    've', 'za',
  ].includes(c.code)
);

const linkCls =
  'text-xs text-[var(--dim)] hover:text-[var(--primary)] transition-colors leading-relaxed';
const headCls =
  'text-[11px] font-bold uppercase tracking-wider text-[var(--dim)]/70 mb-2.5';

export const SiteFooter: React.FC<{ onUploadM3U?: () => void; onSuggestStation?: () => void; onSuggestGenre?: () => void; onOpenGenre?: (genre: GenreSelection) => void; onOpenCountry?: (country: CountrySelection) => void }> = ({ onUploadM3U, onSuggestStation, onSuggestGenre, onOpenGenre, onOpenCountry }) => {
  const { t, isEn } = useI18n();
  // All configured styles have bilingual pages; countries retain the existing coverage.
  const genreHref = (slug: string) =>
    `${isEn ? "/en" : ""}/genre/${encodeURIComponent(slug)}/`;
  const countryHref = (code: string) => countryPageHref(code, isEn);
  return (
  <footer className="mt-8 mb-4 px-3 sm:px-4">
    <div className="max-w-6xl mx-auto rounded-2xl border border-[var(--line)] bg-[var(--surface)]/60 backdrop-blur-sm p-5 sm:p-6">
      <div className="grid gap-6 sm:gap-8 grid-cols-2 md:grid-cols-4">
        {/* Бренд */}
        <div className="col-span-2 md:col-span-1">
          <div className="flex items-center gap-2 mb-2.5">
            <img src="/logo-44.png" srcSet="/logo-44@2x.png 2x, /logo-44@3x.png 3x" width={24} height={24} alt="" aria-hidden="true" className="w-6 h-6 shrink-0 object-contain" />
            <span className="text-sm font-extrabold text-[var(--text)]">
              Float Radio
            </span>
          </div>
          <p className="text-xs text-[var(--dim)] leading-relaxed mb-3">
            {t('Бесплатное интернет-радио с плавающим окном поверх других программ. Тысячи станций мира, без регистрации и рекламы в эфире.')}
          </p>
          <div className="flex flex-col gap-1.5">
            <a href={isEn ? '/en/about/' : '/about/'} className={linkCls}>{t("О проекте")}</a>
            <button type="button" onClick={onUploadM3U} className={`${linkCls} text-left`}>{isEn ? 'Upload M3U playlist' : 'Загрузить плейлист M3U'}</button>
            <button type="button" onClick={onSuggestStation} className={`${linkCls} text-left`}>{isEn ? 'Suggest a station' : 'Предложить станцию'}</button>
            <button type="button" onClick={onSuggestGenre} className={`${linkCls} text-left`}>{isEn ? 'Suggest a genre' : 'Предложить жанр'}</button>
            <a href="/sitemap.xml" className={linkCls}>{t("Карта сайта")}</a>
          </div>
        </div>

        {/* Жанры — первая половина */}
        <div>
          <div className={headCls}>{t("Жанры")}</div>
          <div className="grid grid-cols-1 gap-1.5">
            {GENRES.slice(0, GENRE_SPLIT).map((g) => (
              <a key={g.slug} href={genreHref(g.slug)} className={linkCls} onClick={e => {
                if (onOpenGenre && e.button === 0 && !e.ctrlKey && !e.metaKey && !e.shiftKey && !e.altKey) {
                  e.preventDefault(); onOpenGenre({ slug: g.slug, name: isEn ? g.labelEn : g.label, href: genreHref(g.slug) });
                }
              }}>
                {isEn ? g.labelEn : g.label}
              </a>
            ))}
          </div>
        </div>

        {/* Жанры — вторая половина */}
        <div>
          <div className={`${headCls} sm:mt-0`}>&nbsp;</div>
          <div className="grid grid-cols-1 gap-1.5">
            {GENRES.slice(GENRE_SPLIT).map((g) => (
              <a key={g.slug} href={genreHref(g.slug)} className={linkCls} onClick={e => {
                if (onOpenGenre && e.button === 0 && !e.ctrlKey && !e.metaKey && !e.shiftKey && !e.altKey) {
                  e.preventDefault(); onOpenGenre({ slug: g.slug, name: isEn ? g.labelEn : g.label, href: genreHref(g.slug) });
                }
              }}>
                {isEn ? g.labelEn : g.label}
              </a>
            ))}
          </div>
        </div>

        {/* Страны */}
        <div>
          <div className={headCls}>{t("Страны")}</div>
          <div className="grid grid-cols-2 gap-x-3 gap-y-1.5">
            {COUNTRIES.slice(0, 24).map((c) => (
              <a key={c.code} data-footer-country={c.code} href={countryHref(c.code)} className={linkCls} onClick={e => {
                if (onOpenCountry && e.button === 0 && !e.ctrlKey && !e.metaKey && !e.shiftKey && !e.altKey) {
                  e.preventDefault(); onOpenCountry({ code: c.code, name: t(c.label), href: countryHref(c.code) });
                }
              }}>
                {t(c.label)}
              </a>
            ))}
          </div>
        </div>
      </div>

      {/* Нижняя строка */}
      <div className="mt-6 pt-4 border-t border-[var(--line)] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <p className="text-[11px] text-[var(--dim)] leading-relaxed">
          © {new Date().getFullYear()} Float Radio.{' '}
          {t('Каталог станций — открытые данные')}{' '}
          <a
            href="https://www.radio-browser.info"
            target="_blank"
            rel="noopener nofollow"
            className="underline hover:text-[var(--primary)]"
          >
            Radio Browser
          </a>
          . {t('Сайт не хранит и не транслирует аудио: права принадлежат радиостанциям.')}
        </p>
        <div className="flex flex-wrap items-center gap-3">
          <a
            href={isEn ? '/en/about/#contacts' : '/about/#contacts'}
            className="text-[11px] text-[var(--dim)] hover:text-[var(--primary)] transition-colors"
          >
            {t("Контакты")}
          </a>
          <a
            href={isEn ? '/en/about/#dmca' : '/about/#dmca'}
            className="text-[11px] text-[var(--dim)] hover:text-[var(--primary)] transition-colors"
          >
            DMCA
          </a>
          <a href={isEn ? '/en/privacy/' : '/privacy/'} className="text-[11px] text-[var(--dim)] hover:text-[var(--primary)]">
            {isEn ? 'Privacy (draft)' : 'Приватность (черновик)'}
          </a>
          <a href={isEn ? '/en/privacy/#choices' : '/privacy/#choices'} data-fr-consent-open className="text-[11px] text-[var(--dim)] hover:text-[var(--primary)]">
            {isEn ? 'Analytics settings' : 'Настройки аналитики'}
          </a>
        </div>
      </div>
    </div>
  </footer>
  );
};

