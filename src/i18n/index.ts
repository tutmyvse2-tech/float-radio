/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * i18n Float Radio — React-слой.
 *
 * Использование в компоненте:
 *   const { t, lang } = useI18n();
 *   <button title={t('Добавить в избранное')}>{t('Избранное')}</button>
 *
 * Русские строки остаются в JSX как есть. При lang="ru" t() возвращает
 * аргумент без изменений, при lang="en" — подставляет перевод из словаря.
 */

import { createContext, useContext, useMemo, useState, useCallback, useEffect, type ReactNode, createElement } from 'react';
import { translate, detectLang, pluralStations, type Lang } from './core';

export { translate, detectLang, pluralStations, langHref } from './core';
export type { Lang } from './core';

interface I18nValue {
  lang: Lang;
  isEn: boolean;
  setLang: (lang: Lang) => void;
  /** Перевести строку. Шаблонные строки тоже работают. */
  t: (ru: string) => string;
  /** «5 станций» / «5 stations» */
  stations: (n: number) => string;
}

const I18nContext = createContext<I18nValue>({
  lang: 'ru',
  isEn: false,
  setLang: () => {},
  t: (s) => s,
  stations: (n) => pluralStations(n, 'ru'),
});

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(() => detectLang());
  const setLang = useCallback((next: Lang) => {
    if (next !== 'ru' && next !== 'en') return;
    // Keep query/filter parameters, hash, React tree and the shared audio alive.
    const url = new URL(window.location.href);
    if (url.searchParams.get('lang') !== next) {
      url.searchParams.set('lang', next);
      // Remember the original language even if the starting URL had no ?lang.
      window.history.replaceState({ ...window.history.state, frLang: lang }, '');
      window.history.pushState({ ...window.history.state, frLang: next }, '', url.pathname + url.search + url.hash);
    }
    try { localStorage.setItem('fr_lang', next); } catch { /* private mode */ }
    setLangState(next);
  }, [lang]);

  useEffect(() => {
    const onPopState = (event: PopStateEvent) => {
      const query = new URLSearchParams(window.location.search).get('lang');
      const next = query === 'ru' || query === 'en' ? query : event.state?.frLang;
      setLangState(next === 'ru' || next === 'en' ? next : detectLang());
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    document.documentElement.lang = lang;
    try { localStorage.setItem('fr_lang', lang); } catch { /* private mode */ }
  }, [lang]);

  const value = useMemo<I18nValue>(() => ({
    lang, isEn: lang === 'en', setLang,
    t: (ru: string) => lang === 'en' ? translate(ru) : ru,
    stations: (n: number) => pluralStations(n, lang),
  }), [lang, setLang]);

  return createElement(I18nContext.Provider, { value }, children);
}

export const useI18n = () => useContext(I18nContext);
