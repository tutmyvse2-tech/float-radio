import { openAnalyticsSettings, type SiteInfoSelection } from '../utils/siteInfo';
import React, { useEffect, useId, useRef } from 'react';
import { CheckCircle2, ChevronDown, Radio } from 'lucide-react';
import type { GenreSelection } from './GenreDetails';
import { countryPageHref, type CountrySelection } from '../utils/countryPages';
import STYLE_LINKS from '../data/styleLinks.json';
import INTRODUCTION from '../data/siteIntroduction.json';
import { useI18n } from '../i18n';

// Owner-approved AS-001 copy is part of the existing footer, never an extra hero.
const GENRES = STYLE_LINKS;
const QUICK_LINKS = 6;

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
  // Keep the existing static-page coverage and route fallback unchanged.
  [
    'ae', 'ar', 'at', 'au', 'ba', 'be', 'bg', 'br', 'ca', 'ch', 'cl', 'cn',
    'co', 'cz', 'de', 'dk', 'es', 'fr', 'gb', 'gh', 'gr', 'hr', 'hu', 'id',
    'ie', 'il', 'in', 'it', 'kw', 'lv', 'mx', 'nl', 'no', 'np', 'nz', 'pe',
    'ph', 'pl', 'pt', 'ro', 'rs', 'ru', 'se', 'tr', 'tw', 'ua', 'ug', 'us',
    've', 'za',
  ].includes(c.code)
);

type FooterProps = {
  onOpenInfo?: (selected: SiteInfoSelection) => void;
  onUploadM3U?: () => void;
  onSuggestStation?: () => void;
  onSuggestGenre?: () => void;
  onOpenGenre?: (genre: GenreSelection) => void;
  onOpenCountry?: (country: CountrySelection) => void;
};
const normalClick = (e: React.MouseEvent) => e.button === 0 && !e.ctrlKey && !e.metaKey && !e.shiftKey && !e.altKey;

