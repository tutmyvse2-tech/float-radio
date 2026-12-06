// The install event is ephemeral: capture it before React mounts.
export interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}
declare global {
  interface Window {
    __floatInstall?: { pending: InstallPromptEvent | null; installed: boolean; worker: Promise<unknown> | null };
  }
}
const bridge = typeof window !== 'undefined' ? window.__floatInstall : undefined;
let pending: InstallPromptEvent | null = bridge?.pending || null;
let installed = bridge?.installed || false;
let relatedInstalled = false;
let installRevision = 0;
let relatedCheck: Promise<void> | null = null;
type RelatedApp = { platform?: string; url?: string; id?: string };
type InstallNavigator = Navigator & { getInstalledRelatedApps?: () => Promise<RelatedApp[]> };
const listeners = new Set<() => void>();
const notify = () => listeners.forEach(listener => listener());
export const subscribeInstall = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; };
export const hasInstallPrompt = () => pending !== null;
export function isInstalledApp() {
  return installed || relatedInstalled || (typeof window !== 'undefined' && (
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
// Only trust this PWA, not unrelated installed apps, storage hints or the absence
// of beforeinstallprompt. No tracking, persistent installation flag or external network requests.
function isThisPwa(app: RelatedApp) {
  if (!app || app.platform !== 'webapp') return false;
  try {
    const origin = window.location.origin;
    const ownId = origin + '/';
    if (app.url) return new URL(app.url, ownId).href === origin + '/manifest.webmanifest' &&
      (!app.id || new URL(app.id, ownId).href === ownId);
    return Boolean(app.id && new URL(app.id, ownId).href === ownId);
  } catch { return false; }
}
export function refreshInstalledApp(): Promise<void> {
  if (typeof window === 'undefined' || !isMobileBrowser() || !window.isSecureContext) return Promise.resolve();
  const api = (navigator as InstallNavigator).getInstalledRelatedApps;
  if (typeof api !== 'function') return Promise.resolve();
  if (relatedCheck) return relatedCheck;
  const revision = installRevision;
  relatedCheck = new Promise<void>(resolve => {
    let finished = false;
    const finish = (apps?: RelatedApp[]) => {
      if (finished) return;
      finished = true; clearTimeout(timer);
      // A newer browser prompt/install event wins over a stale async result.
      if (Array.isArray(apps) && revision === installRevision && !pending) {
        const found = apps.some(isThisPwa);
        if (relatedInstalled !== found) { relatedInstalled = found; notify(); }
      }
      resolve();
    };
    // A broken/blocked API must not leave the button busy indefinitely.
    const timer = setTimeout(() => finish(), 1500);
    try { Promise.resolve(api.call(navigator)).then(finish, () => finish()); }
    catch { finish(); }
  }).finally(() => { relatedCheck = null; });
  return relatedCheck;
}
export async function requestAppInstall(): Promise<'accepted' | 'dismissed' | 'manual' | 'error' | 'installed'> {
  if (isInstalledApp()) return 'installed';
  const event = pending;
  if (!event) {
    await refreshInstalledApp();
    return isInstalledApp() ? 'installed' : 'manual';
  }
  pending = null; if (bridge) bridge.pending = null; notify();
  try {
    // Must be called directly from the user's click, without a preceding await.
    await event.prompt();
    return (await event.userChoice).outcome;
  } catch { return 'error'; }
}
if (typeof window !== 'undefined') {
  if (bridge) {
    window.addEventListener('float-install-change', () => {
      installRevision++;
      pending = bridge.pending; installed = bridge.installed;
      if (pending || installed) relatedInstalled = false;
      notify();
    });
  } else {
    window.addEventListener('beforeinstallprompt', event => {
      // Fallback for an old cached page without the early head bootstrap.
      if (!isMobileBrowser()) return;
      event.preventDefault(); installRevision++; installed = false; relatedInstalled = false;
      pending = event as InstallPromptEvent; notify();
    });
    window.addEventListener('appinstalled', () => { installRevision++; installed = true; relatedInstalled = false; pending = null; notify(); });
  }
  window.matchMedia?.('(display-mode: standalone)').addEventListener?.('change', notify);
  window.addEventListener('focus', () => { void refreshInstalledApp(); });
}
export function registerAppWorker() {
  if (!isMobileBrowser() || !('serviceWorker' in navigator) || !window.isSecureContext) return;
  if (bridge?.worker) return;
  try {
    const registration = navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(() => {
      // Installation help still works when the browser disallows service workers.
    });
    if (bridge) bridge.worker = registration;
  } catch { /* Some embedded browsers expose a blocked serviceWorker API. */ }
}
