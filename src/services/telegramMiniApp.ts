interface TelegramWebApp {
  initData?: string;
  ready?: () => void;
  expand?: () => void;
  close?: () => void;
  openLink?: (url: string) => void;
  platform?: string;
}

declare global {
  interface Window {
    Telegram?: {
      WebApp?: TelegramWebApp;
    };
  }
}

export function isTelegramMiniApp(): boolean {
  if (typeof document !== 'undefined' && document.documentElement.classList.contains('fr-tg-app')) {
    return true;
  }
  if (typeof window !== 'undefined' && window.Telegram?.WebApp?.initData) {
    return true;
  }
  return false;
}

export function initTelegramMiniApp(): void {
  if (typeof window === 'undefined') return;
  const tg = window.Telegram?.WebApp;
  if (tg) {
    try {
      tg.ready?.();
      tg.expand?.();
    } catch {
      // ignore in non-TG environments
    }
  }
  if (isTelegramMiniApp()) {
    document.documentElement.classList.add('fr-tg-app');
  }
}
