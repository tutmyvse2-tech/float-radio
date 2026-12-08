import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { User } from 'firebase/auth';
import { useI18n } from '../i18n';
import { loadCloud } from '../services/cloudLoader';

type Phase = 'closed' | 'confirm' | 'loading' | 'ready' | 'signing' | 'error';
export function useExplicitCloudAuth(showToast: (message: string) => void, playerWindow: Window | null = null) {
  const { isEn } = useI18n();
  const text = (ru: string, en: string) => isEn ? en : ru;
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [phase, setPhase] = useState<Phase>('closed');
  const pending = useRef<{ promise: Promise<User | null>; resolve: (user: User | null) => void } | null>(null);
  const sdk = useRef<Awaited<ReturnType<typeof loadCloud>> | null>(null);
  const epoch = useRef(0), stop = useRef<(() => void) | null>(null);
  const mounted = useRef(true), busy = useRef(false);
  const dialogRef = useRef<HTMLDivElement>(null), opener = useRef<HTMLElement | null>(null);
  const targetDocument = playerWindow && !playerWindow.closed ? playerWindow.document : document;
  const finish = useCallback((user: User | null) => {
    epoch.current++;
    busy.current = false;
    const request = pending.current; pending.current = null;
    if (mounted.current) setPhase('closed');
    request?.resolve(user);
    opener.current?.focus();
  }, []);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; epoch.current++; stop.current?.(); pending.current?.resolve(null); pending.current = null; };
  }, []);
  useEffect(() => {
    if (phase !== 'closed') dialogRef.current?.querySelector<HTMLButtonElement>('button')?.focus();
  }, [phase]);
  const observe = useCallback((cloud: Awaited<ReturnType<typeof loadCloud>>, user: User) => {
    stop.current?.();
    setAuthUser(user); setAuthReady(true);
    stop.current = cloud.observeExplicitAuth(next => { if (mounted.current) setAuthUser(next); });
  }, []);
  const signInWithGoogle = useCallback((): Promise<User | null> => {
    if (authUser) return Promise.resolve(authUser);
    if (pending.current) return pending.current.promise;
    if (busy.current || !mounted.current) return Promise.resolve(null);
    opener.current = targetDocument.activeElement as HTMLElement;
    let resolve!: (user: User | null) => void;
    const promise = new Promise<User | null>(r => { resolve = r; });
    pending.current = { promise, resolve };
    setPhase('confirm');
    return promise;
  }, [authUser, targetDocument]);
  const prepare = async () => {
    if (busy.current || !pending.current) return;
    busy.current = true; setPhase('loading'); const token = ++epoch.current;
    try {
      const cloud = await loadCloud();
      if (!mounted.current || token !== epoch.current) return;
      sdk.current = cloud;
      const user = await cloud.restoreExplicitSession();
      if (!mounted.current || token !== epoch.current) return;
      busy.current = false;
      if (user) { observe(cloud, user); finish(user); }
      else { setAuthReady(true); setPhase('ready'); }
    } catch {
      if (mounted.current && token === epoch.current) { busy.current = false; setPhase('error'); }
    }
  };
  // No await/import before signInWithPopup: this button supplies fresh user activation.
  const openPopup = () => {
    if (busy.current || !sdk.current || !pending.current) return;
    busy.current = true; setPhase('signing'); const token = ++epoch.current;
    const cloud = sdk.current;
    cloud.signInWithGooglePopup().then(user => {
      if (!mounted.current || token !== epoch.current) return;
      busy.current = false;
      if (user) { observe(cloud, user); finish(user); }
      else setPhase('ready');
    }).catch(() => {
      if (mounted.current && token === epoch.current) { busy.current = false; setPhase('ready'); showToast(text('Вход не завершён. Повторите или отмените.', 'Sign-in did not finish. Retry or cancel.')); }
    });
  };
  const signOutUser = useCallback(async () => {
    if (busy.current || !sdk.current) return;
    busy.current = true;
    try {
      await sdk.current.signOutFirebase();
      stop.current?.(); stop.current = null;
      if (mounted.current) { setAuthUser(null); setAuthReady(false); showToast(isEn ? 'Signed out' : 'Вы вышли из аккаунта'); }
    } catch { if (mounted.current) showToast(isEn ? 'Could not sign out. Please retry.' : 'Не удалось выйти. Повторите попытку.'); }
    finally { busy.current = false; }
  }, [isEn, showToast]);
  const cloudDialog = phase === 'closed' ? null : createPortal(
    <div data-cloud-overlay style={{ position: 'fixed', inset: 0, zIndex: 2147483647, background: 'rgba(0,0,0,.7)', display: 'grid', placeItems: 'center', padding: 16 }}>
      <div ref={dialogRef} role="dialog" aria-modal="true" aria-labelledby="cloud-title" data-cloud-dialog
        onKeyDown={event => {
          if (event.key === 'Escape') { event.preventDefault(); finish(null); }
          if (event.key === 'Tab') {
            const buttons = [...(dialogRef.current?.querySelectorAll<HTMLButtonElement>('button:not(:disabled)') || [])];
            if (!buttons.length) return;
            const first = buttons[0], last = buttons[buttons.length - 1];
            if (event.shiftKey && targetDocument.activeElement === first) { event.preventDefault(); last.focus(); }
            else if (!event.shiftKey && targetDocument.activeElement === last) { event.preventDefault(); first.focus(); }
          }
        }} style={{ width: '100%', maxWidth: 440, maxHeight: '90dvh', overflow: 'auto', borderRadius: 16, padding: 24, color: 'var(--text)', background: 'var(--bg)', border: '1px solid var(--line)' }}>
        <h2 id="cloud-title" style={{ fontSize: 20, fontWeight: 700, marginBottom: 12 }}>{text('Облачные функции', 'Cloud features')}</h2>
        <p style={{ marginBottom: 16 }}>{text('Вход и облачные лайки используют Google Firebase. Радио и локальное избранное работают без него. После разрешения проверим сохранённый вход; если его нет, появится отдельная кнопка Google.', 'Sign-in and cloud likes use Google Firebase. Radio and local favourites work without it. After you allow access, we check your saved session; otherwise a separate Google button appears.')}</p>
        <p style={{ marginBottom: 12 }}>{text('После успешного входа будет выполнено выбранное действие лайка. Отмена прерывает это действие.', 'After sign-in, your requested like action will continue. Cancel stops this action.')}</p>
        {phase === 'error' && <p role="alert">{text('Не удалось загрузить облачные функции. Проверьте соединение и повторите.', 'Could not load cloud features. Check your connection and retry.')}</p>}
        {(phase === 'loading' || phase === 'signing') && <p role="status">{phase === 'loading' ? text('Подготовка входа…', 'Preparing sign-in…') : text('Завершите вход в окне Google…', 'Finish sign-in in the Google window…')}</p>}
        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginTop: 18 }}>
          {(phase === 'confirm' || phase === 'error') && <button data-cloud-prepare onClick={prepare} style={{ padding: '10px 14px', border: '1px solid var(--line)', borderRadius: 8 }}>{text('Разрешить и подготовить вход', 'Allow and prepare sign-in')}</button>}
          {phase === 'ready' && <button data-cloud-signin onClick={openPopup} style={{ padding: '10px 14px', border: '1px solid var(--line)', borderRadius: 8 }}>{text('Войти через Google', 'Sign in with Google')}</button>}
          <button data-cloud-cancel onClick={() => finish(null)} style={{ padding: '10px 14px', border: '1px solid var(--line)', borderRadius: 8 }}>{text('Отмена', 'Cancel')}</button>
        </div>
      </div>
    </div>, targetDocument.body
  );
  return { authUser, authReady, signInWithGoogle, signOutUser, cloudDialog };
}
