/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Плашка «есть английская версия».
 *
 * Показывается только тем, кто пришёл не из бывшего СССР, и только если
 * страна определена надёжно. НИКОГДА не редиректит сама — только предлагает.
 * Решение принято осознанно: авторедирект по гео отрезал бы Googlebot
 * (он ходит из США) от английской версии и выбил бы /en/ из индекса.
 *
 * Страну отдаёт Cloudflare Pages Function /api/lang-hint (заголовок CF-IPCountry,
 * работает на бесплатном плане). Если функцию не задеплоили — плашки просто
 * не будет, ошибок в консоли тоже.
 */

import { useEffect, useState } from 'react';
import { detectLang } from './core';

const STORAGE_KEY = 'fr_lang_notice_dismissed';

export function LangNotice() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    // 1. Пользователь уже сделал выбор языка — не мешаем.
    if (detectLang() === 'en') return;
    if (window.location.search.includes('lang=')) return;

    // 2. Плашку уже показывали или её закрыли — второй раз не показываем.
    try {
      if (localStorage.getItem(STORAGE_KEY)) return;
    } catch {
      return;
    }

    // 3. Спрашиваем страну у периметра Cloudflare.
    let cancelled = false;
    const timer = setTimeout(() => { if (!cancelled) setVisible(false); }, 2500);

    fetch('/api/lang-hint', { headers: { Accept: 'application/json' } })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (cancelled || !data) return;
        clearTimeout(timer);
        // data.notice = true выставляет сервер: страна вне СНГ и не бот.
        if (data.notice === true) setVisible(true);
      })
      .catch(() => { /* нет функции — молча живём дальше */ });

    return () => { cancelled = true; clearTimeout(timer); };
  }, []);

  const dismiss = () => {
    setVisible(false);
    try { localStorage.setItem(STORAGE_KEY, '1'); } catch { /* приватный режим */ }
  };

  const goEnglish = () => {
    try { localStorage.setItem('fr_lang', 'en'); } catch { /* приватный режим */ }
    window.location.href = '/?lang=en';
  };

  if (!visible) return null;

  return (
    <div
      role="status"
      style={{
        position: 'fixed', left: '50%', bottom: '18px', transform: 'translateX(-50%)',
        zIndex: 9999, display: 'flex', alignItems: 'center', gap: '12px',
        maxWidth: 'calc(100vw - 32px)',
        padding: '10px 12px 10px 16px', borderRadius: '999px',
        background: 'var(--surface, #0A1326)', color: 'var(--text, #F1F5F9)',
        border: '1px solid var(--line, rgba(148,163,184,.22))',
        boxShadow: '0 16px 40px rgba(0,0,0,.45)', fontSize: '13.5px', lineHeight: 1.35,
      }}
    >
      <span>This site is also available in English.</span>
      <button
        type="button"
        onClick={goEnglish}
        style={{
          padding: '7px 14px', borderRadius: '999px', border: 'none', cursor: 'pointer',
          background: 'var(--primary, #14F1D9)', color: 'var(--primary-ink, #04211F)',
          fontWeight: 800, fontSize: '13px', whiteSpace: 'nowrap',
        }}
      >
        Switch to English
      </button>
      <button
        type="button"
        onClick={dismiss}
        aria-label="Dismiss"
        style={{
          width: '26px', height: '26px', flex: 'none', borderRadius: '999px', cursor: 'pointer',
          border: '1px solid var(--line, rgba(148,163,184,.22))', background: 'transparent',
          color: 'var(--dim, #94A3B8)', fontSize: '15px', lineHeight: 1,
        }}
      >
        ✕
      </button>
    </div>
  );
}
