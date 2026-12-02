// Генератор статических SEO-лендингов для float-radio.com (Этап 1: 24 жанра + 50 стран)
// Запуск: node seo/generate-seo-pages.mjs
// Результат: public/genre/*, public/country/*
import { readFileSync, writeFileSync, mkdirSync, rmSync } from "node:fs";
import path from "node:path";

const SITE = "https://float-radio.com";
const API_MIRRORS = [
  "https://de1.api.radio-browser.info/json",
  "https://de2.api.radio-browser.info/json",
  "https://all.api.radio-browser.info/json",
];
const UA = { "User-Agent": "FloatRadio-SEO/1.0 (contact: admin@float-radio.com)" };

const GENRES = [
  "rock", "pop", "jazz", "electronic", "house", "techno", "lofi", "chillout",
  "ambient", "classical", "blues", "funk", "reggae", "hip-hop", "indie", "metal",
  "synthwave", "oldies", "dance", "trance", "drum and bass", "soul", "country", "latin",
];

const TAG_RU = {
  "rock": "Рок", "pop": "Поп", "jazz": "Джаз", "electronic": "Электроника", "electro": "Электро",
  "dance": "Танцевальная музыка", "house": "Хаус", "techno": "Техно", "trance": "Транс",
  "drum and bass": "Драм-н-бейс", "dnb": "Драм-н-бейс", "hip-hop": "Хип-хоп", "hip hop": "Хип-хоп",
  "rap": "Рэп", "rnb": "R&B", "soul": "Соул", "funk": "Фанк", "disco": "Диско", "reggae": "Регги",
  "latin": "Латина", "country": "Кантри", "folk": "Фолк", "blues": "Блюз", "metal": "Метал",
  "indie": "Инди", "alternative": "Альтернатива", "ambient": "Эмбиент", "chillout": "Чилаут",
  "lounge": "Лаунж", "oldies": "Ретро", "hits": "Хиты", "classical": "Классика",
  "synthwave": "Синтвейв", "lofi": "Lo-Fi", "lo-fi": "Lo-Fi", "downtempo": "Даунтемпо",
  "80s": "Хиты 80-х", "90s": "Хиты 90-х", "news": "Новости", "talk": "Разговорное радио",
};

const texts = JSON.parse(readFileSync("seo/texts.json", "utf8"));

const esc = (s) =>
  String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

const escJson = (obj) =>
  JSON.stringify(obj).replace(/</g, "\\u003c").replace(/>/g, "\\u003e");

const isHttps = (u) => typeof u === "string" && /^https:\/\//i.test(u.trim());

async function apiGet(endpoint, timeoutMs = 5000) {
  let lastErr;
  for (const base of API_MIRRORS) {
    try {
      const res = await fetch(base + endpoint, {
        headers: UA,
        signal: AbortSignal.timeout(timeoutMs),
      });
      if (res.ok) return await res.json();
      lastErr = new Error(`${base}${endpoint}: ${res.status}`);
    } catch (err) {
      lastErr = err;
    }
  }
  throw lastErr || new Error(`Failed ${endpoint}`);
}

