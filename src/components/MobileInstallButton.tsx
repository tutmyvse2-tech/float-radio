import React, { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { Download, X } from 'lucide-react';
import { useI18n } from '../i18n';
import { hasInstallPrompt, isAppleMobile, isInstalledApp, requestAppInstall, refreshInstalledApp, subscribeInstall } from '../services/appInstall';

export const MobileInstallButton: React.FC = () => {
  const { isEn } = useI18n();
  const installed = useSyncExternalStore(subscribeInstall, isInstalledApp, () => false);
  const available = useSyncExternalStore(subscribeInstall, hasInstallPrompt, () => false);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<'manual' | 'error' | null>(null);
  useEffect(() => { void refreshInstalledApp(); }, []);
  const trigger = useRef<HTMLButtonElement>(null);
  const dialog = useRef<HTMLElement>(null);
  const titleId = React.useId();
  const apple = isAppleMobile();
  useEffect(() => {
    if (!open) return;
    const before = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    dialog.current?.focus();
    const keydown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); setOpen(false); }
      if (e.key === 'Tab') {
        const nodes = Array.from(dialog.current?.querySelectorAll<HTMLElement>('button:not([disabled]),a[href],summary') || []);
        const first = nodes[0], last = nodes[nodes.length - 1];
        if (!first) { e.preventDefault(); return; }
        if (e.shiftKey && (document.activeElement === first || document.activeElement === dialog.current)) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && (document.activeElement === last || document.activeElement === dialog.current)) { e.preventDefault(); first.focus(); }
      }
    };
    document.addEventListener('keydown', keydown, true);
    return () => { document.body.style.overflow = previousOverflow; document.removeEventListener('keydown', keydown, true); if (before?.isConnected) before.focus(); };
  }, [open]);
  useEffect(() => { if (installed) setOpen(false); if (installed || available) setNotice(null); }, [installed, available]);
  if (installed) return null;
  const install = async () => {
    if (busy) return;
    setBusy(true);
    setOpen(false);
    setNotice(null);
    const result = await requestAppInstall();
    setBusy(false);
    // A dismissed native prompt stays dismissed; do not nag or open help.
    if ((result === 'manual' || result === 'error') && !isInstalledApp() && !hasInstallPrompt()) {
      if (apple) setOpen(true);
      else setNotice(result);
    }
  };
  const label = isEn ? 'Install' : 'Установить';
  return <>
    <button ref={trigger} type="button" data-mobile-install disabled={busy} onClick={install}
      aria-label={isEn ? 'Install Float Radio on your phone' : 'Установить Float Radio на телефон'}
      title={isEn ? 'Install Float Radio on your phone' : 'Установить Float Radio на телефон'}
      aria-haspopup={!available && apple ? 'dialog' : undefined}
      className="min-h-9 px-2 sm:px-3 text-[11px] sm:text-xs font-bold rounded-full bg-[var(--primary)] text-[var(--primary-ink)] flex items-center justify-center gap-1 shrink-0 cursor-pointer disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--text)]">
      <Download className="w-3.5 h-3.5 shrink-0" aria-hidden="true" /><span>{label}</span>
    </button>
    {notice && createPortal(<div data-install-status role="status"
      className="fixed bottom-24 left-4 right-4 mx-auto z-[90] max-w-sm p-4 rounded-2xl border border-[var(--line)] bg-[var(--surface)] text-[var(--text)] shadow-xl">
      <p className="text-sm">{notice === 'error'
        ? (isEn ? 'The system install window could not be opened.' : 'Не удалось открыть системное окно установки.')
        : (isEn ? 'Your browser is not offering installation right now. Float Radio may already be installed; open it from its app icon.' : 'Браузер сейчас не предлагает установку. Возможно, Float Radio уже установлен — откройте его с иконки приложения.')}</p>
      <div className="flex gap-4 mt-2">
        <button type="button" data-install-help onClick={() => { setNotice(null); setOpen(true); }} className="min-h-11 text-sm underline">{isEn ? 'Help' : 'Справка'}</button>
        <button type="button" onClick={() => setNotice(null)} className="min-h-11 text-sm">{isEn ? 'Close' : 'Закрыть'}</button>
      </div>
    </div>, document.body)}
    {open && createPortal(<div className="fixed inset-0 z-[100] bg-black/60 p-4 flex items-center justify-center" onClick={e => { if (e.target === e.currentTarget) setOpen(false); }}>
      <section ref={dialog} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby={titleId}
        className="w-full max-w-sm max-h-[85dvh] overflow-y-auto rounded-2xl p-5 border border-[var(--line)] bg-[var(--surface)] text-[var(--text)] shadow-2xl focus:outline-none">
        <div className="flex items-start justify-between gap-3 mb-3">
          <h2 id={titleId} className="text-lg font-bold">{isEn ? 'Float Radio on your phone' : 'Float Radio на телефоне'}</h2>
          <button type="button" onClick={() => setOpen(false)} aria-label={isEn ? 'Close' : 'Закрыть'} className="shrink-0 w-10 h-10 rounded-full flex items-center justify-center hover:bg-[var(--surface2)]"><X className="w-5 h-5" /></button>
        </div>
        {available ? <>
          <p className="text-sm mb-3">{isEn ? 'Your browser is ready. Tap Install and confirm in the system window.' : 'Браузер готов. Нажмите «Установить» и подтвердите в системном окне.'}</p>
          <button type="button" data-install-confirm disabled={busy} onClick={install} className="min-h-11 w-full rounded-xl bg-[var(--primary)] text-[var(--primary-ink)] font-bold">{isEn ? 'Install' : 'Установить'}</button>
        </> : <>
          <p className="text-sm mb-3">{isEn ? 'If the system install window is not available, use this short browser-menu path:' : 'Если системное окно установки недоступно, используйте короткий путь в меню браузера:'}</p>
          <p className="text-base font-bold mb-3" data-install-menu-path>{apple
            ? (isEn ? 'Share → Add to Home Screen → Add' : 'Поделиться → На экран «Домой» → Добавить')
            : (isEn ? 'Browser menu ⋮ → Install app → Install' : 'Меню браузера ⋮ → Установить приложение → Установить')}</p>
          <p className="text-sm">{apple
            ? (isEn ? 'On iPhone or iPad, open the site in Safari if this option is missing.' : 'На iPhone или iPad откройте сайт в Safari, если такого пункта нет.')
            : (isEn ? 'The menu item may be called Add to Home screen. If you opened this page inside another app, open it in Chrome first.' : 'Пункт может называться «Добавить на главный экран». Если сайт открыт внутри другого приложения, сначала откройте его в Chrome.')}</p>
          <button type="button" onClick={() => setOpen(false)} className="mt-4 min-h-11 w-full rounded-xl bg-[var(--primary)] text-[var(--primary-ink)] font-bold">{isEn ? 'Got it' : 'Понятно'}</button>
        </>}
        <details className="mt-4 text-xs text-[var(--dim)]">
          <summary className="cursor-pointer">{isEn ? 'Installation details' : 'Об установке'}</summary>
          <p className="mt-2">{isEn ? 'Radio needs an internet connection. Installation availability is controlled by your browser; some browsers add only a shortcut. Installation does not enable a floating window over other apps or guarantee background playback.' : 'Для радио нужен интернет. Возможность установки определяет браузер; некоторые добавляют только ярлык. Установка не добавляет окно поверх других приложений и не гарантирует фоновое воспроизведение.'}</p>
        </details>
      </section>
    </div>, document.body)}
  </>;
};
