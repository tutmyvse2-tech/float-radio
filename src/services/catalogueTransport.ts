/** Read-only catalogue transport. No audio, storage, auth or server proxy. */
const BOOTSTRAP = ['https://de1.api.radio-browser.info', 'https://de2.api.radio-browser.info', 'https://all.api.radio-browser.info'];
const ATTEMPT_MS = 6500;
const TOTAL_MS = 18000;
const DISCOVERY_MS = 2500;
let preferred = '';
const unhealthyUntil = new Map<string, number>();
const healthyFirst = (hosts: string[]) => [...new Set(hosts)].sort((a, b) =>
  Number((unhealthyUntil.get(a) || 0) > Date.now()) - Number((unhealthyUntil.get(b) || 0) > Date.now()));
let discovered: string[] = [];
let discoveryUntil = 0;
let discoveryFlight: Promise<void> | null = null;

// Only exact public Radio Browser hostnames; never trust URLs/paths from discovery.
export function validatedCatalogueMirrors(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const names = new Set<string>(), ips = new Set<string>(), result: string[] = [];
  for (const row of value.slice(0, 40)) {
    if (!row || typeof row !== 'object') continue;
    const { name, ip } = row as { name?: unknown; ip?: unknown };
    if (typeof name !== 'string' || !/^[a-z0-9][a-z0-9-]{0,62}\.api\.radio-browser\.info$/i.test(name)) continue;
    const host = name.toLowerCase();
    const address = typeof ip === 'string' && /^[0-9a-f:.]+$/i.test(ip) ? ip.toLowerCase() : '';
    if (names.has(host) || (address && ips.has(address))) continue;
    names.add(host); if (address) ips.add(address);
    result.push('https://' + host);
    if (result.length === 6) break;
  }
  return result;
}

async function jsonWithin(url: string, ms: number, signal?: AbortSignal): Promise<unknown> {
  const ctrl = new AbortController();
  if (signal?.aborted) throw new DOMException('Catalogue cancelled', 'AbortError');
  const forward = () => ctrl.abort();
  signal?.addEventListener('abort', forward, { once: true });
  let rejectAbort: () => void = () => {};
  const aborted = new Promise<never>((_, reject) => {
    rejectAbort = () => reject(new DOMException('Catalogue cancelled or timed out', 'AbortError'));
    ctrl.signal.addEventListener('abort', rejectAbort, { once: true });
    if (ctrl.signal.aborted) rejectAbort();
  });
  const timer = setTimeout(() => ctrl.abort(), ms);
  try {
    return await Promise.race([(async () => {
      const response = await fetch(url, { headers: { Accept: 'application/json' }, signal: ctrl.signal });
      if (!response.ok) throw Error(`Catalogue HTTP ${response.status}`);
      return await response.json();
    })(), aborted]);
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', forward);
    ctrl.signal.removeEventListener('abort', rejectAbort);
  }
}

function discoverMirrors(): Promise<void> {
  if (discoveryFlight) return discoveryFlight;
  if (Date.now() < discoveryUntil) return Promise.resolve();
  // One shared discovery, at most once/minute on failure, once/10 minutes on success.
  // It is independent of any one caller; its own short deadline always releases it.
  discoveryUntil = Date.now() + 60000;
  discoveryFlight = (async () => {
    try {
      const next = validatedCatalogueMirrors(await jsonWithin('https://all.api.radio-browser.info/json/servers', DISCOVERY_MS));
      if (next.length) { discovered = next; discoveryUntil = Date.now() + 600000; }
    } catch { /* Discovery failure must never block the static reserve. */ }
  })().finally(() => { discoveryFlight = null; });
  return discoveryFlight;
}

export async function fetchCatalogueArray<T>(endpoint: string, params?: Record<string, string>, signal?: AbortSignal): Promise<T> {
  if (signal?.aborted) throw new DOMException('Catalogue cancelled', 'AbortError');
  const qs = params ? '?' + new URLSearchParams(params).toString() : '';
  const deadline = Date.now() + TOTAL_MS;
  // Discovery is refreshed without adding to successful first-request latency.
  const discovery = discoverMirrors();
  const initial = healthyFirst([preferred, ...discovered, ...BOOTSTRAP].filter(Boolean));
  const tried = new Set<string>();
  let candidates = initial;
  let lastError: Error = Error('Catalogue unavailable');
  for (let attempt = 0; attempt < 3; attempt++) {
    if (signal?.aborted) throw new DOMException('Catalogue cancelled', 'AbortError');
    const host = candidates.find(item => !tried.has(item));
    const remaining = deadline - Date.now();
    if (!host || remaining <= 0) break;
    tried.add(host);
    try {
      const value = await jsonWithin(host + endpoint + qs, Math.min(ATTEMPT_MS, remaining), signal);
      if (!Array.isArray(value)) throw Error('Invalid catalogue response');
      if (signal?.aborted) throw new DOMException('Catalogue cancelled', 'AbortError');
      preferred = host;
      unhealthyUntil.delete(host);
      return value as T;
    } catch (error) {
      if (signal?.aborted) throw new DOMException('Catalogue cancelled', 'AbortError');
      lastError = error instanceof Error ? error : Error('Catalogue unavailable');
      unhealthyUntil.set(host, Date.now() + 30000);
      if (preferred === host) preferred = '';
      // Do not await shared discovery: cancellation and successful failover stay immediate.
      // Any names already discovered are preferred over remaining bootstrap aliases.
      candidates = healthyFirst([...discovered, ...initial]);
    }
  }
  // Keep the intentionally shared operation alive only until its 2.5-second deadline.
  void discovery;
  throw lastError;
}
