/** At most two automatic recovery requests per fallback episode. No polling in hidden/offline tabs. */
export function startCatalogueRecovery(run: () => Promise<unknown>, busy: () => boolean = () => false): () => void {
  let stopped = false, running = false, attempts = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let lastStart = 0;
  const ready = () => document.visibilityState !== 'hidden' && navigator.onLine !== false;
  const clear = () => { if (timer !== undefined) { clearTimeout(timer); timer = undefined; } };
  const schedule = (ms: number) => {
    clear();
    if (!stopped && attempts < 2 && ready()) timer = setTimeout(() => { timer = undefined; void attempt(); }, ms);
  };
  const attempt = async () => {
    if (stopped || running || attempts >= 2 || !ready()) return;
    if (busy()) { schedule(5000); return; }
    if (lastStart && Date.now() - lastStart < 10000) { schedule(10000 - (Date.now() - lastStart)); return; }
    running = true; attempts++; lastStart = Date.now();
    try { await run(); } catch { /* Existing fallback remains usable. */ }
    finally { running = false; if (!stopped) schedule(45000); }
  };
  const wake = () => {
    if (!ready()) { clear(); return; }
    if (!running && attempts < 2) schedule(lastStart ? Math.max(1000, 10000 - (Date.now() - lastStart)) : 1000);
  };
  document.addEventListener('visibilitychange', wake);
  window.addEventListener('online', wake);
  window.addEventListener('offline', wake);
  schedule(15000);
  return () => {
    stopped = true; clear();
    document.removeEventListener('visibilitychange', wake);
    window.removeEventListener('online', wake);
    window.removeEventListener('offline', wake);
  };
}
