import { useI18n } from '../i18n';
/**
 * SiteFooter — SEO-подвал приложения Float Radio.
 *
 * Зачем нужен:
 *  - внутренние ссылки с главной на 24 страницы жанров и 50 стран
 *    (без них эти страницы «сиротские» — Google их не ценит);
 *  - ссылка на /about/, /m3u/ и sitemap.xml;
 *  - блок «Источники данных» с честным указанием Radio Browser.
 *
 * Важно: все ссылки — настоящие <a href>{translate(", а не")} <button onClick>,
 * иначе поисковые роботы их не увидят.
 */

import React from 'react';
import { Radio, Github, Mail } from 'lucide-react';

/** 24 жанра — слаги совпадают с папками public/genre/ */
const GENRES: Array<{ slug: string; label: string }> = [
  { slug: 'pop', label: 'Поп' },
  { slug: 'rock', label: 'Рок' },
  { slug: 'jazz', label: 'Джаз' },
  { slug: 'electronic', label: 'Электроника' },
  { slug: 'chillout', label: 'Chillout' },
  { slug: 'lofi', label: 'Lo-Fi' },
  { slug: 'house', label: 'Хаус' },
  { slug: 'techno', label: 'Техно' },
  { slug: 'trance', label: 'Транс' },
  { slug: 'dance', label: 'Танцевальная' },
  { slug: 'hip-hop', label: 'Хип-хоп' },
  { slug: 'indie', label: 'Инди' },
  { slug: 'metal', label: 'Метал' },
  { slug: 'classical', label: 'Классика' },
  { slug: 'blues', label: 'Блюз' },
  { slug: 'soul', label: 'Соул' },
  { slug: 'funk', label: 'Фанк' },
  { slug: 'reggae', label: 'Регги' },
  { slug: 'latin', label: 'Латина' },
  { slug: 'country', label: 'Кантри' },
  { slug: 'oldies', label: 'Ретро' },
  { slug: 'ambient', label: 'Эмбиент' },
  { slug: 'synthwave', label: 'Synthwave' },
  // ВАЖНО: у этого жанра в URL пробелы (папка называется "drum and bass").
  // Так исторически сложилось в генераторе; оставлено для совместимости.
  { slug: 'drum and bass', label: 'Drum & Bass' },
];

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

export const SiteFooter: React.FC = () => {
  const { t, isEn } = useI18n();
  // Английский подвал ведёт на английские страницы: для 6 стран и 8 жанров
  // они сгенерированы статически. Для остальных такого URL нет — тогда
  // ссылка ведёт в плеер с фильтром на нужном языке.
  const EN_COUNTRY_CODES = ['us', 'gb', 'au', 'ca', 'nz', 'ie'];
  const EN_GENRE_SLUGS = ['jazz', 'rock', 'electronic', 'lofi', 'classical', 'country', 'indie', 'oldies'];
  const genreHref = (slug: string) =>
    isEn ? (EN_GENRE_SLUGS.includes(slug) ? `/en/genre/${encodeURIComponent(slug)}/` : `/?lang=en`) : `/genre/${encodeURIComponent(slug)}/`;
  const countryHref = (code: string) =>
    isEn ? (EN_COUNTRY_CODES.includes(code) ? `/en/country/${code}/` : `/?lang=en`) : `/country/${code}/`;
  return (
  <footer className="mt-8 mb-4 px-3 sm:px-4">
    <div className="max-w-6xl mx-auto rounded-2xl border border-[var(--line)] bg-[var(--surface)]/60 backdrop-blur-sm p-5 sm:p-6">
      <div className="grid gap-6 sm:gap-8 grid-cols-2 md:grid-cols-4">
        {/* Бренд */}
        <div className="col-span-2 md:col-span-1">
          <div className="flex items-center gap-2 mb-2.5">
            <Radio className="w-4 h-4 text-[var(--primary)]" />
            <span className="text-sm font-extrabold text-[var(--text)]">
              Float Radio
            </span>
          </div>
          <p className="text-xs text-[var(--dim)] leading-relaxed mb-3">
            {t('Бесплатное интернет-радио с плавающим окном поверх других программ. Тысячи станций мира, без регистрации и рекламы в эфире.')}
          </p>
          <div className="flex flex-col gap-1.5">
            <a href={isEn ? '/en/about/' : '/about/'} className={linkCls}>{t("О проекте")}</a>
            <a href={isEn ? '/?lang=en' : '/'} className={linkCls}>{t("Свои M3U-плейлисты")}</a>
            <a href="/sitemap.xml" className={linkCls}>{t("Карта сайта")}</a>
          </div>
        </div>

        {/* Жанры — первая половина */}
        <div>
          <div className={headCls}>{t("Жанры")}</div>
          <div className="grid grid-cols-1 gap-1.5">
            {GENRES.slice(0, 12).map((g) => (
              <a key={g.slug} href={genreHref(g.slug)} className={linkCls}>
                {t(g.label)}
              </a>
            ))}
          </div>
        </div>

        {/* Жанры — вторая половина */}
        <div>
          <div className={`${headCls} sm:mt-0`}>&nbsp;</div>
          <div className="grid grid-cols-1 gap-1.5">
            {GENRES.slice(12).map((g) => (
              <a key={g.slug} href={genreHref(g.slug)} className={linkCls}>
                {t(g.label)}
              </a>
            ))}
          </div>
        </div>

        {/* Страны */}
        <div>
          <div className={headCls}>{t("Страны")}</div>
          <div className="grid grid-cols-2 gap-x-3 gap-y-1.5">
            {COUNTRIES.slice(0, 24).map((c) => (
              <a key={c.code} href={countryHref(c.code)} className={linkCls}>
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

