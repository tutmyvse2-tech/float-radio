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

import { createContext, useContext, useMemo, type ReactNode, createElement } from 'react';
import { translate, detectLang, pluralStations, type Lang } from './core';

export { translate, detectLang, pluralStations, langHref } from './core';
export type { Lang } from './core';

interface I18nValue {
  lang: Lang;
  isEn: boolean;
  /** Перевести строку. Шаблонные строки тоже работают. */
  t: (ru: string) => string;
  /** «5 станций» / «5 stations» */
  stations: (n: number) => string;
}

const I18nContext = createContext<I18nValue>({
  lang: 'ru',
  isEn: false,
  t: (s) => s,
  stations: (n) => pluralStations(n, 'ru'),
});

export function I18nProvider({ children }: { children: ReactNode }) {
  const value = useMemo<I18nValue>(() => {
    const lang = detectLang();
    const en = lang === 'en';
    return {
      lang,
      isEn: en,
      t: (ru: string) => (en ? translate(ru) : ru),
      stations: (n: number) => pluralStations(n, lang),
    };
  }, []);

  // side effect: атрибут lang у <html> — важно и для a11y, и для поисковиков
  if (typeof document !== 'undefined') {
    document.documentElement.lang = value.lang;
  }

  return createElement(I18nContext.Provider, { value }, children);
}

export const useI18n = () => useContext(I18nContext);
