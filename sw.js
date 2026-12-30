// Float Radio: network-only worker. Never store stations, audio, API responses,
// coordinates, analytics, or user data. Installation is not offline radio.
self.addEventListener('install', () => { self.skipWaiting(); });
self.addEventListener('activate', event => { event.waitUntil(self.clients.claim()); });
self.addEventListener('fetch', event => {
  if (event.request.mode !== 'navigate' || new URL(event.request.url).origin !== self.location.origin) return;
  event.respondWith(fetch(event.request).catch(() => new Response(
    '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Float Radio — Offline</title><body style="background:#050b18;color:#f1f5f9;font:18px system-ui;padding:32px"><h1>Float Radio</h1><p>Нет подключения к интернету / No internet connection.</p><p>Для прослушивания радио нужен интернет. Подключитесь к сети и повторите попытку.</p><p>Radio needs an internet connection. Reconnect and try again.</p><button style="font:inherit;padding:12px" onclick="location.reload()">Повторить / Retry</button></body></html>',
    { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } }
  )));
});
