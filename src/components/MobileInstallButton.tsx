import React, { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { Download, X } from 'lucide-react';
import { useI18n } from '../i18n';
import { hasInstallPrompt, isAppleMobile, isInstalledApp, requestAppInstall, subscribeInstall } from '../services/appInstall';

export const MobileInstallButton: React.FC = () => {
  const { isEn } = useI18n();
  const installed = useSyncExternalStore(subscribeInstall, isInstalledApp, () => false);
  const available = useSyncExternalStore(subscribeInstall, hasInstallPrompt, () => false);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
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
        const nodes = Array.from(dialog.current?.querySelectorAll<HTMLElement>('button,a[href]') || []);
        const first = nodes[0], last = nodes[nodes.length - 1];
        if (!first) { e.preventDefault(); return; }
        if (e.shiftKey && (document.activeElement === first || document.activeElement === dialog.current)) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && (document.activeElement === last || document.activeElement === dialog.current)) { e.preventDefault(); first.focus(); }
      }
    };
    document.addEventListener('keydown', keydown, true);
    return () => { document.body.style.overflow = previousOverflow; document.removeEventListener('keydown', keydown, true); if (before?.isConnected) before.focus(); };
  }, [open]);
  useEffect(() => { if (installed) setOpen(false); }, [installed]);
  if (installed) return null;
  const install = async () => {
    if (busy) return;
    setBusy(true);
    const result = await requestAppInstall();
    setBusy(false);
    // A dismissed native prompt stays dismissed; do not nag or open help.
    if (result === 'manual' || result === 'error') setOpen(true);
  };
  const label = isEn ? 'Install' : 'Установить';
  return <>
    <button ref={trigger} type="button" data-mobile-install disabled={busy} onClick={install}
      aria-label={isEn ? 'Install Float Radio on your phone' : 'Установить Float Radio на телефон'}
      title={isEn ? 'Install Float Radio on your phone' : 'Установить Float Radio на телефон'}
      aria-haspopup={available ? undefined : 'dialog'}
      className="min-h-9 px-2 sm:px-3 text-[11px] sm:text-xs font-bold rounded-full bg-[var(--primary)] text-[var(--primary-ink)] flex items-center justify-center gap-1 shrink-0 cursor-pointer disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--text)]">
      <Download className="w-3.5 h-3.5 shrink-0" aria-hidden="true" /><span>{label}</span>
    </button>
    {open && createPortal(<div className="fixed inset-0 z-[100] bg-black/60 p-4 flex items-center justify-center" onClick={e => { if (e.target === e.currentTarget) setOpen(false); }}>
      <section ref={dialog} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby={titleId}
        className="w-full max-w-sm max-h-[85dvh] overflow-y-auto rounded-2xl p-5 border border-[var(--line)] bg-[var(--surface)] text-[var(--text)] shadow-2xl focus:outline-none">
        <div className="flex items-start justify-between gap-3 mb-3">
          <h2 id={titleId} className="text-lg font-bold">{isEn ? 'Float Radio on your phone' : 'Float Radio на телефоне'}</h2>
          <button type="button" onClick={() => setOpen(false)} aria-label={isEn ? 'Close' : 'Закрыть'} className="shrink-0 w-10 h-10 rounded-full flex items-center justify-center hover:bg-[var(--surface2)]"><X className="w-5 h-5" /></button>
        </div>
        <p className="text-sm mb-3">{isEn ? 'Add Float Radio to your Home Screen to open it like an app. No app store download is needed.' : 'Добавьте Float Radio на главный экран, чтобы открывать его как приложение. Скачивать из магазина приложений не нужно.'}</p>
        {apple ? <ol className="list-decimal pl-5 space-y-2 text-sm">
          <li>{isEn ? 'Open float-radio.com in Safari. If you are inside another app, open the site in Safari first.' : 'Откройте float-radio.com в Safari. Если сайт открыт внутри другого приложения, сначала перейдите в Safari.'}</li>
          <li>{isEn ? 'Open the Share menu and choose Add to Home Screen. If offered, leave Open as Web App enabled.' : 'Откройте меню «Поделиться» и выберите «На экран “Домой”». Если доступен переключатель «Открывать как веб-приложение», оставьте его включённым.'}</li>
          <li>{isEn ? 'Confirm adding it, then launch Float Radio using the new icon.' : 'Подтвердите добавление и запускайте Float Radio с новой иконки.'}</li>
        </ol> : <ol className="list-decimal pl-5 space-y-2 text-sm">
          <li>{isEn ? 'Open float-radio.com in a browser that supports web app installation, such as Chrome on Android.' : 'Откройте float-radio.com в браузере с установкой веб-приложений, например Chrome на Android.'}</li>
          <li>{isEn ? 'Open the browser menu and find the installation or Home Screen option. The exact name depends on your browser; some browsers add a shortcut only.' : 'В меню браузера найдите установку приложения или добавление на главный экран. Название зависит от браузера; некоторые добавляют только ярлык.'}</li>
          <li>{isEn ? 'Confirm the action, then open Float Radio using the new icon.' : 'Подтвердите действие и открывайте Float Radio с новой иконки.'}</li>
        </ol>}
        <p className="mt-4 text-xs text-[var(--dim)]">{isEn ? 'An internet connection is required for radio. Installation does not enable a floating window over other apps or guarantee background playback. If the option is missing, installation may be unavailable in this browser or restricted on this device.' : 'Для радио нужен интернет. Установка не добавляет плавающее окно поверх других приложений и не гарантирует фоновое воспроизведение. Если пункта нет, установка может не поддерживаться браузером или быть запрещена на устройстве.'}</p>
        <button type="button" onClick={() => setOpen(false)} className="mt-4 min-h-11 w-full rounded-xl bg-[var(--primary)] text-[var(--primary-ink)] font-bold">{isEn ? 'Got it' : 'Понятно'}</button>
      </section>
    </div>, document.body)}
  </>;
};
