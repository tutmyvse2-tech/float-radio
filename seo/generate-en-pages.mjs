import { STYLE_CATALOG, stylePath, renderStyleReferences, selectStyleStations } from './genre-content.mjs';
// Генератор англоязычного раздела /en/ для float-radio.com
// Запуск: node seo/generate-en-pages.mjs
//
// Зачем отдельный файл, а не второй язык в generate-seo-pages.mjs:
// у русского шаблона жёстко зашит родительный падеж («Радио Германии»),
// а в английском его нет. Отдельный генератор проще читать и править,
// и он не может сломать 496 русских страниц.
//
// Выход: public/en/country/{cc}/index.html  (all reviewed translations)
//        public/en/genre/{slug}/index.html  (all configured styles)
//        public/en/index.html               (хаб раздела)

import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync } from "node:fs";
import path from "node:path";
import { loadStationCatalog, buildStationSlugs, stationHref } from "./station-catalog.mjs";

const HOME_METADATA = JSON.parse(readFileSync(new URL("./home-metadata.json", import.meta.url), "utf8")).en;
const SITE = "https://float-radio.com";
// FIX68: explicit owner-approved original images; no other country layouts change.
const APPROVED_COVERS_FIX68 = JSON.parse(readFileSync(new URL("./country-covers-fix68.json", import.meta.url), "utf8")).covers;
const CACHE = "seo/stations.json";
const EN = "seo/texts.en.json";
const OUT = "public/en";

const esc = (s) =>
  String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

const escJson = (o) => JSON.stringify(o).replace(/</g, "\\u003c").replace(/>/g, "\\u003e");

let stationSlugs = new Map();
const isHttps = (u) => typeof u === "string" && /^https:\/\//i.test(u.trim());

const flagImg = (cc, size = 20) => {
  const c = String(cc || "").toLowerCase();
  if (!/^[a-z]{2}$/.test(c) || !existsSync(`public/flags/${c}.png`)) return "";
  return `<img class="flag-ico" src="/flags/${c}.png" alt="" width="${size}" height="${size}" loading="lazy" />`;
};