export const SiteFooter: React.FC<FooterProps> = ({ onUploadM3U, onSuggestStation, onSuggestGenre, onOpenGenre, onOpenCountry, onOpenInfo }) => {
  const { t, isEn } = useI18n();
  const footer = useRef<HTMLElement>(null);
  const genreDetails = useRef<HTMLDetailsElement>(null);
  const countryDetails = useRef<HTMLDetailsElement>(null);
  const id = useId();
  const copy = INTRODUCTION[isEn ? 'en' : 'ru'];
  const countries = COUNTRIES.slice(0, 24);
  const text = (ru: string, en: string) => isEn ? en : ru;
  const infoClick = (e: React.MouseEvent, selected: SiteInfoSelection, settings = false) => {
    // Do not let the legacy document-level settings handler hijack modified clicks.
    if (settings) e.stopPropagation();
    if (!normalClick(e)) return;
    if (settings) {
      e.preventDefault();
      if (!openAnalyticsSettings()) onOpenInfo?.({kind:'privacy',section:'choices'});
    } else if (onOpenInfo) { e.preventDefault(); onOpenInfo(selected); }
  };
  const genreHref = (slug: string) => `${isEn ? '/en' : ''}/genre/${encodeURIComponent(slug)}/`;
  const countryHref = (code: string) => countryPageHref(code, isEn);

  useEffect(() => {
    const element = footer.current;
    if (!element) return;
    let previousWide: boolean | undefined;
    const update = () => {
      // Use the actual footer width, including the desktop player/sidebar layout.
      const wide = element.getBoundingClientRect().width >= 800;
      if (wide === previousWide) return;
      previousWide = wide;
      if (genreDetails.current) genreDetails.current.open = wide;
      if (countryDetails.current) countryDetails.current.open = wide;
    };
    update();
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(update);
    observer?.observe(element);
    window.addEventListener('resize', update);
    return () => { observer?.disconnect(); window.removeEventListener('resize', update); };
  }, []);

  const genreLink = (g: typeof GENRES[number]) => <a key={g.slug} data-footer-genre={g.slug} href={genreHref(g.slug)} onClick={e => {
    if (onOpenGenre && normalClick(e)) {
      e.preventDefault(); onOpenGenre({ slug: g.slug, name: isEn ? g.labelEn : g.label, href: genreHref(g.slug) });
    }
  }}>{isEn ? g.labelEn : g.label}</a>;
  const countryLink = (c: typeof COUNTRIES[number]) => <a key={c.code} data-footer-country={c.code} href={countryHref(c.code)} onClick={e => {
    if (onOpenCountry && normalClick(e)) {
      e.preventDefault(); onOpenCountry({ code: c.code, name: t(c.label), href: countryHref(c.code) });
    }
  }}>{t(c.label)}</a>;

  return <footer ref={footer} data-site-footer className="fr-site-footer" aria-label={text('Информация о сайте и навигация', 'Site information and navigation')}>
    <div className="fr-footer-card">
      <section className="fr-footer-about" aria-labelledby={`${id}-about`}>
        <div>
          <div className="fr-footer-brand">
            <img src="/logo-44.png" srcSet="/logo-44@2x.png 2x, /logo-44@3x.png 3x" width={34} height={34} alt="" aria-hidden="true" />
            <h2 id={`${id}-about`} data-footer-intro-heading>{copy.heading}</h2>
          </div>
          <p className="fr-footer-intro" data-footer-intro>{copy.intro}</p>
        </div>
        <ul className="fr-footer-features" data-footer-features>{copy.bullets.map(bullet => <li key={bullet}><CheckCircle2 aria-hidden="true" /><span>{bullet}</span></li>)}</ul>
      </section>

      <div className="fr-footer-navigation">
        <nav className="fr-footer-navgroup" aria-labelledby={`${id}-genres`}>
          <div className="fr-footer-navhead"><h3 id={`${id}-genres`}>{text('Радио по жанрам', 'Radio by genre')}</h3><span className="fr-footer-count" aria-hidden="true">{GENRES.length}</span></div>
          <div className="fr-footer-links">{GENRES.slice(0, QUICK_LINKS).map(genreLink)}</div>
          <details ref={genreDetails} className="fr-footer-details" data-footer-expand="genres">
            <summary><span>{text('Ещё жанры', 'More genres')}</span><ChevronDown aria-hidden="true" /></summary>
            <div className="fr-footer-links">{GENRES.slice(QUICK_LINKS).map(genreLink)}</div>
          </details>
        </nav>
        <nav className="fr-footer-navgroup" aria-labelledby={`${id}-countries`}>
          <div className="fr-footer-navhead"><h3 id={`${id}-countries`}>{text('Радио по странам', 'Radio by country')}</h3><span className="fr-footer-count" aria-hidden="true">{countries.length}</span></div>
          <div className="fr-footer-links">{countries.slice(0, QUICK_LINKS).map(countryLink)}</div>
          <details ref={countryDetails} className="fr-footer-details" data-footer-expand="countries">
            <summary><span>{text('Ещё страны', 'More countries')}</span><ChevronDown aria-hidden="true" /></summary>
            <div className="fr-footer-links">{countries.slice(QUICK_LINKS).map(countryLink)}</div>
          </details>
        </nav>
      </div>

      <nav className="fr-footer-actions" aria-label={text('Информация и участие', 'Information and contributions')}>
        <a href={isEn ? '/en/about/' : '/about/'} data-footer-info="about" onClick={e => infoClick(e,{kind:'about'})}>{t('О проекте')}</a>
        <button type="button" data-footer-action="upload" onClick={onUploadM3U}>{text('Загрузить M3U', 'Upload M3U')}</button>
        <button type="button" data-footer-action="station" onClick={onSuggestStation}>{text('Предложить станцию', 'Suggest a station')}</button>
        <button type="button" data-footer-action="genre" onClick={onSuggestGenre}>{text('Предложить жанр', 'Suggest a genre')}</button>
        <a href="/sitemap.xml" data-footer-info="sitemap" onClick={e => infoClick(e,{kind:'sitemap'})}>{t('Карта сайта')}</a>
      </nav>
      <div className="fr-footer-source"><Radio aria-hidden="true" /><p>{t('Каталог станций — открытые данные')}{' '}<a href="https://www.radio-browser.info" target="_blank" rel="noopener nofollow">Radio Browser</a>.{' '}{t('Сайт не хранит и не транслирует аудио: права принадлежат радиостанциям.')}</p></div>
      <div className="fr-footer-bottom">
        <span>© {new Date().getFullYear()} Float Radio</span>
        <nav className="fr-footer-legal" aria-label={text('Правовая информация', 'Legal information')}>
          <a href={isEn ? '/en/about/#contacts' : '/about/#contacts'} data-footer-info="contacts" onClick={e => infoClick(e,{kind:'about',section:'contacts'})}>{t('Контакты')}</a>
          <a href={isEn ? '/en/about/#dmca' : '/about/#dmca'} data-footer-info="dmca" onClick={e => infoClick(e,{kind:'about',section:'dmca'})}>DMCA</a>
          <a href={isEn ? '/en/privacy/' : '/privacy/'} data-footer-info="privacy" onClick={e => infoClick(e,{kind:'privacy'})}>{text('Приватность (черновик)', 'Privacy (draft)')}</a>
          <a href={isEn ? '/en/privacy/#choices' : '/privacy/#choices'} data-fr-consent-open data-footer-info="settings" onClick={e => infoClick(e,{kind:'privacy',section:'choices'},true)}>{text('Настройки аналитики', 'Analytics settings')}</a>
        </nav>
      </div>
    </div>
  </footer>;
};
