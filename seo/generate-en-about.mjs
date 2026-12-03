// Генератор англоязычной страницы «About / Contacts / DMCA»: /en/about/
// Запуск: node seo/generate-en-about.mjs   (после generate-static-pages.mjs)
//
// Зачем: кнопки Contacts и DMCA в подвале английской версии вели на русскую
// /about/. Теперь у них есть своя страница /en/about/, а русская остаётся
// как была — на /about/.
//
// Дизайн повторяет /en/genre/* и /en/country/*: те же токены, тот же topbar.

import { writeFileSync, mkdirSync } from "node:fs";
import path from "node:path";

const SITE = "https://float-radio.com";
const OUT_DIR = "public/en/about";
const CANONICAL = `${SITE}/en/about/`;
const RU_PATH = "/about/";

const TITLE = "About Float Radio — free internet radio with a floating player";
const DESC =
  "What Float Radio is: free internet radio in a floating window. Data sources, contacts, terms of use and DMCA policy.";

const METRIKA = `<script type="text/javascript">(function(m,e,t,r,i,k,a){m[i]=m[i]||function(){(m[i].a=m[i].a||[]).push(arguments)};m[i].l=1*new Date();for(var j=0;j<document.scripts.length;j++){if(document.scripts[j].src===r){return}}k=e.createElement(t),a=e.getElementsByTagName(t)[0],k.async=1,k.src=r,a.parentNode.insertBefore(k,a)})(window,document,'script','https://mc.yandex.ru/metrika/tag.js?id=114808337','ym');ym(114808337,'init',{ssr:true,clickmap:true,accurateTrackBounce:true,trackLinks:true});</script>`;

const CSS = `
:root{--bg:#050B18;--panel:#0B1424;--line:rgba(255,255,255,.08);--text:#E8EEF7;--muted:#93A3B8;--accent:#14F1D9}
*{box-sizing:border-box}
html,body{margin:0;padding:0}
body{background:var(--bg);color:var(--text);font-family:'Plus Jakarta Sans',system-ui,-apple-system,'Segoe UI',sans-serif;line-height:1.65;-webkit-font-smoothing:antialiased}
a{color:var(--accent);text-decoration:none}
a:hover{text-decoration:underline}
.wrap{max-width:1120px;margin:0 auto;padding:0 20px}
header.site{position:sticky;top:0;z-index:20;backdrop-filter:blur(14px);background:rgba(5,11,24,.82);border-bottom:1px solid var(--line)}
header.site .wrap{display:flex;align-items:center;justify-content:space-between;height:64px;gap:16px}
.logo{display:flex;align-items:center;gap:9px;font-weight:800;font-size:19px;color:#fff;letter-spacing:-.02em}
.logo:hover{text-decoration:none}
.logo .logo-mark{width:40px;height:40px;display:block;object-fit:contain;flex:none}
.head-right{display:flex;align-items:center;gap:10px}
.lang{font-size:13px;font-weight:700;color:var(--muted);border:1px solid var(--line);border-radius:999px;padding:6px 12px}
.lang:hover{color:var(--accent);border-color:rgba(20,241,217,.5);text-decoration:none}
.btn{display:inline-flex;align-items:center;gap:8px;padding:10px 18px;border-radius:999px;font-weight:700;font-size:14px;transition:.18s}
.btn-primary{background:var(--accent);color:#04121A}
.btn-primary:hover{filter:brightness(1.08);text-decoration:none}
.crumbs{font-size:13px;color:var(--muted);padding:18px 0 0}
.crumbs a{color:var(--muted)}
.crumbs a:hover{color:var(--accent)}
main{padding:8px 0 64px}
h1{font-size:clamp(28px,5vw,44px);line-height:1.15;letter-spacing:-.03em;margin:14px 0 18px;font-weight:800}
h2{font-size:clamp(20px,3vw,26px);letter-spacing:-.02em;margin:44px 0 14px;font-weight:700}
h3{font-size:17px;margin:22px 0 8px;font-weight:700}
p{margin:0 0 14px;color:#C7D3E2}
.lead{font-size:17px;color:var(--muted);max-width:760px}
.card{background:var(--panel);border:1px solid var(--line);border-radius:16px;padding:22px}
.grid{display:grid;gap:14px}
.grid.g3{grid-template-columns:repeat(auto-fill,minmax(240px,1fr))}
ul{margin:0 0 14px;padding-left:20px;color:#C7D3E2}
li{margin:6px 0}
figure.shot{margin:26px 0 0}
figure.shot img{width:100%;height:auto;display:block;border-radius:16px;border:1px solid var(--line)}
figure.shot figcaption{color:var(--muted);font-size:13px;margin-top:10px;text-align:center}
.hero-img{width:100%;height:auto;display:block;border-radius:18px;border:1px solid var(--line);margin:6px 0 26px}
details{background:var(--panel);border:1px solid var(--line);border-radius:14px;padding:16px 18px;margin:10px 0}
summary{cursor:pointer;font-weight:700;font-size:16px}
details p{margin:10px 0 0;color:var(--muted)}
footer.site{border-top:1px solid var(--line);padding:28px 0;color:var(--muted);font-size:13px}
footer.site .wrap{display:flex;flex-wrap:wrap;gap:14px;justify-content:space-between;align-items:center}
footer.site a{color:var(--muted);margin-right:14px}
footer.site a:hover{color:var(--accent)}
`;