async function mapLimit(items, limit, fn) {
  const results = new Array(items.length);
  let idx = 0;
  async function worker() {
    while (idx < items.length) {
      const cur = idx++;
      results[cur] = await fn(items[cur], cur);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return results;
}

function getFlag(cc) {
  if (!cc || cc.length !== 2 || !/^[A-Za-z]{2}$/.test(cc)) return "📻";
  const u = cc.toUpperCase();
  return String.fromCodePoint(0x1f1e6 + u.charCodeAt(0) - 65, 0x1f1e6 + u.charCodeAt(1) - 65);
}

function translateTags(tagsStr) {
  const list = String(tagsStr || "")
    .split(",")
    .map((t) => t.trim().toLowerCase())
    .filter(Boolean);
  const out = [];
  for (const t of list) {
    const label = TAG_RU[t] || (t.length <= 24 ? t.charAt(0).toUpperCase() + t.slice(1) : "");
    if (label && !out.includes(label)) out.push(label);
    if (out.length >= 4) break;
  }
  return out;
}

function formatQuality(s) {
  const codec = (s.codec || "MP3").toUpperCase();
  const bitrate = Number(s.bitrate) > 0 ? `${s.bitrate} кбит/с` : "адаптивный битрейт";
  return `${codec} · ${bitrate}`;
}

const SHARED_CSS = `
  :root {
    --bg: #050B18;
    --surface: #0A152B;
    --surface2: #10203F;
    --line: rgba(148, 163, 184, 0.16);
    --text: #F1F5F9;
    --dim: #94A3B8;
    --primary: #14F1D9;
    --primary-ink: #041218;
    --primary-soft: rgba(20, 241, 217, 0.12);
    --primary-line: rgba(20, 241, 217, 0.35);
  }
  * { box-sizing: border-box; }
  html, body { margin: 0; padding: 0; background: var(--bg); color: var(--text); font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif; line-height: 1.6; }
  a { color: var(--primary); text-decoration: none; }
  a:hover { text-decoration: underline; }
  .bg-glow { background: radial-gradient(circle at 15% 0%, rgba(20, 241, 217, 0.08), transparent 45%), radial-gradient(circle at 85% 15%, rgba(56, 189, 248, 0.07), transparent 40%), var(--bg); min-height: 100vh; display: flex; flex-direction: column; }
  header.topbar { border-bottom: 1px solid var(--line); background: rgba(5, 11, 24, 0.9); backdrop-filter: blur(12px); position: sticky; top: 0; z-index: 20; }
  .wrap { max-width: 1000px; margin: 0 auto; padding: 0 18px; width: 100%; }
  .topbar-inner { display: flex; align-items: center; justify-content: space-between; gap: 12px; height: 60px; }
  .brand { display: inline-flex; align-items: center; gap: 10px; font-weight: 800; font-size: 18px; color: var(--text); text-decoration: none; }
  .brand:hover { text-decoration: none; }
  .brand-mark { width: 34px; height: 34px; border-radius: 10px; background: var(--surface2); border: 1px solid var(--line); display: inline-flex; align-items: center; justify-content: center; }
  .brand-accent { color: var(--primary); }
  .btn-open { display: inline-flex; align-items: center; gap: 8px; padding: 9px 18px; border-radius: 999px; background: var(--primary); color: var(--primary-ink); font-weight: 700; font-size: 13px; text-decoration: none; box-shadow: 0 0 20px rgba(20, 241, 217, 0.28); }
  .btn-open:hover { text-decoration: none; filter: brightness(1.07); }
  main { flex: 1; padding: 24px 0 48px; }
  .breadcrumbs { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; font-size: 13px; color: var(--dim); margin-bottom: 18px; }
  .breadcrumbs a { color: var(--dim); }
  .breadcrumbs a:hover { color: var(--primary); }
  .hero-card { background: linear-gradient(135deg, #09152E 0%, #0D1E3F 100%); border: 1px solid var(--line); border-radius: 20px; padding: 26px 24px; margin-bottom: 24px; box-shadow: 0 20px 45px rgba(0, 0, 0, 0.35); }
  .eyebrow { display: inline-flex; align-items: center; gap: 6px; padding: 4px 11px; border-radius: 999px; background: var(--primary-soft); border: 1px solid var(--primary-line); color: var(--primary); font-size: 12px; font-weight: 700; margin-bottom: 12px; }
  h1 { margin: 0 0 10px; font-size: clamp(26px, 4vw, 38px); line-height: 1.18; font-weight: 800; letter-spacing: -0.02em; color: #FFFFFF; }
  .subtitle { margin: 0; color: var(--dim); font-size: 15px; max-width: 720px; }
  section.block { background: var(--surface); border: 1px solid var(--line); border-radius: 18px; padding: 22px 24px; margin-bottom: 20px; }
  h2 { margin: 0 0 14px; font-size: 20px; font-weight: 700; color: #FFFFFF; }
  .prose p { margin: 0 0 12px; color: #CBD5E1; font-size: 15px; line-height: 1.72; }
  .prose p:last-child { margin-bottom: 0; }
  .station-grid { display: grid; grid-template-columns: 1fr; gap: 10px; }
  .station-row { display: flex; align-items: center; justify-content: space-between; gap: 14px; padding: 12px 14px; border-radius: 14px; background: var(--surface2); border: 1px solid var(--line); transition: border-color 0.15s ease; }
  .station-row:hover { border-color: var(--primary-line); }
  .station-info { min-width: 0; flex: 1; }
  .station-name { font-weight: 700; font-size: 15px; color: #FFFFFF; display: block; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .station-meta { font-size: 12.5px; color: var(--dim); margin-top: 2px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .btn-play { display: inline-flex; align-items: center; gap: 6px; padding: 8px 16px; border-radius: 999px; background: var(--primary); color: var(--primary-ink); font-weight: 700; font-size: 13px; white-space: nowrap; text-decoration: none; flex-shrink: 0; }
  .btn-play:hover { text-decoration: none; filter: brightness(1.08); }
  .faq-list { display: flex; flex-direction: column; gap: 10px; }
  .faq-item { border: 1px solid var(--line); border-radius: 14px; background: var(--surface2); padding: 14px 16px; }
  .faq-q { font-weight: 700; font-size: 15px; color: #FFFFFF; margin: 0 0 6px; }
  .faq-a { margin: 0; color: #CBD5E1; font-size: 14px; line-height: 1.6; }
  .links-group { display: flex; flex-wrap: wrap; gap: 8px; }
  .link-chip { display: inline-flex; align-items: center; gap: 6px; padding: 8px 14px; border-radius: 12px; background: var(--surface2); border: 1px solid var(--line); color: var(--text); font-size: 13px; font-weight: 600; text-decoration: none; }
  .link-chip:hover { border-color: var(--primary-line); color: var(--primary); text-decoration: none; }
  .links-split { display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 18px; }
  .links-sub { font-size: 12px; text-transform: uppercase; letter-spacing: 0.06em; color: var(--dim); font-weight: 700; margin: 0 0 10px; }
  footer { border-top: 1px solid var(--line); padding: 20px 0; font-size: 13px; color: var(--dim); }
  .footer-inner { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 12px; }
  @media (max-width: 600px) {
    .hero-card, section.block { padding: 18px 16px; }
    .station-row { padding: 10px 12px; }
    .btn-play { padding: 7px 12px; font-size: 12px; }
  }
`;

const METRIKA_HEAD = `
    <!-- Yandex.Metrika counter -->
    <script type="text/javascript">
        (function(m,e,t,r,i,k,a){
            m[i]=m[i]||function(){(m[i].a=m[i].a||[]).push(arguments)};
            m[i].l=1*new Date();
            for (var j = 0; j < document.scripts.length; j++) {if (document.scripts[j].src === r) { return; }}
            k=e.createElement(t),a=e.getElementsByTagName(t)[0],k.async=1,k.src=r,a.parentNode.insertBefore(k,a)
        })(window, document,'script','https://mc.yandex.ru/metrika/tag.js?id=114808337', 'ym');
        ym(114808337, 'init', {ssr:true, webvisor:true, clickmap:true, ecommerce:"dataLayer", referrer: document.referrer, url: location.href, accurateTrackBounce:true, trackLinks:true});
    </script>
    <!-- /Yandex.Metrika counter -->`;

const METRIKA_BODY = `<noscript><div><img src="https://mc.yandex.ru/watch/114808337" style="position:absolute; left:-9999px;" alt="" /></div></noscript>`;

function renderStationRows(stations) {
  if (!stations.length) {
    return `<p style="color:var(--dim);font-size:14px;margin:0;">Список станций временно обновляется. <a href="/">Открыть общий каталог Float Radio →</a></p>`;
  }
  return `<div class="station-grid">
    ${stations
      .map((s) => {
        const cc = (s.countrycode || "").toLowerCase();
        const countryRu = texts.countries[cc]?.nameRu || s.country || "";
        const tags = translateTags(s.tags).slice(0, 2).join(" · ");
        const metaParts = [countryRu ? `${getFlag(cc)} ${countryRu}` : "", tags, formatQuality(s)].filter(Boolean);
        return `<div class="station-row">
          <div class="station-info">
            <span class="station-name">${esc(s.name)}</span>
            <div class="station-meta">${esc(metaParts.join("  •  "))}</div>
          </div>
          <a class="btn-play" href="/?play=${encodeURIComponent(s.stationuuid)}" aria-label="Слушать ${esc(s.name)}">▶ Слушать</a>
        </div>`;
      })
      .join("\n    ")}
  </div>`;
}

function renderHtml({ title, description, canonical, h1, eyebrow, subtitle, jsonLdList, bodyHtml, breadcrumbs }) {
  const jsonLdHtml = jsonLdList
    .map((obj) => `<script type="application/ld+json">${escJson(obj)}</script>`)
    .join("\n    ");

  const crumbsHtml = breadcrumbs
    .map((b, idx) =>
      idx === breadcrumbs.length - 1
        ? `<span>${esc(b.name)}</span>`
        : `<a href="${esc(b.path)}">${esc(b.name)}</a><span aria-hidden="true">/</span>`
    )
    .join("\n        ");

  return `<!doctype html>
<html lang="ru">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <meta name="theme-color" content="#050B18" />
    <title>${esc(title)}</title>
    <meta name="description" content="${esc(description)}" />
    <link rel="canonical" href="${esc(canonical)}" />
    <meta property="og:type" content="website" />
    <meta property="og:site_name" content="Float Radio" />
    <meta property="og:url" content="${esc(canonical)}" />
    <meta property="og:title" content="${esc(title)}" />
    <meta property="og:description" content="${esc(description)}" />
    <meta property="og:image" content="${SITE}/og-image.jpg" />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="${esc(title)}" />
    <meta name="twitter:description" content="${esc(description)}" />
    <meta name="twitter:image" content="${SITE}/og-image.jpg" />
    ${jsonLdHtml}
    <style>${SHARED_CSS}</style>${METRIKA_HEAD}
  </head>
  <body>
    ${METRIKA_BODY}
    <div class="bg-glow">
      <header class="topbar">
        <div class="wrap topbar-inner">
          <a class="brand" href="/">
            <span class="brand-mark" aria-hidden="true">
              <svg viewBox="0 0 36 24" fill="none" width="22" height="15">
                <path d="M2 15C6.5 15 8.5 7 14 7C19.5 7 21.5 17 27 17C30.2 17 32.5 14.5 34 12" stroke="#14F1D9" stroke-width="2.8" stroke-linecap="round"/>
                <path d="M2 10.5C6.5 10.5 9.5 4 15.5 4C21.5 4 23.5 13 29 13C31.5 13 33 11.5 34 10" stroke="#38BDF8" stroke-opacity="0.8" stroke-width="2" stroke-linecap="round"/>
              </svg>
            </span>
            <span>Float <span class="brand-accent">Radio</span></span>
          </a>
          <a class="btn-open" href="/">Открыть плеер</a>
        </div>
      </header>

      <main class="wrap">
        <nav class="breadcrumbs" aria-label="Хлебные крошки">
          ${crumbsHtml}
        </nav>

        <div class="hero-card">
          ${eyebrow ? `<div class="eyebrow">${esc(eyebrow)}</div>` : ""}
          <h1>${esc(h1)}</h1>
          ${subtitle ? `<p class="subtitle">${esc(subtitle)}</p>` : ""}
        </div>

        ${bodyHtml}
      </main>

      <footer>
        <div class="wrap footer-inner">
          <span>© Float Radio — Интернет-радио плавающим окном (HTTPS-потоки)</span>
          <span>
            <a href="/">Главная</a> ·
            <a href="/sitemap.xml">Карта сайта</a>
          </span>
        </div>
      </footer>
    </div>
  </body>
</html>
`;
}

function renderFaqSection(faqItems) {
  return `<section class="block">
    <h2>Частые вопросы</h2>
    <div class="faq-list">
      ${faqItems
        .map(
          (item) => `<div class="faq-item">
        <h3 class="faq-q">${esc(item.q)}</h3>
        <p class="faq-a">${esc(item.a)}</p>
      </div>`
        )
        .join("\n      ")}
    </div>
  </section>`;
}

function writePage(relDir, html) {
  const fullDir = path.join("public", relDir);
  mkdirSync(fullDir, { recursive: true });
  writeFileSync(path.join(fullDir, "index.html"), html, "utf8");
}

// 1. Clean previous SEO directories in public/ (Этап 1: только genre/ и country/)
for (const dir of ["genre", "country", "station"]) {
  rmSync(path.join("public", dir), { recursive: true, force: true });
}

// 2. Fetch countries & top stations concurrently
const [allCountriesRaw, topClick, topVote] = await Promise.all([
  apiGet("/countries?order=stationcount&reverse=true&limit=50", 8000),
  apiGet("/stations/topclick/500?hidebroken=true", 8000),
  apiGet("/stations/topvote/500?hidebroken=true", 8000),
]);

const countries = allCountriesRaw.filter((c) => c.iso_3166_1 && c.stationcount > 20);

const topStationsMap = new Map();
for (const list of [topClick, topVote]) {
  for (const s of list) {
    if (!isHttps(s.url_resolved)) continue;
    if (!topStationsMap.has(s.stationuuid)) {
      topStationsMap.set(s.stationuuid, s);
    }
  }
}
const topStations = Array.from(topStationsMap.values());

function findPoolByTag(g) {
  const gLower = g.toLowerCase();
  return topStations
    .filter((s) => String(s.tags || "").toLowerCase().includes(gLower))
    .slice(0, 10);
}

function findPoolByCountry(code) {
  const up = code.toUpperCase();
  return topStations
    .filter((s) => String(s.countrycode || "").toUpperCase() === up)
    .slice(0, 10);
}

// 3. Top-10 HTTPS stations for each genre & country (concurrent batches with fast timeout)
const genreTopMap = new Map();
const needGenreFetch = [];
for (const g of GENRES) {
  const pool = findPoolByTag(g);
  genreTopMap.set(g, pool);
  if (pool.length < 10) needGenreFetch.push(g);
}

await mapLimit(needGenreFetch, 10, async (g) => {
  const pool = genreTopMap.get(g) || [];
  try {
    const fetched = await apiGet(
      `/stations/search?tag=${encodeURIComponent(g)}&order=clickcount&reverse=true&limit=25&hidebroken=true&is_https=true`,
      4500
    );
    const seen = new Set(pool.map((s) => s.stationuuid));
    for (const s of fetched) {
      if (!isHttps(s.url_resolved) || seen.has(s.stationuuid)) continue;
      seen.add(s.stationuuid);
      pool.push(s);
      if (pool.length >= 10) break;
    }
  } catch {
    // keep pool fallback
  }
  genreTopMap.set(g, pool.slice(0, 10));
});

const countryTopMap = new Map();
const needCountryFetch = [];
for (const c of countries) {
  const code = c.iso_3166_1.toLowerCase();
  const pool = findPoolByCountry(code);
  countryTopMap.set(code, pool);
  if (pool.length < 10) needCountryFetch.push(code);
}

await mapLimit(needCountryFetch, 12, async (code) => {
  const pool = countryTopMap.get(code) || [];
  try {
    const fetched = await apiGet(
      `/stations/search?countrycode=${encodeURIComponent(code.toUpperCase())}&order=clickcount&reverse=true&limit=25&hidebroken=true&is_https=true`,
      4500
    );
    const seen = new Set(pool.map((s) => s.stationuuid));
    for (const s of fetched) {
      if (!isHttps(s.url_resolved) || seen.has(s.stationuuid)) continue;
      seen.add(s.stationuuid);
      pool.push(s);
      if (pool.length >= 10) break;
    }
  } catch {
    // keep pool fallback
  }
  countryTopMap.set(code, pool.slice(0, 10));
});

const countryCodesList = countries.map((c) => c.iso_3166_1.toLowerCase());
const popularCountryFallback = ["us", "de", "fr", "gb", "ru", "ch"].filter((c) =>
  countryCodesList.includes(c)
);

// 4. Generate 24 Genre pages -> public/genre/{slug}/index.html
let genrePagesCount = 0;
for (let i = 0; i < GENRES.length; i++) {
  const g = GENRES[i];
  const gInfo = texts.genres[g];
  const canonical = `${SITE}/genre/${encodeURIComponent(g)}`;
  const title = `${gInfo.title} — слушать бесплатно | Float Radio`;
  const stations = genreTopMap.get(g) || [];

  const neighborGenres = [
    GENRES[(i + 1) % GENRES.length],
    GENRES[(i + 2) % GENRES.length],
    GENRES[(i + GENRES.length - 1) % GENRES.length],
  ];
  const linkedCountries = [
    countryCodesList[i % countryCodesList.length] || popularCountryFallback[0],
    countryCodesList[(i + 3) % countryCodesList.length] || popularCountryFallback[1],
    countryCodesList[(i + 7) % countryCodesList.length] || popularCountryFallback[2],
  ].filter(Boolean);

  const breadcrumbLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Главная", item: `${SITE}/` },
      { "@type": "ListItem", position: 2, name: gInfo.title, item: canonical },
    ],
  };
  const faqLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: gInfo.faq.map((f) => ({
      "@type": "Question",
      name: f.q,
      acceptedAnswer: { "@type": "Answer", text: f.a },
    })),
  };

  const bodyHtml = `
    <section class="block">
      <h2>Топ-10 станций жанра «${esc(gInfo.label)}»</h2>
      ${renderStationRows(stations)}
    </section>

    <section class="block prose">
      <h2>О жанре: ${esc(gInfo.label)}</h2>
      ${gInfo.paragraphs.map((p) => `<p>${esc(p)}</p>`).join("\n      ")}
    </section>

    ${renderFaqSection(gInfo.faq)}

    <section class="block">
      <h2>Похожие разделы</h2>
      <div class="links-split">
        <div>
          <p class="links-sub">Соседние жанры</p>
          <div class="links-group">
            ${neighborGenres
              .map((ng) => `<a class="link-chip" href="/genre/${encodeURIComponent(ng)}/">${esc(texts.genres[ng].label)}</a>`)
              .join("\n            ")}
          </div>
        </div>
        <div>
          <p class="links-sub">Радио по странам</p>
          <div class="links-group">
            ${linkedCountries
              .map((cc) => `<a class="link-chip" href="/country/${esc(cc)}/">${getFlag(cc)} ${esc(texts.countries[cc]?.nameRu || cc.toUpperCase())}</a>`)
              .join("\n            ")}
          </div>
        </div>
      </div>
    </section>
  `;

  const html = renderHtml({
    title,
    description: gInfo.description,
    canonical,
    h1: gInfo.title,
    eyebrow: `Жанр · ${gInfo.label}`,
    subtitle: `Проверенные онлайн-радиостанции в стиле «${gInfo.label}» с прямым HTTPS-вещанием без регистрации.`,
    jsonLdList: [breadcrumbLd, faqLd],
    breadcrumbs: [{ name: "Главная", path: "/" }, { name: gInfo.title, path: `/genre/${encodeURIComponent(g)}/` }],
    bodyHtml,
  });

  writePage(path.join("genre", g), html);
  genrePagesCount++;
}