const CSS = `
@media(max-width:560px){.topbar-inner{flex-wrap:wrap;gap:10px}.head-right{max-width:100%;flex-wrap:wrap}}
.hero-content{min-width:0;max-width:100%}.hero-content .btn-open,.hero-content .btn-play{white-space:normal;max-width:100%;text-align:center}.prose{overflow-wrap:anywhere}

.editorial-references li{margin:0 0 12px;line-height:1.75}.editorial-references ul{padding-left:22px}

*{box-sizing:border-box}
body{margin:0;background:#050B18;color:#F1F5F9;font-family:'Plus Jakarta Sans',system-ui,-apple-system,'Segoe UI',Roboto,sans-serif;-webkit-font-smoothing:antialiased}
a{color:inherit}
.ocean-bg{background:radial-gradient(1100px 520px at 18% -12%,rgba(20,241,217,.10),transparent 62%),radial-gradient(900px 480px at 88% 4%,rgba(139,140,255,.12),transparent 60%)}
.topbar{border-bottom:1px solid rgba(148,163,184,.16);background:rgba(5,11,24,.88);backdrop-filter:blur(14px)}
.wrap{max-width:1180px;margin:0 auto;padding:0 24px}
.topbar-inner{display:flex;align-items:center;justify-content:space-between;padding:10px 0;gap:16px}
.brand{display:flex;align-items:center;gap:10px;font-weight:800;font-size:19px;text-decoration:none;letter-spacing:-.02em}
.brand-mark{display:inline-flex;align-items:center;justify-content:center;flex:none}
.brand-mark img{width:44px;height:44px;display:block;object-fit:contain}
.brand-accent{color:#14F1D9}
.btn-open{display:inline-flex;align-items:center;gap:8px;padding:9px 18px;border-radius:999px;background:#14F1D9;color:#04211F;font-weight:700;font-size:14px;text-decoration:none;white-space:nowrap}
.btn-open:hover{filter:brightness(1.08)}
.lang{display:inline-flex;align-items:center;gap:6px;margin-left:12px;font-size:13px;font-weight:700;color:#94A3B8;text-decoration:none;border:1px solid rgba(148,163,184,.22);border-radius:999px;padding:6px 12px}
.lang:hover{color:#14F1D9;border-color:rgba(20,241,217,.5)}
main{padding:26px 0 70px}
.breadcrumbs{display:flex;flex-wrap:wrap;gap:8px;font-size:13px;color:#94A3B8;margin-bottom:18px}
.breadcrumbs a{text-decoration:none;color:#94A3B8}
.breadcrumbs a:hover{color:#14F1D9}
.breadcrumbs .sep{opacity:.5}
.breadcrumbs .cur{color:#F1F5F9;font-weight:600}
.hero-card{position:relative;overflow:hidden;border-radius:22px;border:1px solid rgba(148,163,184,.16);background:#061024;padding:30px 28px;margin-bottom:26px;box-shadow:0 24px 54px rgba(0,0,0,.45);min-height:230px;display:flex;align-items:center}
.hero-art{position:absolute;right:0;top:0;width:62%;height:100%;object-fit:cover;object-position:center;opacity:.72;pointer-events:none}
.hero-mask{position:absolute;inset:0;background:linear-gradient(90deg,#050C1B 0%,rgba(6,16,36,.94) 44%,rgba(6,16,36,.55) 78%,rgba(6,16,36,.25) 100%),linear-gradient(180deg,rgba(5,11,24,.25) 0%,transparent 45%,rgba(5,11,24,.72) 100%);pointer-events:none}
.hero-content{position:relative;z-index:2;max-width:650px}
.eyebrow{display:inline-flex;align-items:center;gap:7px;padding:5px 13px;border-radius:999px;background:rgba(20,241,217,.08);border:1px solid rgba(20,241,217,.32);color:#14F1D9;font-size:12.5px;font-weight:700;margin-bottom:14px}
.flag-ico{display:inline-block;vertical-align:-.18em;border-radius:50%;object-fit:cover;flex:none}
h1{font-size:clamp(28px,4.4vw,46px);line-height:1.1;font-weight:800;margin:0 0 14px;letter-spacing:-.02em}
.subtitle{font-size:16px;line-height:1.6;color:#CBD5E1;margin:0 0 18px;max-width:600px}
.hero-cta{margin:0 0 16px}
.btn-play{display:inline-flex;align-items:center;gap:9px;padding:12px 22px;border-radius:999px;background:#14F1D9;color:#04211F;font-weight:800;font-size:15px;text-decoration:none;box-shadow:0 8px 24px rgba(20,241,217,.25)}
.btn-play:hover{filter:brightness(1.08)}
.badges{display:flex;flex-wrap:wrap;gap:9px}
.badge{font-size:12.5px;font-weight:600;color:#94A3B8;border:1px solid rgba(148,163,184,.22);border-radius:999px;padding:6px 13px}
.section-head{display:flex;flex-wrap:wrap;align-items:baseline;justify-content:space-between;gap:10px;margin:34px 0 16px}
.section-head h2{font-size:clamp(20px,2.6vw,27px);font-weight:700;margin:0;letter-spacing:-.01em}
.section-hint{font-size:13.5px;color:#64748B}
.cards{display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:14px}
.card{display:block;text-decoration:none;background:#0A1326;border:1px solid rgba(148,163,184,.16);border-radius:16px;padding:16px;transition:border-color .16s}
.card:hover{border-color:rgba(20,241,217,.5)}
.card .nm{font-weight:700;font-size:15px;margin-bottom:7px;color:#F1F5F9}
.play-hint{font-size:11px;font-weight:700;color:#14F1D9;opacity:.85}
.card .mt{font-size:12.5px;color:#94A3B8;display:flex;align-items:center;gap:7px}
.prose{max-width:820px;color:#94A3B8;font-size:15.5px;line-height:1.72;margin-top:34px}
.prose h2{color:#F1F5F9;font-size:21px;margin:0 0 12px}
.prose h3{color:#F1F5F9;font-size:17px;margin:26px 0 8px}
.prose p{margin:0 0 14px}
.faq{margin-top:34px;max-width:820px}
.faq h2{color:#F1F5F9;font-size:21px;margin:0 0 14px}
.faq details{border:1px solid rgba(148,163,184,.16);border-radius:14px;padding:14px 16px;margin-bottom:10px;background:#0A1326}
.faq summary{cursor:pointer;font-weight:700;font-size:15px;color:#F1F5F9}
.faq p{margin:10px 0 0;color:#94A3B8;font-size:14.5px;line-height:1.65}
.links-sub{font-size:13.5px;color:#64748B;margin:30px 0 12px}
.chips{display:flex;flex-wrap:wrap;gap:10px}
.chip{display:inline-flex;align-items:center;gap:8px;background:#0A1326;border:1px solid rgba(148,163,184,.16);border-radius:999px;padding:8px 15px;text-decoration:none;color:#CBD5E1;font-size:14px}
.chip:hover{border-color:rgba(20,241,217,.5);color:#14F1D9}
.chip img{width:18px;height:18px;border-radius:50%;display:block}
.footer{border-top:1px solid rgba(148,163,184,.16);padding:26px 0;color:#64748B;font-size:13px}
.footer a{color:#94A3B8;text-decoration:none;margin-right:16px}
.footer a:hover{color:#14F1D9}
@media(max-width:640px){
  .hero-art{width:100%;opacity:.22}
  .hero-card{padding:24px 20px;min-height:0}
}
`;