const BODY = `
<header class="site">
  <div class="wrap">
    <a class="logo" href="/?lang=en" aria-label="Float Radio — open the player"><img class="logo-mark" src="/logo-44.png" srcset="/logo-44@2x.png 2x, /logo-44@3x.png 3x" alt="" width="40" height="40" />Float Radio</a>
    <div class="head-right">
      <a class="lang" href="${RU_PATH}" hreflang="ru" lang="ru">RU</a>
      <a class="btn btn-primary" href="/?lang=en">Open player</a>
    </div>
  </div>
</header>

<main class="wrap">
  <nav class="crumbs"><a href="/en/">Home</a> / About</nav>
  <h1>About Float Radio</h1>
  <p class="lead">Float Radio is free internet radio that lives in a floating window on top of your other programs. Thousands of stations from around the world, browsing by genre and country, your own M3U playlists and now-playing detection — no sign-up, no ads in the stream.</p>

  <img class="hero-img" src="/about-hero.jpg" width="1200" height="520" loading="eager" decoding="async"
       alt="Float Radio logo — a neon circle with the letters FR in teal and violet" />

  <h2>What the site does</h2>
  <div class="grid g3">
    <div class="card">
      <h3>Floating window</h3>
      <p>The mini player stays on top of your windows without getting in the way. Controls, volume and the track title are always at hand.</p>
    </div>
    <div class="card">
      <h3>Station catalog</h3>
      <p>Search by name, genre and country, sort by popularity and hide streams that stopped responding.</p>
    </div>
    <div class="card">
      <h3>Your own playlists</h3>
      <p>Upload an M3U/M3U8 file or paste a direct stream URL — the list is stored in your browser.</p>
    </div>
    <div class="card">
      <h3>Favorites and history</h3>
      <p>Save stations and keep your listening history; sign in to sync them across devices.</p>
    </div>
    <div class="card">
      <h3>Now playing</h3>
      <p>When a station sends track metadata in its stream, the player shows the artist and the song title.</p>
    </div>
  </div>

  <h2>How it works</h2>
  <div class="grid g3">
    <div class="card">
      <h3>1. Pick a station</h3>
      <p>Find it by name, genre or country — or open a ready-made list: <a href="/en/genre/jazz/">jazz</a>, <a href="/en/genre/rock/">rock</a>, <a href="/en/country/us/">radio from the US</a>.</p>
    </div>
    <div class="card">
      <h3>2. Press play</h3>
      <p>The stream starts right in the browser: no sign-up, no app to install, no waiting.</p>
    </div>
    <div class="card">
      <h3>3. Pop it out</h3>
      <p>Send the player to a small always-on-top window and keep listening while you work.</p>
    </div>
  </div>

  <figure class="shot">
    <img src="/screenshot-player-v2.jpg" width="2103" height="1187" loading="lazy" decoding="async"
         alt="Float Radio interface with the current logo, station catalogue and floating player" />
    <figcaption>Float Radio: station search, recommended stations, worldwide radio and the player with an audio visualizer.</figcaption>
  </figure>

  <h2>Where the stations come from</h2>
  <p>Float Radio does not build its own catalog and does not host any audio. The station list comes from open sources:</p>
  <ul>
    <li><strong>Radio Browser</strong> — a non-commercial open catalog of internet radio stations (API <a href="https://api.radio-browser.info" rel="nofollow noopener" target="_blank">api.radio-browser.info</a>). It stores names, genres, countries, bitrates and stream URLs.</li>
    <li><strong>Public station streams</strong> — SomaFM, Radio Paradise, Radio France, KEXP, SRG SSR and other broadcasters that publish their own listening URLs.</li>
    <li><strong>Your own playlists</strong> — M3U files and direct links you add manually. They stay in your browser (or in your account).</li>
  </ul>
  <p>We check stream availability automatically and hide stations that stopped responding, but the catalog is maintained by a third party — so some links may go stale. If a station does not play, try another one from the same <a href="/?genre=pop&amp;lang=en">genre</a> or <a href="/en/country/gb/">country</a>.</p>

  <h2 id="dmca">Copyright and DMCA</h2>
  <p>The site does not store, copy or rebroadcast any music. Float Radio is a player that opens direct links to public streams. All rights to music, shows and trademarks belong to the respective stations and rights holders.</p>
  <p>If you are a rights holder and believe a station infringes your rights, write to us — we will remove it from the catalog within 72 hours. Please include:</p>
  <ul>
    <li>the station name and the link to its page on this site;</li>
    <li>the work or content whose rights are being infringed;</li>
    <li>proof of your rights and contact details for a reply.</li>
  </ul>

  <h2 id="contacts">Contacts</h2>
  <div class="card">
    <p style="margin:0 0 8px">Anything at all — from a broken station to a partnership idea:</p>
    <p style="margin:0"><a href="mailto:hello@float-radio.com">hello@float-radio.com</a></p>
    <p style="margin:10px 0 0;color:var(--muted);font-size:14px">We reply within 2–3 business days. For copyright matters, put “DMCA” in the subject line.</p>
  </div>

  <h2>Privacy</h2>
  <p>We do not sell data and we do not collect more than we need. Analytics is Yandex Metrica (anonymous traffic and player events). Favorites, history and sign-in use Firebase (Google). The player requests streams directly from station servers, so stations can see your IP address just as they would during normal browser listening.</p>

  <h2>FAQ</h2>
  <details><summary>Is Float Radio legal?</summary><p>The site does not host or rebroadcast audio. It is a player that opens public streams from the open Radio Browser catalog. Rights to the music belong to the stations and rights holders.</p></details>
  <details><summary>Do I need an account?</summary><p>No. Favorites, history and M3U playlists are stored in your browser; if you sign in, they sync across devices.</p></details>
  <details><summary>Why does a station not play?</summary><p>The station is temporarily offline or changed its stream URL. Try another station in the same genre.</p></details>
  <details><summary>How do I add my own station?</summary><p>Open “Custom” and paste a direct stream URL (MP3, AAC or HLS), or upload an M3U playlist.</p></details>

  <p style="margin-top:24px"><a class="btn btn-primary" href="/?lang=en">Start listening</a></p>
</main>

<footer class="site">
  <div class="wrap">
    <span>© ${new Date().getFullYear()} Float Radio — internet radio with a floating player</span>
    <span>
      <a href="/en/">Home</a>
      <a href="/en/genre/jazz/">Genres</a>
      <a href="/en/country/us/">Countries</a>
      <a href="/en/about/">About</a>
      <a href="${RU_PATH}" hreflang="ru" lang="ru">Русская версия</a>
    </span>
  </div>
</footer>
`;

