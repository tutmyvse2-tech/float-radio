/** Same-origin weather gateway. WEATHERAPI_KEY must only be a Cloudflare secret. */
const TTL = 900000;
const pending = new Map();
let pauseUntil = 0;
const headers = { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' };
function json(body, status = 200) { return new Response(JSON.stringify(body), { status, headers }); }
function failure(code, status) { return json({ error: code }, status); }
function valid(w) {
  return w && typeof w.temperature === 'number' && Number.isFinite(w.temperature) && w.temperature >= -100 && w.temperature <= 70 &&
    Number.isInteger(w.code) && w.code >= 1000 && w.code <= 1300 && typeof w.isDay === 'boolean' &&
    typeof w.observedAt === 'number' && Number.isFinite(w.observedAt) &&
    Date.now() - w.observedAt <= 10800000 && w.observedAt - Date.now() <= 600000;
}
async function input(request) {
  if (!request.body) throw Error('Missing body');
  const reader = request.body.getReader();
  const parts = []; let size = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > 256) { await reader.cancel(); throw Error('Body too large'); }
    parts.push(value);
  }
  const bytes = new Uint8Array(size); let offset = 0;
  for (const p of parts) { bytes.set(p, offset); offset += p.byteLength; }
  return JSON.parse(new TextDecoder().decode(bytes));
}
export async function onRequest({ request, env }) {
  if (request.method !== 'POST') return failure('method_not_allowed', 405);
  // Browser cross-site access is denied; this is not authentication against scripted abuse.
  const origin = request.headers.get('Origin');
  if ((origin && origin !== new URL(request.url).origin) || request.headers.get('Sec-Fetch-Site') === 'cross-site') return failure('forbidden', 403);
  if (request.headers.get('Content-Type')?.split(';')[0].trim().toLowerCase() !== 'application/json') return failure('invalid_request', 415);
  let latitude, longitude;
  try {
    const p = await input(request);
    if (typeof p.latitude !== 'number' || typeof p.longitude !== 'number' || !Number.isFinite(p.latitude) || !Number.isFinite(p.longitude) || Math.abs(p.latitude) > 90 || Math.abs(p.longitude) > 180) throw Error('Invalid coordinates');
    latitude = p.latitude.toFixed(2); longitude = p.longitude.toFixed(2);
  } catch { return failure('invalid_request', 400); }
  const key = typeof env?.WEATHERAPI_KEY === 'string' ? env.WEATHERAPI_KEY.trim() : '';
  if (!key) return failure('weather_not_configured', 503);
  const cacheKey = new Request(new URL(`/__bubble_weather_v2/${latitude}/${longitude}`, request.url).toString());
  const cache = globalThis.caches?.default;
  try {
    const cached = await cache?.match(cacheKey);
    if (cached) {
      const body = await cached.json();
      if (typeof body.cachedAt === 'number' && Date.now() >= body.cachedAt && Date.now() - body.cachedAt < TTL && valid(body.weather)) return json({ version: 1, weather: body.weather });
    }
  } catch { /* Weather should also work without the edge cache. */ }
  if (Date.now() < pauseUntil) return failure('weather_temporarily_unavailable', 503);
  if (pending.has(cacheKey.url)) return (await pending.get(cacheKey.url)).clone();
  // Bound in-flight work in this isolate. Global protection additionally needs edge rate limits.
  if (pending.size >= 8) return failure('weather_busy', 429);
  const task = (async () => {
    const upstream = new URL('https://api.weatherapi.com/v1/current.json');
    upstream.searchParams.set('key', key);
    upstream.searchParams.set('q', `${latitude},${longitude}`);
    upstream.searchParams.set('aqi', 'no');
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);
    try {
      // No browser headers, cookies, IP, or referrer are forwarded to the provider.
      const response = await fetch(upstream, { signal: controller.signal, headers: { Accept: 'application/json' }, redirect: 'error' });
      if (!response.ok) {
        if ([401,403,429].includes(response.status)) pauseUntil = Date.now() + 60000;
        return failure('weather_temporarily_unavailable', 503);
      }
      const data = await response.json();
      const c = data?.current;
      const weather = { temperature: c?.temp_c, code: c?.condition?.code, isDay: c?.is_day === 1, observedAt: typeof c?.last_updated_epoch === 'number' ? c.last_updated_epoch * 1000 : NaN };
      if ((c?.is_day !== 0 && c?.is_day !== 1) || !valid(weather)) return failure('weather_unavailable', 502);
      if (cache) {
        try { await cache.put(cacheKey, new Response(JSON.stringify({ cachedAt: Date.now(), weather }), { headers: { 'Content-Type': 'application/json', 'Cache-Control': `public, max-age=${TTL/1000}` } })); } catch { /* Best-effort cache, not a quota guarantee. */ }
      }
      return json({ version: 1, weather });
    } catch {
      // Never return/log the upstream URL or exception, as it may contain the API key.
      return failure('weather_unavailable', 502);
    } finally { clearTimeout(timeout); }
  })();
  pending.set(cacheKey.url, task);
  try { return (await task).clone(); } finally { pending.delete(cacheKey.url); }
}