const METRIKA = ""; // Analytics is managed only by privacy-consent.js after consent.

function renderPage({ title, description, canonical, ruPath, breadcrumbs, hero, mainHtml, jsonLd }) {
  const fix68Cover = APPROVED_COVERS_FIX68.find(c => canonical === SITE + "/en/country/" + c.code + "/");
  const crumbs = breadcrumbs
    .map((b, i) =>
      i === breadcrumbs.length - 1
        ? `<span class="cur">${esc(b.name)}</span>`
        : `<a href="${esc(b.path)}">${esc(b.name)}</a><span class="sep">/</span>`
    )
    .join("");

  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <meta name="theme-color" content="#050B18" />
    <title>${esc(title)}</title>
    <meta name="description" content="${esc(description)}" />
    <link rel="canonical" href="${esc(canonical)}" />
    <link rel="alternate" hreflang="en" href="${esc(canonical)}" />
    <link rel="alternate" hreflang="ru" href="${esc(SITE + ruPath)}" />
    <link rel="alternate" hreflang="x-default" href="${esc(SITE + ruPath)}" />
    <meta property="og:type" content="website" />
    <meta property="og:site_name" content="Float Radio" />
    <meta property="og:locale" content="en_US" />
    <meta property="og:locale:alternate" content="ru_RU" />
    <meta property="og:url" content="${esc(canonical)}" />
    <meta property="og:title" content="${esc(title)}" />
    <meta property="og:description" content="${esc(description)}" />
    <meta property="og:image" content="${esc(hero.image ? (hero.image.startsWith("http") ? hero.image : SITE + hero.image) : SITE + "/og-image-v2.jpg")}" />
    <meta property="og:image:width" content="${esc(fix68Cover?.width || hero.imageWidth || 1200)}" />
    <meta property="og:image:height" content="${esc(fix68Cover?.height || hero.imageHeight || 630)}" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="${esc(title)}" />
    <meta name="twitter:description" content="${esc(description)}" />
    <meta name="twitter:image" content="${esc(hero.image ? (hero.image.startsWith("http") ? hero.image : SITE + hero.image) : SITE + "/og-image-v2.jpg")}" />
    <link rel="icon" href="/favicon.ico" sizes="any" />
    <link rel="icon" type="image/png" sizes="192x192" href="/icon-192.png" />
    <link rel="apple-touch-icon" href="/apple-touch-icon.png" />
<script>try{var m=location.pathname.indexOf("/en/")===0||location.pathname==="/en/"||location.pathname==="/en"?"en":"ru";localStorage.setItem("fr_lang",m)}catch(e){}</script>
        
    
    <link href="/fonts/jakarta.css" rel="stylesheet" />
    ${jsonLd.map((o) => `<script type="application/ld+json">${escJson(o)}</script>`).join("\n    ")}
    <style>${CSS}</style>${canonical === SITE + "/en/country/jp/" ? '\n    <link rel="stylesheet" href="/country-covers/jp-hero.css" />' : ""}${fix68Cover ? '\n    <link rel="stylesheet" href="/country-covers/approved-12-hero.css" />' : ""}
    ${METRIKA}
  </head>
  <body>
    <div class="ocean-bg">
      <header class="topbar">
        <div class="wrap topbar-inner">
          <a class="brand" href="/?lang=en" aria-label="Float Radio — open the player">
            <span class="brand-mark" aria-hidden="true"><img src="/logo-44.png" srcset="/logo-44@2x.png 2x, /logo-44@3x.png 3x" alt="" width="44" height="44" /></span>
            <span>Float <span class="brand-accent">Radio</span></span>
          </a>
          <div style="display:flex;align-items:center;gap:4px">
            <a class="lang" href="${esc(ruPath)}" hreflang="ru" lang="ru">RU</a>
            <a class="btn-open" href="${esc(hero.playerHref || "/?lang=en")}">Open player</a>
          </div>
        </div>
      </header>

      <main class="wrap">
        <nav class="breadcrumbs" aria-label="Breadcrumbs">${crumbs}</nav>

        <section class="hero-card">
          ${hero.image ? `<img class="hero-art" src="${esc(hero.image)}" alt="${esc(hero.h1)}"${fix68Cover ? ` width="${fix68Cover.width}" height="${fix68Cover.height}"` : ""} />` : ""}
          <div class="hero-mask"></div>
          <div class="hero-content">
            ${hero.eyebrow ? `<div class="eyebrow">${hero.eyebrow}</div>` : ""}
            <h1>${esc(hero.h1)}</h1>
            <p class="subtitle">${esc(hero.subtitle)}</p>
            ${hero.cta ? `<div class="hero-cta">${hero.cta}</div>` : ""}
            <div class="badges">${hero.badges.map((b) => `<span class="badge">${esc(b)}</span>`).join("")}</div>
          </div>
        </section>

        ${mainHtml}
      </main>

      <footer class="footer">
        <div class="wrap">
          <a href="/en/">Home</a>
          <a href="/en/genre/jazz/">Genres</a>
          <a href="/">Русская версия</a>
          <div style="margin-top:12px">© ${new Date().getFullYear()} Float Radio — internet radio with a floating player</div>
        </div>
      </footer>
    </div>
  </body>
</html>`;
}

// Какие станции реально имеют статическую страницу в /en/station/…
// (их делает seo/generate-station-pages.mjs для всего каталога).
// Если страницы почему-то нет — ведём в плеер (/?play=uuid&lang=en).
function stationPages() {
  if (!stationSlugs.size) stationSlugs = buildStationSlugs(loadStationCatalog());
  return new Set(stationSlugs.values());
}

function stationCards(list, pages) {
  return `<div class="cards">${list
    .map((s) => {
      const slug = stationSlugs.get(s.stationuuid);
      const href = stationHref(s, stationSlugs, "en");
      const tag = pages.has(slug) ? "" : ` <span class="play-hint">▶ play</span>`;
      return `<a class="card" href="${esc(href)}">
        <div class="nm">${esc(s.name)}${tag}</div>
        <div class="mt">${flagImg(s.countrycode, 16)}${esc(s.country || "")}</div>
      </a>`;
    })
    .join("")}</div>`;
}

function faqBlock(faq) {
  if (!faq?.length) return "";
  return `<section class="faq">
      <h2>Frequently asked questions</h2>
      ${faq
        .map(
          (q) => `<details><summary>${esc(q.q)}</summary><p>${esc(q.a)}</p></details>`
        )
        .join("\n      ")}
    </section>`;
}

function write(target, html) {
  mkdirSync(path.dirname(target), { recursive: true });
  writeFileSync(target, html);
  return html.length;
}

function main() {
  if (!existsSync(CACHE) || !existsSync(EN)) {
    console.log("· нет seo/stations.json или seo/texts.en.json — пропускаю");
    return;
  }
  const data = JSON.parse(readFileSync(CACHE, "utf8"));
  const en = JSON.parse(readFileSync(EN, "utf8"));

  const countries = Object.keys(en.countries);
  const translatedCountryPages = JSON.parse(readFileSync("src/data/englishCountryPages.json", "utf8"));
  if (JSON.stringify([...countries].sort()) !== JSON.stringify([...translatedCountryPages].sort())) {
    throw new Error("EN country-page availability differs from reviewed translations");
  }
  const genres = Object.keys(en.genres);

  // пул станций по стране
  const pool = (cc) =>
    (data.countries?.[cc] || [])
      .filter((s) => s && s.name && isHttps(s.url_resolved) && s.lastcheckok !== 0)
      .sort((a, b) => (b.votes || 0) - (a.votes || 0))
      .slice(0, 10);

  // Genre candidates from the same stored catalog and style rules as RU.
  const gpool = (key) => selectStyleStations(data, key).slice(0, 10);

  let n = 0;

  // ── страны
  countries.forEach((cc, i) => {
    const t = en.countries[cc];
    const stations = pool(cc);
    const pages = stationPages();
    const canonical = `${SITE}/en/country/${cc}/`;
    const ruPath = `/country/${cc}/`;

    const neighbors = countries.filter((x) => x !== cc).slice(0, 4);

    const mainHtml = `
      <div class="section-head">
        <h2>${stations.length} radio stations from ${esc(t.name)}</h2>
        <span class="section-hint">HTTPS catalogue selection — not a national audience ranking</span>
      </div>
      ${stations.length ? stationCards(stations, pages) : `<p>No matching HTTPS candidates in the stored catalogue yet. <a href="/?country=${encodeURIComponent(cc)}&amp;lang=en">Search in the player</a>.</p>`}

      <section class="prose">
        <h2>Radio in ${esc(t.name)}</h2>
        ${t.paragraphs.map((p) => `<p>${esc(p)}</p>`).join("\n        ")}
      </section>

      ${faqBlock(t.faq)}

      <p class="links-sub">Other countries</p>
      <div class="chips">${neighbors
        .map((x) => `<a class="chip" href="/en/country/${x}/">${flagImg(x, 18)}${esc(en.countries[x].name)}</a>`)
        .join("")}</div>`;

    const jsonLd = [
      {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: `${SITE}/en/` },
          { "@type": "ListItem", position: 2, name: t.name, item: canonical },
        ],
      },
      {
        "@context": "https://schema.org",
        "@type": "FAQPage",
        mainEntity: t.faq.map((q) => ({
          "@type": "Question",
          name: q.q,
          acceptedAnswer: { "@type": "Answer", text: q.a },
        })),
      },
    ];

    write(
      `${OUT}/country/${cc}/index.html`,
      renderPage({
        title: t.title,
        description: t.description,
        canonical,
        ruPath,
        breadcrumbs: [
          { name: "Home", path: "/en/" },
          { name: t.name, path: `/en/country/${cc}/` },
        ],
        hero: {
          eyebrow: `${flagImg(cc)} ${esc(t.name)} · ${esc(t.eyebrow)}`,
          h1: t.h1,
          subtitle: t.subtitle,
          image: existsSync(`public/country-covers/${cc}.jpg`) ? `/country-covers/${cc}.jpg` : "/seo-assets/hero-radio.jpg",
          playerHref: `/?country=${encodeURIComponent(cc)}&lang=en`,
          badges: [`${stations.length} stations`, "HTTPS stream links", "Browser player"],
        },
        mainHtml,
        jsonLd,
      })
    );
    n++;
  });

  // ── жанры
  genres.forEach((slug) => {
    const t = en.genres[slug];
    const stations = gpool(slug);
    const pages = stationPages();
    const canonical = SITE + stylePath(slug, "en");
    const ruPath = stylePath(slug);
    const neighbors = genres.filter((x) => x !== slug).slice(0, 6);

    const mainHtml = `
      <div class="section-head">
        <h2>${esc(t.label)} radio stations</h2>
        <span class="section-hint">HTTPS candidates from the catalogue; programming is determined by each broadcaster</span>
      </div>
      ${stations.length ? stationCards(stations, pages) : `<p>No matching HTTPS candidates in the stored catalogue yet. <a href="/?genre=${encodeURIComponent(slug)}&amp;lang=en">Search in the player</a>.</p>`}

      <section class="prose" data-style-editorial>
        <h2>About ${esc(t.label.toLowerCase())} radio</h2>
        ${t.paragraphs.map((p) => `<p>${esc(p)}</p>`).join("\n        ")}
      </section>

      ${renderStyleReferences(t, 'en')}
      ${faqBlock(t.faq)}

      <p class="links-sub">Other genres</p>
      <div class="chips">${neighbors
        .map((x) => `<a class="chip" href="${stylePath(x, 'en')}">${esc(en.genres[x].label)}</a>`)
        .join("")}</div>`;

    const jsonLd = [
      {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: `${SITE}/en/` },
          { "@type": "ListItem", position: 2, name: t.label, item: canonical },
        ],
      },
      {
        "@context": "https://schema.org",
        "@type": "FAQPage",
        mainEntity: t.faq.map((q) => ({
          "@type": "Question",
          name: q.q,
          acceptedAnswer: { "@type": "Answer", text: q.a },
        })),
      },
    ];

    write(
      `${OUT}/genre/${slug}/index.html`,
      renderPage({
        // FIX70: metadata-only jazz experiment; accepted editorial source/body stays byte-identical.
        title: slug === "jazz" ? "Jazz Radio Online: Listen to Jazz Stations | Float Radio" : t.title,
        description: slug === "jazz" ? "Explore jazz radio stations in the Float Radio catalogue, including smooth jazz and instrumental selections. Choose a station and open the browser player." : t.description,
        canonical,
        ruPath,
        breadcrumbs: [
          { name: "Home", path: "/en/" },
          { name: "Genres", path: "/en/" },
          { name: t.label, path: stylePath(slug, "en") },
        ],
        hero: {
          eyebrow: `${esc(t.label)} · ${esc(t.eyebrow)}`,
          h1: t.h1,
          subtitle: t.subtitle,
          image: STYLE_CATALOG[slug]?.img || "/seo-assets/hero-radio.jpg",
          imageWidth: STYLE_CATALOG[slug]?.imageWidth,
          imageHeight: STYLE_CATALOG[slug]?.imageHeight,
          badges: [`${stations.length} stations in this selection`, "HTTPS candidates", "Editorial guide"],
          cta: `<a class="btn-play" href="/?genre=${encodeURIComponent(slug)}&amp;lang=en">Open this category in the player</a>`,
        },
        mainHtml,
        jsonLd,
      })
    );
    n++;
  });

  // ── хаб /en/
  const hub = `
      <div class="section-head"><h2>Radio by country</h2><span class="section-hint">English-language markets</span></div>
      <div class="chips">${countries
        .map((x) => `<a class="chip" href="/en/country/${x}/">${flagImg(x, 18)}${esc(en.countries[x].name)}</a>`)
        .join("")}</div>

      <div class="section-head"><h2>Radio by genre</h2><span class="section-hint">Pick a sound</span></div>
      <div class="chips">${genres
        .map((x) => `<a class="chip" href="${stylePath(x, 'en')}">${esc(en.genres[x].label)}</a>`)
        .join("")}</div>

      <section class="prose">
        <h2>What is Float Radio</h2>
        <p>Float Radio is an internet radio player built around one idea: the player should stay out of the way. Detach it into a floating window and it keeps playing on top of your browser, editor or game, with the controls always within reach.</p>
        <p>The catalogue covers stations from every continent, from national public broadcasters to single-room internet stations. Streams are checked for availability and play over HTTPS at full quality.</p>
        <p>Search by name, country or genre, save favourites, add your own M3U playlists, and see what track is playing right now.</p>
      </section>`;

  write(
    `${OUT}/index.html`,
    renderPage({
      title: HOME_METADATA.title,
      description: HOME_METADATA.description,
      canonical: `${SITE}/en/`,
      ruPath: "/",
      breadcrumbs: [{ name: "Home", path: "/en/" }],
      // Раньше здесь стоял пустой hero — из-за него над баннером рисовалась
      // серая карточка-призрак (min-height 230px без содержимого).
      hero: {
        eyebrow: "Float Radio · English",
        h1: "Radio stations online — listen free",
        subtitle:
          "Thousands of stations from around the world. Search by country and genre, or pop the player out into a floating window that stays on top of everything.",
        image: "/seo-assets/hero-radio.jpg",
        cta: `<a class="btn-play" href="/?lang=en">▶ Open the player</a>`,
        badges: ["No signup", "HTTPS streams", "Floating player"],
      },
      mainHtml: hub,
      jsonLd: [
        {
          "@context": "https://schema.org",
          "@type": "WebApplication",
          name: "Float Radio",
          url: `${SITE}/en/`,
          description: HOME_METADATA.description,
          applicationCategory: "MultimediaApplication",
          operatingSystem: "All",
          inLanguage: "en",
          offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
        },
      ],
    })
  );
  n++;

  console.log(`✓ /en/: ${n} страниц (${countries.length} стран + ${genres.length} жанров + хаб)`);
}

main();