const ld = [
  {
    "@context": "https://schema.org",
    "@type": "AboutPage",
    url: CANONICAL,
    name: TITLE,
    description: DESC,
    inLanguage: "en",
    isPartOf: { "@type": "WebSite", name: "Float Radio", url: `${SITE}/` },
  },
  {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: `${SITE}/en/` },
      { "@type": "ListItem", position: 2, name: "About", item: CANONICAL },
    ],
  },
];

const escJson = (o) => JSON.stringify(o).replace(/</g, "\\u003c").replace(/>/g, "\\u003e");

const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<meta name="theme-color" content="#050B18" />
<title>${TITLE}</title>
<meta name="description" content="${DESC}" />
<meta name="robots" content="index, follow, max-image-preview:large" />
<link rel="canonical" href="${CANONICAL}" />
<link rel="alternate" hreflang="en" href="${CANONICAL}" />
<link rel="alternate" hreflang="ru" href="${SITE}${RU_PATH}" />
<link rel="alternate" hreflang="x-default" href="${SITE}${RU_PATH}" />
<meta property="og:type" content="website" />
<meta property="og:site_name" content="Float Radio" />
<meta property="og:locale" content="en_US" />
<meta property="og:url" content="${CANONICAL}" />
<meta property="og:title" content="${TITLE}" />
<meta property="og:description" content="${DESC}" />
<meta property="og:image" content="${SITE}/og-image-v2.jpg" />
<meta property="og:image:width" content="1200" />
<meta property="og:image:height" content="630" />
<meta name="twitter:card" content="summary_large_image" />
<meta name="twitter:title" content="${TITLE}" />
<meta name="twitter:description" content="${DESC}" />
<meta name="twitter:image" content="${SITE}/og-image-v2.jpg" />
<link rel="icon" href="/favicon.ico" sizes="any" />
<link rel="icon" type="image/png" sizes="192x192" href="/icon-192.png" />
<link rel="apple-touch-icon" href="/apple-touch-icon.png" />
<link rel="manifest" href="/manifest.webmanifest" />
<script>try{localStorage.setItem("fr_lang","en")}catch(e){}</script>
<link rel="preconnect" href="https://fonts.googleapis.com" />
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
<link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap" rel="stylesheet" />
${ld.map((o) => `<script type="application/ld+json">${escJson(o)}</script>`).join("\n")}
<style>${CSS}</style>
${METRIKA}
</head>
<body>
${BODY}
</body>
</html>
`;

mkdirSync(OUT_DIR, { recursive: true });
writeFileSync(path.join(OUT_DIR, "index.html"), html);
console.log(`✓ /en/about/ → ${OUT_DIR}/index.html`);