// 5. Generate Top-50 Country pages -> public/country/{code}/index.html
let countryPagesCount = 0;
for (let i = 0; i < countries.length; i++) {
  const c = countries[i];
  const code = c.iso_3166_1.toLowerCase();
  const cInfo = texts.countries[code] || {
    nameRu: c.name,
    genitive: c.name,
    description: `Радиостанции ${c.name} онлайн бесплатно на Float Radio.`,
    paragraphs: [
      `Радио ${c.name} представлено в каталоге Float Radio подборкой популярных музыкальных и информационных интернет-станций с защищённым HTTPS-вещанием.`,
    ],
    faq: [
      { q: `Как слушать радио ${c.name} онлайн?`, a: "Нажмите кнопку «Слушать» напротив любой станции — откроется плеер Float Radio." },
      { q: "Нужна ли регистрация?", a: "Нет, все трансляции бесплатны и доступны без входа." },
      { q: "Работает ли плеер на смартфоне?", a: "Да, сайт полностью адаптирован под мобильные браузеры." },
    ],
  };

  const canonical = `${SITE}/country/${code}`;
  const h1 = `Радио ${cInfo.genitive} онлайн`;
  const title = `${h1} — слушать бесплатно | Float Radio`;
  const stations = countryTopMap.get(code) || [];

  const neighborCountries = [
    countryCodesList[(i + 1) % countryCodesList.length],
    countryCodesList[(i + 2) % countryCodesList.length],
    countryCodesList[(i + countryCodesList.length - 1) % countryCodesList.length],
  ].filter((x) => x && x !== code);

  const linkedGenres = [
    GENRES[i % GENRES.length],
    GENRES[(i + 5) % GENRES.length],
    GENRES[(i + 11) % GENRES.length],
  ];

  const breadcrumbLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Главная", item: `${SITE}/` },
      { "@type": "ListItem", position: 2, name: h1, item: canonical },
    ],
  };
  const faqLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: cInfo.faq.map((f) => ({
      "@type": "Question",
      name: f.q,
      acceptedAnswer: { "@type": "Answer", text: f.a },
    })),
  };

  const bodyHtml = `
    <section class="block">
      <h2>Топ-10 станций (${esc(cInfo.nameRu)})</h2>
      ${renderStationRows(stations)}
    </section>

    <section class="block prose">
      <h2>Радиовещание ${esc(cInfo.genitive)}</h2>
      ${cInfo.paragraphs.map((p) => `<p>${esc(p)}</p>`).join("\n      ")}
    </section>

    ${renderFaqSection(cInfo.faq)}

    <section class="block">
      <h2>Другие страны и жанры</h2>
      <div class="links-split">
        <div>
          <p class="links-sub">Соседние страны</p>
          <div class="links-group">
            ${neighborCountries
              .map((nc) => `<a class="link-chip" href="/country/${esc(nc)}/">${getFlag(nc)} ${esc(texts.countries[nc]?.nameRu || nc.toUpperCase())}</a>`)
              .join("\n            ")}
          </div>
        </div>
        <div>
          <p class="links-sub">Популярные жанры</p>
          <div class="links-group">
            ${linkedGenres
              .map((g) => `<a class="link-chip" href="/genre/${encodeURIComponent(g)}/">${esc(texts.genres[g].label)}</a>`)
              .join("\n            ")}
          </div>
        </div>
      </div>
    </section>
  `;

  const html = renderHtml({
    title,
    description: cInfo.description,
    canonical,
    h1,
    eyebrow: `${getFlag(code)} ${cInfo.nameRu} · ${c.stationcount} станций в каталоге`,
    subtitle: `Лучшие интернет-радиостанции ${cInfo.genitive} с прямым HTTPS-сигналом в веб-плеере Float Radio.`,
    jsonLdList: [breadcrumbLd, faqLd],
    breadcrumbs: [{ name: "Главная", path: "/" }, { name: h1, path: `/country/${code}/` }],
    bodyHtml,
  });

  writePage(path.join("country", code), html);
  countryPagesCount++;
}

console.log(
  `seo-pages (stage 1): ${genrePagesCount} genres, ${countryPagesCount} countries -> public/{genre,country}`
);
