import { useI18n } from '../i18n';
import { translate } from '../i18n/core';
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
  { slug: 'pop', label: translate('Поп') },
  { slug: 'rock', label: translate('Рок') },
  { slug: 'jazz', label: translate('Джаз') },
  { slug: 'electronic', label: translate('Электроника') },
  { slug: 'chillout', label: 'Chillout' },
  { slug: 'lofi', label: 'Lo-Fi' },
  { slug: 'house', label: translate('Хаус') },
  { slug: 'techno', label: translate('Техно') },
  { slug: 'trance', label: translate('Транс') },
  { slug: 'dance', label: translate('Танцевальная') },
  { slug: 'hip-hop', label: translate('Хип-хоп') },
  { slug: 'indie', label: translate('Инди') },
  { slug: 'metal', label: translate('Метал') },
  { slug: 'classical', label: translate('Классика') },
  { slug: 'blues', label: translate('Блюз') },
  { slug: 'soul', label: translate('Соул') },
  { slug: 'funk', label: translate('Фанк') },
  { slug: 'reggae', label: translate('Регги') },
  { slug: 'latin', label: translate('Латина') },
  { slug: 'country', label: translate('Кантри') },
  { slug: 'oldies', label: translate('Ретро') },
  { slug: 'ambient', label: translate('Эмбиент') },
  { slug: 'synthwave', label: 'Synthwave' },
  // ВАЖНО: у этого жанра в URL пробелы (папка называется "drum and bass").
  // Так исторически сложилось в генераторе; оставлено для совместимости.
  { slug: 'drum and bass', label: 'Drum & Bass' },
];

/** 50 стран из sitemap — только те, для которых реально есть страница */
const COUNTRIES: Array<{ code: string; label: string }> = [
  { code: 'ru', label: translate('Россия') },
  { code: 'us', label: translate('США') },
  { code: 'de', label: translate('Германия') },
  { code: 'fr', label: translate('Франция') },
  { code: 'gb', label: translate('Великобритания') },
  { code: 'ua', label: translate('Украина') },
  { code: 'pl', label: translate('Польша') },
  { code: 'it', label: translate('Италия') },
  { code: 'es', label: translate('Испания') },
  { code: 'nl', label: translate('Нидерланды') },
  { code: 'se', label: translate('Швеция') },
  { code: 'no', label: translate('Норвегия') },
  { code: 'dk', label: translate('Дания') },
  { code: 'cz', label: translate('Чехия') },
  { code: 'at', label: translate('Австрия') },
  { code: 'ch', label: translate('Швейцария') },
  { code: 'be', label: translate('Бельгия') },
  { code: 'pt', label: translate('Португалия') },
  { code: 'gr', label: translate('Греция') },
  { code: 'tr', label: translate('Турция') },
  { code: 'ca', label: translate('Канада') },
  { code: 'br', label: translate('Бразилия') },
  { code: 'mx', label: translate('Мексика') },
  { code: 'ar', label: translate('Аргентина') },
  { code: 'in', label: translate('Индия') },
  { code: 'cn', label: translate('Китай') },
  { code: 'au', label: translate('Австралия') },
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
  const { t } = useI18n();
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
            Бесплатное интернет-радио с плавающим окном поверх других программ.
            Тысячи станций мира, без регистрации и рекламы в эфире.
          </p>
          <div className="flex flex-col gap-1.5">
            <a href="/about/" className={linkCls}>{t("О проекте")}</a>
            <a href="/m3u/" className={linkCls}>{t("Свои M3U-плейлисты")}</a>
            <a href="/sitemap.xml" className={linkCls}>{t("Карта сайта")}</a>
          </div>
        </div>

        {/* Жанры — первая половина */}
        <div>
          <div className={headCls}>{t("Жанры")}</div>
          <div className="grid grid-cols-1 gap-1.5">
            {GENRES.slice(0, 12).map((g) => (
              <a key={g.slug} href={`/genre/${encodeURIComponent(g.slug)}/`} className={linkCls}>
                {g.label}
              </a>
            ))}
          </div>
        </div>

        {/* Жанры — вторая половина */}
        <div>
          <div className={`${headCls} sm:mt-0`}>&nbsp;</div>
          <div className="grid grid-cols-1 gap-1.5">
            {GENRES.slice(12).map((g) => (
              <a key={g.slug} href={`/genre/${encodeURIComponent(g.slug)}/`} className={linkCls}>
                {g.label}
              </a>
            ))}
          </div>
        </div>

        {/* Страны */}
        <div>
          <div className={headCls}>{t("Страны")}</div>
          <div className="grid grid-cols-2 gap-x-3 gap-y-1.5">
            {COUNTRIES.slice(0, 24).map((c) => (
              <a key={c.code} href={`/country/${c.code}/`} className={linkCls}>
                {c.label}
              </a>
            ))}
          </div>
        </div>
      </div>

      {/* Нижняя строка */}
      <div className="mt-6 pt-4 border-t border-[var(--line)] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <p className="text-[11px] text-[var(--dim)] leading-relaxed">
          © {new Date().getFullYear()} Float Radio. Каталог станций — открытые
          данные{' '}
          <a
            href="https://www.radio-browser.info"
            target="_blank"
            rel="noopener nofollow"
            className="underline hover:text-[var(--primary)]"
          >
            Radio Browser
          </a>
          . Сайт не хранит и не транслирует аудио: права принадлежат
          радиостанциям.
        </p>
        <div className="flex items-center gap-3 shrink-0">
          <a
            href="/about/"
            className="text-[11px] text-[var(--dim)] hover:text-[var(--primary)] transition-colors"
          >
            {t("Контакты")}
          </a>
          <a
            href="/about/#dmca"
            className="text-[11px] text-[var(--dim)] hover:text-[var(--primary)] transition-colors"
          >
            DMCA
          </a>
        </div>
      </div>
    </div>
  </footer>
  );
};

