// The install event is ephemeral: capture it before React mounts.
export interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}
let pending: InstallPromptEvent | null = null;
let installed = false;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach(listener => listener());
export const subscribeInstall = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; };
export const hasInstallPrompt = () => pending !== null;
export function isInstalledApp() {
  return installed || (typeof window !== 'undefined' && (
    window.matchMedia?.('(display-mode: standalone)').matches ||
    window.matchMedia?.('(display-mode: fullscreen)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  ));
}
export function isMobileBrowser() {
  if (typeof navigator === 'undefined') return false;
  // Include iPadOS desktop UA and Android's desktop-site mode; do not turn a
  // narrow desktop window into the mobile version just because it was resized.
  return /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) ||
    (/Macintosh|MacIntel/i.test(navigator.userAgent + ' ' + navigator.platform) && navigator.maxTouchPoints > 1) ||
    Boolean(window.matchMedia?.('(pointer: coarse)').matches && navigator.maxTouchPoints > 0 && Math.min(screen.width, screen.height) <= 1024);
}
export function isAppleMobile() {
  return /iPhone|iPad|iPod/i.test(navigator.userAgent) ||
    (/Macintosh|MacIntel/i.test(navigator.userAgent + ' ' + navigator.platform) && navigator.maxTouchPoints > 1);
}
export async function requestAppInstall(): Promise<'accepted' | 'dismissed' | 'manual' | 'error'> {
  const event = pending;
  if (!event) return 'manual';
  pending = null; notify();
  try {
    // Must be called directly from the user's click, without a preceding await.
    await event.prompt();
    return (await event.userChoice).outcome;
  } catch { return 'error'; }
}
if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', event => {
    // Desktop retains its existing UI and the browser's own install promotion.
    if (!isMobileBrowser()) return;
    event.preventDefault();
    pending = event as InstallPromptEvent;
    notify();
  });
  window.addEventListener('appinstalled', () => { installed = true; pending = null; notify(); });
  window.matchMedia?.('(display-mode: standalone)').addEventListener?.('change', notify);
}
export function registerAppWorker() {
  if (!isMobileBrowser() || !('serviceWorker' in navigator) || !window.isSecureContext) return;
  const register = () => { void navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(() => {
    // Installation help still works if the browser disallows service workers.
  }); };
  if (document.readyState === 'complete') register();
  else window.addEventListener('load', register, { once: true });
}
