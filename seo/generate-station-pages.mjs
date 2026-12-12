// Генератор страниц станций на любом языке: RU (/station/…) и EN (/en/station/…)
//
// Запуск: node seo/generate-station-pages.mjs
// Источник данных: seo/stations.json (кэш Radio Browser, собирается
//   seo/generate-seo-pages.mjs). Никаких сетевых запросов — сборка не падает,
//   если api.radio-browser.info недоступен.
//
// Что делает:
//  1. Для каждой станции из кэша (top-100 + пулы стран и жанров) считает слаги
//     /station/<slug>-<id8>/ и /en/station/<slug>-<id8>/.
//  2. Пишет страницу на том языке, на котором её открыли: русский адрес —
//     русская страница, /en/station/… — английская.
//  3. Несколько станций с одинаковыми названием и id8 не затирают друг друга:
//     слаг получает суффикс -2, -3… и это записывается в карту
//     public/_station-slugs.json (её читает клиент, чтобы строить ссылки,
//     совпадающие с файлами на диске).
//  4. public/404.html — русская страница; public/en/404.html — английская.
//     Cloudflare Pages отдаёт их с кодом 404, поэтому «ложных» адресов нет.

import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync, rmSync } from "node:fs";
import path from "node:path";
import { loadStationCatalog, buildStationSlugs, countryHref } from "./station-catalog.mjs";

import { SERVICE_COPY } from './service-copy.mjs';

const SITE = "https://float-radio.com";
const CACHE = "seo/stations.json";
const TEXTS_EN = "seo/texts.en.json";
const OUT_RU = "public/station";
const OUT_EN = "public/en/station";
const MAP_FILE = "public/_station-slugs.json";
// FIX54: reviewed copy is keyed by full station UUID, never by name or slug.
// Resolve relative to this script so isolated/offline generator runs use the same copy.
const EDITORIAL = JSON.parse(readFileSync(new URL("./station-editorial.json", import.meta.url), "utf8"));

// FIX70: metadata only, scoped by exact UUID and locale. Existing editorial bodies and facts stay unchanged.
const STATION_METADATA_FIX70 = {
  "8c4771e5-ac71-488a-bf14-0f6232191450": {
    "en": {
      "title": "JoJo FM Malawi — Listen Live | Float Radio",
      "description": "Listen to JoJo FM from Malawi in the Float Radio browser player. The catalogue lists news, sports and talk. No account is needed to listen."
    }
  },
  "80526599-1594-4b1b-acf9-eda123899ab1": {
    "en": {
      "title": "Cool Fahrenheit Thailand — Listen Live | Float Radio",
      "description": "Listen to Cool Fahrenheit from Thailand in the Float Radio browser player. Open the station stream without creating an account."
    }
  },
  "68dd5238-3809-4a00-abae-247b0ac08003": {
    "en": {
      "title": "Asempa FM Ghana — Listen Live | Float Radio",
      "description": "Listen to Asempa FM from Ghana in your browser. The catalogue lists news, politics, sports and entertainment. No listening account is required."
    }
  },
  "ce8350cc-19aa-479f-886d-a5260816469b": {
    "en": {
      "title": "Peace FM Ghana — Listen Live | Float Radio"
    }
  },
  "35753750-c632-4790-a42b-f591b254dd3f": {
    "ru": {
      "description": "Слушайте Aaj Tak News Radio Live из Индии в браузерном плеере Float Radio. Для прослушивания не нужна обязательная регистрация."
    }
  },
  "c97e2821-9f9e-4ee3-b043-25823e459832": {
    "en": {
      "title": "OK Radio Serbia — Listen Live Online | Float Radio",
      "description": "Listen to OK Radio from Serbia live in your browser on Float Radio. No signup required."
    }
  }
};

const TARGET_MIN = 30; // сколько станций с карточками стараемся показать на странице

// FIX55: inserted only on the two reviewed Peace FM pages. Other station HTML stays unchanged.
const STATION_MEDIA_CSS = `
.station-has-media .hero>img{width:176px;height:72px;object-fit:contain;background:#fff;padding:8px;border-radius:10px;flex:0 0 auto}
.station-has-media .station-visual{margin:24px 0;max-width:720px;border:1px solid rgba(148,163,184,.2);border-radius:16px;overflow:hidden;background:#0B1424}
.station-has-media .station-visual img{display:block;width:100%;height:auto}
.station-has-media .station-visual figcaption{padding:10px 14px;font-size:11px;line-height:1.5;color:#94A3B8;overflow-wrap:anywhere}
.station-has-media .station-visual figcaption .image-credit{display:block;margin-top:6px}
@media(max-width:600px){.station-has-media .hero>img{width:158px;height:auto;padding:7px;align-self:flex-start}.station-has-media .hero>div{flex-basis:100%!important}.station-has-media .station-visual{margin:20px 0}}
@media(max-width:360px){.station-has-media .topbar-inner{flex-wrap:wrap;gap:8px}.station-has-media .head-right{width:100%;justify-content:space-between}}
`;


/* ─────────────────────── утилиты ─────────────────────── */

const esc = (s) =>
  String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

const escJson = (o) => JSON.stringify(o).replace(/</g, "\\u003c").replace(/>/g, "\\u003e");

const isHttps = (u) => typeof u === "string" && /^https:\/\//i.test(u.trim());

/* ─────────────────────── словари ─────────────────────── */

// Русские подписи тегов → английские. Расширяется без правок шаблона.
const TAG_RU_EN = {
  джаз: "Jazz", рок: "Rock", поп: "Pop", электроника: "Electronic", электро: "Electro",
  танцевальная: "Dance", хаус: "House", техно: "Techno", транс: "Trance", дабстеп: "Dubstep",
  "драм-н-бейс": "Drum & Bass", "хип-хоп": "Hip-Hop", рэп: "Rap", соул: "Soul", фанк: "Funk",
  диско: "Disco", регги: "Reggae", реггетон: "Reggaeton", латина: "Latin", кантри: "Country",
  фолк: "Folk", блюз: "Blues", метал: "Metal", "хард-рок": "Hard Rock", панк: "Punk",
  инди: "Indie", альтернатива: "Alternative", эмбиент: "Ambient", чилаут: "Chillout",
  лаунж: "Lounge", ретро: "Oldies", хиты: "Hits", "топ-40": "Top 40", классика: "Classical",
  опера: "Opera", саундтреки: "Soundtracks", синтвейв: "Synthwave", даунтемпо: "Downtempo",
  акустика: "Acoustic", релакс: "Relax", эклектика: "Eclectic", разное: "Variety",
  "мировая": "World", "спейс-музыка": "Space music", "инди-рок": "Indie rock",
  "классический рок": "Classic rock", "пост-панк": "Post-punk", гараж: "Garage",
  грув: "Groove", даб: "Dub", свинг: "Swing", боп: "Bop", фьюжн: "Fusion",
  "шпионский джаз": "Spy jazz", мелодик: "Melodic", "для сна": "Sleep", "для учёбы": "Study",
  "для тренировок": "Workout", "лёгкая музыка": "Easy listening", хакер: "Hacker",
  "80-е": "80s", "90-е": "90s", "70-е": "70s", "2000-е": "2000s"
};

const RU_NAME = {}; // 'Germany' → 'Германия', заполняется из texts.json
const CC_RU = {}; // 'de' → 'Германия'
const CC_EN = {}; // 'de' → 'Germany'

function englishTag(tag) {
  const norm = String(tag).trim().toLowerCase();
  if (!norm) return "";
  if (!/[а-яё]/i.test(norm)) return norm.charAt(0).toUpperCase() + norm.slice(1);
  const hit = TAG_RU_EN[norm];
  if (hit) return hit;
  return norm.replace(/ё/g, "e");
}

/* ─────────────────────── данные ─────────────────────── */

function loadStations() { return loadStationCatalog(CACHE); }

/* ─────────────────────── стили (общие для RU и EN) ─────────────────────── */

const CSS = `
*{box-sizing:border-box}
body{margin:0;background:#050B18;color:#F1F5F9;font-family:'Plus Jakarta Sans',system-ui,-apple-system,'Segoe UI',Roboto,sans-serif;-webkit-font-smoothing:antialiased;line-height:1.6}
a{color:inherit}
.wrap{max-width:1180px;margin:0 auto;padding:0 20px}
.topbar{border-bottom:1px solid rgba(148,163,184,.16);background:rgba(5,11,24,.9);backdrop-filter:blur(14px);position:sticky;top:0;z-index:20}
.topbar-inner{display:flex;align-items:center;justify-content:space-between;padding:10px 0;gap:12px}
.brand{display:flex;align-items:center;gap:10px;font-weight:800;font-size:19px;text-decoration:none;letter-spacing:-.02em}
.brand img{width:44px;height:44px;display:block;object-fit:contain}
.brand-accent{color:#14F1D9}
.head-right{display:flex;align-items:center;gap:8px}
.lang{font-size:13px;font-weight:700;color:#94A3B8;text-decoration:none;border:1px solid rgba(148,163,184,.22);border-radius:999px;padding:6px 12px}
.lang:hover{color:#14F1D9;border-color:rgba(20,241,217,.5)}
.btn-open{display:inline-flex;align-items:center;gap:8px;padding:9px 18px;border-radius:999px;background:#14F1D9;color:#04211F;font-weight:700;font-size:14px;text-decoration:none;white-space:nowrap}
.btn-open:hover{filter:brightness(1.08)}
main{padding:22px 0 70px}
.crumbs{display:flex;flex-wrap:wrap;gap:8px;font-size:13px;color:#94A3B8;margin-bottom:16px}
.crumbs a{text-decoration:none;color:#94A3B8}
.crumbs a:hover{color:#14F1D9}
.crumbs .sep{opacity:.5}
.card{background:rgba(148,163,184,.06);border:1px solid rgba(148,163,184,.16);border-radius:18px;padding:20px}
.hero{display:flex;gap:18px;align-items:center;flex-wrap:wrap}
.hero img{width:84px;height:84px;border-radius:16px;object-fit:cover;background:#0B1424;border:1px solid rgba(148,163,184,.18)}
h1{font-size:clamp(24px,4vw,36px);line-height:1.15;letter-spacing:-.02em;margin:0 0 8px;font-weight:800}
.meta{color:#94A3B8;font-size:14px;display:flex;gap:8px;flex-wrap:wrap;align-items:center}
h2{font-size:clamp(19px,2.6vw,24px);margin:34px 0 14px;letter-spacing:-.02em}
p{color:#C7D3E2;margin:0 0 14px}
.lead{color:#94A3B8;font-size:16px}
.grid{display:grid;gap:10px;grid-template-columns:repeat(auto-fill,minmax(240px,1fr))}
.st{display:flex;align-items:center;gap:10px;padding:10px;border-radius:14px;background:rgba(148,163,184,.06);border:1px solid rgba(148,163,184,.14);text-decoration:none;transition:.15s;min-width:0;overflow:hidden}
.st:hover{border-color:rgba(20,241,217,.55);background:rgba(20,241,217,.07)}
/* min-width:0 обязателен: без него flex-элемент не сжимается ниже ширины
   текста, и длинное название станции выезжало поверх соседней карточки */
.st img,.st .ph{width:38px;height:38px;border-radius:10px;object-fit:cover;flex:0 0 38px;background:#0B1424;display:flex;align-items:center;justify-content:center;font-weight:800;color:#94A3B8;overflow:hidden}
.st .txt{display:block;flex:1 1 auto;min-width:0;max-width:100%;overflow:hidden}
.st .nm,.st .sub{display:block;width:100%;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.st .nm{font-size:13.5px;font-weight:700;line-height:1.35}
.st .sub{font-size:11.5px;color:#94A3B8;line-height:1.35}
.specs{display:grid;gap:8px;margin:16px 0 0}
.spec{display:flex;gap:10px;font-size:14px;border-bottom:1px dashed rgba(148,163,184,.18);padding-bottom:8px}
.spec b{color:#94A3B8;font-weight:600;min-width:110px;flex:none}
.chips{display:flex;flex-wrap:wrap;gap:8px}
.chip{font-size:13px;font-weight:600;text-decoration:none;border:1px solid rgba(148,163,184,.22);border-radius:999px;padding:7px 14px;color:#E8EEF7}
.chip:hover{border-color:#14F1D9;color:#14F1D9}
footer.site{border-top:1px solid rgba(148,163,184,.16);color:#94A3B8;font-size:13px;padding:24px 0}
footer.site .wrap{display:flex;flex-wrap:wrap;gap:12px;justify-content:space-between}
footer.site a{color:#94A3B8}
@media(max-width:560px){.spec b{min-width:86px}}
`;

/* ─────────────────────── тексты ─────────────────────── */

const RU = {
  lang: "ru",
  openPlayer: "Открыть плеер",
  home: "Главная",
  openPlayerEn: "Open player",
  homeEn: "Home",
  footerEn:
    "© Float Radio — internet radio catalog. The site does not host or broadcast audio: all rights belong to the stations.",
  stations: "Станции",
  listen: "Слушать в плеере",
  specs: "Характеристики",
  country: "Страна",
  language: "Язык",
  tags: "Теги",
  bitrate: "Битрейт",
  codec: "Кодек",
  stream: "Поток",
  similar: "Похожие станции",
  sameGenre: "Другие станции жанра",
  sameCountry: "Другие станции страны",
  h1: (n) => `${n} — слушать онлайн`,
  aboutTitle: (n) => `Что за станция ${n}`,
  about: (n, g, c) =>
    `${n}${g ? ` — радиостанция в жанре ${g.toLowerCase()}` : " — радиостанция"}${c ? ` из страны ${c}` : ""}. Поток открывается по HTTPS в браузерном плеере. ${SERVICE_COPY.ru.ads} ${SERVICE_COPY.ru.playback} ${SERVICE_COPY.ru.pip}`,
  faqTitle: "Частые вопросы",
  faq: (n) => [
    {
      q: `Как слушать ${n} бесплатно?`,
      a: `Слушать можно без регистрации. ${SERVICE_COPY.ru.playback}`
    },
    {
      q: "Нужна ли регистрация?",
      a: SERVICE_COPY.ru.account
    },
    {
      q: "Почему поток иногда не запускается?",
      a: SERVICE_COPY.ru.unavailable
    }
  ],
  footer: "© Float Radio — каталог интернет-радио. Сайт не хранит и не транслирует аудио: права принадлежат радиостанциям.",
  genreLabel: null
};

const EN = {
  lang: "en",
  openPlayer: "Open player",
  home: "Home",
  stations: "Stations",
  listen: "Listen in the player",
  specs: "Station facts",
  country: "Country",
  language: "Language",
  tags: "Tags",
  bitrate: "Bitrate",
  codec: "Codec",
  stream: "Stream",
  similar: "Similar stations",
  sameGenre: "More stations in this genre",
  sameCountry: "More stations from this country",
  h1: (n) => `${n} — listen online`,
  aboutTitle: (n) => `About ${n}`,
  about: (n, g, c) =>
    `${n} is a radio station${c ? ` from ${c}` : ""}${g ? ` with a focus on ${g.toLowerCase()}` : ""}. The stream opens over HTTPS in the browser player. ${SERVICE_COPY.en.ads} ${SERVICE_COPY.en.playback} ${SERVICE_COPY.en.pip}`,
  faqTitle: "Frequently asked questions",
  faq: (n) => [
    {
      q: `How can I listen to ${n} for free?`,
      a: `No account is needed to listen. ${SERVICE_COPY.en.playback}`
    },
    {
      q: "Do I need an account?",
      a: SERVICE_COPY.en.account
    },
    {
      q: "Why does the stream sometimes fail to start?",
      a: SERVICE_COPY.en.unavailable
    }
  ],
  footer: "© Float Radio — internet radio catalogue. The site does not host or stream audio: all rights belong to the radio stations.",
  genreLabel: null
};

/* ─────────────────────── рендер страницы станции ─────────────────────── */

function countryFlag(code) {
  const cc = String(code || "").toLowerCase();
  if (!/^[a-z]{2}$/.test(cc) || !existsSync(`public/flags/${cc}.png`)) return "";
  return `<img src="/flags/${cc}.png" alt="" width="20" height="20" style="width:20px;height:20px;object-fit:contain;vertical-align:middle;border-radius:50%;background:transparent;border:0" loading="lazy" /> `;
}

function countryNameFor(s, T) {
  const cc = String(s.countrycode || "").toLowerCase();
  if (T.lang === "en") return CC_EN[cc] || s.country || "";
  return CC_RU[cc] || RU_NAME[s.country] || s.country || "";
}

// Exclude double-hash technical markers such as the observed ##browserfriendly tag.
// Filter before selecting a genre or limiting displayed tags. Keep ordinary #80s tags.
function publicTags(s) {
  return String(s.tags || "")
    .split(",")
    .map((t) => t.trim())
    .filter((t) => t && !t.startsWith("##"));
}

function tagsFor(s, T) {
  const raw = publicTags(s).slice(0, 4);
  if (T.lang === "en") return raw.map(englishTag);
  return raw;
}

function stationCard(s, T, slug) {
  const href = slug ? `${T.lang === "en" ? "/en" : ""}/station/${slug}/` : `/?play=${encodeURIComponent(s.stationuuid)}${T.lang === "en" ? "&lang=en" : ""}`;
  const cc = String(s.countrycode || "").toLowerCase();
  const sub = [tagsFor(s, T)[0], countryNameFor(s, T)].filter(Boolean).join(" · ");
  const fav = isHttps(s.favicon) ? s.favicon : "";
  return `<a class="st" href="${esc(href)}">
        ${fav ? `<img src="${esc(fav)}" alt="" loading="lazy" referrerpolicy="no-referrer" />` : `<span class="ph">${esc(String(s.name).charAt(0).toUpperCase())}</span>`}
        <span class="txt"><span class="nm" title="${esc(s.name)}">${esc(s.name)}</span><span class="sub">${esc(sub)}</span></span>
      </a>`;
}

function renderStation(s, slugs, related, T) {
  const slug = slugs.get(s.stationuuid);
  const prettyName = String(s.name).replace(/\s+/g, " ").trim();
  const cc = String(s.countrycode || "").toLowerCase();
  const country = countryNameFor(s, T);
  const tags = tagsFor(s, T);
  const genre = tags[0] || "";
  const br = Number(s.bitrate) > 0 ? Number(s.bitrate) : 0;
  const codec = String(s.codec || "MP3").toUpperCase();

  const prefix = T.lang === "en" ? `${SITE}/en` : SITE;
  const canonical = `${prefix}/station/${slug}/`;
  const otherLang = T.lang === "en" ? `${SITE}/station/${slug}/` : `${SITE}/en/station/${slug}/`;
  const playerHref = `/?play=${encodeURIComponent(s.stationuuid)}${T.lang === "en" ? "&lang=en" : "&lang=ru"}${/^[a-z]{2}$/.test(cc) ? `&country=${cc.toUpperCase()}` : ""}`;
  const homeHref = T.lang === "en" ? "/en/" : "/";
  const countryPath = countryHref(cc, T.lang);

  const crumbs = [
    { name: T.home, path: homeHref },
    ...(countryPath ? [{ name: country, path: countryPath }] : []),
    { name: prettyName, path: `${T.lang === "en" ? "/en" : ""}/station/${slug}/` }
  ];

  const specs = [
    country ? [T.country, countryPath ? `<a href="${esc(countryPath)}">${esc(country)}</a>` : esc(country)] : null,
    s.language ? [T.language, esc(String(s.language).split(",").slice(0, 2).join(", "))] : null,
    tags.length ? [T.tags, esc(tags.join(", "))] : null,
    br ? [T.bitrate, `${br} kbps`] : null,
    codec ? [T.codec, esc(codec)] : null
  ].filter(Boolean);

  const editorialEntry = Object.hasOwn(EDITORIAL, s.stationuuid) ? EDITORIAL[s.stationuuid] : null;
  const editorial = editorialEntry?.[T.lang];
  const media = editorial ? editorialEntry.media : null;
  const logo = media?.logo && isHttps(media.logo.src) ? media.logo : null;
  const visualHtml = media
    ? `<figure class="station-visual" data-station-visual>
    <img src="${esc(media.src)}" srcset="${esc(media.smallSrc)} ${media.smallWidth}w, ${esc(media.src)} ${media.width}w" sizes="(max-width: 760px) calc(100vw - 40px), 720px" width="${media.width}" height="${media.height}" decoding="async" alt="${esc(media.alt[T.lang])}" />
    <figcaption>${esc(media.caption[T.lang])}<span class="image-credit"><a href="${esc(media.sourceUrl)}" target="_blank" rel="noopener noreferrer">${esc(media.creditLabel[T.lang])}</a> · <a href="${esc(media.licenseUrl)}" target="_blank" rel="noopener noreferrer">${esc(media.licenseLabel)}</a>. ${esc(media.changesLabel[T.lang])}</span></figcaption>
  </figure>`
    : "";
  const faq = editorial ? editorial.faq : T.faq(prettyName);
  const aboutHtml = editorial
    ? editorial.paragraphs.map((text) => `<p>${esc(text)}</p>`).join("\n  ")
    : `<p>${esc(T.about(prettyName, genre, country))}</p>`;
  const editorialExtra = editorial
    ? `<h2>${esc(editorial.listenTitle)}</h2>
  <p>${esc(editorial.listenText)}</p>
  <p style="font-size:13px;color:#94A3B8"><a href="${esc(editorialEntry.source.url)}" target="_blank" rel="noopener noreferrer">${esc(editorial.sourceLabel)}</a></p>
  <p style="font-size:13px;color:#94A3B8">${esc(editorial.roleText)}</p>`
    : "";

  const jsonLd = [
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: crumbs.map((c, i) => ({
        "@type": "ListItem",
        position: i + 1,
        name: c.name,
        item: c.path.startsWith("http") ? c.path : SITE + c.path
      }))
    },
    {
      "@context": "https://schema.org",
      "@type": "RadioStation",
      name: prettyName,
      url: canonical,
      ...(genre ? { genre } : {}),
      ...(media ? { image: SITE + media.src } : {}),
      ...(country ? { areaServed: country } : {}),
      ...(isHttps(s.homepage) ? { sameAs: s.homepage } : {}),
      potentialAction: { "@type": "ListenAction", target: SITE + playerHref }
    },
    {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: faq.map((f) => ({
        "@type": "Question",
        name: f.q,
        acceptedAnswer: { "@type": "Answer", text: f.a }
      }))
    }
  ];

  const metadataOverride = STATION_METADATA_FIX70[s.stationuuid]?.[T.lang];
  const title = metadataOverride?.title || (
    T.lang === "en"
      ? `${prettyName} — listen online free | Float Radio`
      : `${prettyName} — слушать онлайн бесплатно | Float Radio`);
  const description = metadataOverride?.description || (editorial ? editorial.description :
    T.lang === "en"
      ? `Listen to ${prettyName}${country ? ` from ${country}` : ""} online. ${genre ? `${genre} radio, ` : ""}live HTTPS stream, no signup, floating player.`
      : `Слушайте ${prettyName}${country ? ` (${country})` : ""} онлайн. ${genre ? `${genre}, ` : ""}поток по HTTPS, без регистрации, с плавающим окном.`);

  return `<!doctype html>
<html lang="${T.lang}">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<meta name="theme-color" content="#050B18" />
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}" />
<link rel="canonical" href="${esc(canonical)}" />
<link rel="alternate" hreflang="ru" href="${esc(T.lang === "ru" ? canonical : otherLang)}" />
<link rel="alternate" hreflang="en" href="${esc(T.lang === "en" ? canonical : otherLang)}" />
<link rel="alternate" hreflang="x-default" href="${esc(T.lang === "en" ? otherLang : canonical)}" />
<meta property="og:type" content="website" />
<meta property="og:locale" content="${T.lang === "en" ? "en_US" : "ru_RU"}" />
<meta property="og:site_name" content="Float Radio" />
<meta property="og:url" content="${esc(canonical)}" />
<meta property="og:title" content="${esc(title)}" />
<meta property="og:description" content="${esc(description)}" />
<meta property="og:image" content="${SITE}${esc(media ? media.src : "/og-image-v2.jpg")}" />${media ? `\n<meta property="og:image:width" content="${media.width}" />\n<meta property="og:image:height" content="${media.height}" />\n<meta property="og:image:alt" content="${esc(media.alt[T.lang])}" />` : ""}
<meta name="twitter:card" content="summary_large_image" />
<meta name="twitter:title" content="${esc(title)}" />
<meta name="twitter:description" content="${esc(description)}" />
<meta name="twitter:image" content="${SITE}${esc(media ? media.src : "/og-image-v2.jpg")}" />${media ? `\n<meta name="twitter:image:alt" content="${esc(media.alt[T.lang])}" />` : ""}
<script>
// Язык страницы всегда фиксируем в localStorage — иначе плеер откроется
// на языке, выбранном когда-то раньше.
try{localStorage.setItem("fr_lang","${T.lang}")}catch(e){}
// Переключатель языка: без ".html" Cloudflare отдаёт 308 на адрес без
// расширения, и браузер предлагал СОХРАНИТЬ файл вместо перехода.
// Поэтому ведём на каталог с index.html — он отдаётся сразу.
(function(){
  try{
    var links = document.querySelectorAll('a.lang');
    for (var i=0;i<links.length;i++){
      var a = links[i], h = a.getAttribute('href') || '';
      if (h.indexOf('/404') !== -1) continue;
      if (h.charAt(h.length-1) !== '/') a.setAttribute('href', h + '/');
    }
  }catch(e){}
})();
</script>


<link href="/fonts/jakarta.css" rel="stylesheet" />
${jsonLd.map((o) => `<script type="application/ld+json">${escJson(o)}</script>`).join("\n")}
<style>${CSS}</style>${media ? `\n<style>${STATION_MEDIA_CSS}</style>` : ""}${editorial ? "" : `\n<style>@media(max-width:360px){.topbar-inner{flex-wrap:wrap;gap:8px}.head-right{width:100%;justify-content:space-between}}</style>`}
</head>
<body${media ? ' class="station-has-media"' : ""}>
<header class="topbar">
  <div class="wrap topbar-inner">
    <a class="brand" href="${homeHref}">
      <img src="/logo-44.png" srcset="/logo-44@2x.png 2x, /logo-44@3x.png 3x" alt="" width="44" height="44" />
      <span>Float <span class="brand-accent">Radio</span></span>
    </a>
    <div class="head-right">
      <a class="lang" href="${otherLang}" hreflang="${T.lang === "en" ? "ru" : "en"}">${T.lang === "en" ? "RU" : "EN"}</a>
      <a class="btn-open" href="${esc(playerHref)}">${esc(T.listen)}</a>
    </div>
  </div>
</header>

<main class="wrap">
  <nav class="crumbs" aria-label="breadcrumbs">
    ${crumbs.map((c, i) => (i === crumbs.length - 1 ? `<span class="cur">${esc(c.name)}</span>` : `<a href="${esc(c.path)}">${esc(c.name)}</a><span class="sep">/</span>`)).join("\n    ")}
  </nav>

  <div class="card hero">
    ${logo ? `<img src="${esc(logo.src)}" width="${logo.width}" height="${logo.height}" alt="" referrerpolicy="no-referrer" onerror="this.hidden=true" />` : isHttps(s.favicon) ? `<img src="${esc(s.favicon)}" alt="" referrerpolicy="no-referrer" />` : `<span class="ph" style="width:84px;height:84px;border-radius:16px;background:#0B1424;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:26px;color:#94A3B8">${esc(prettyName.charAt(0).toUpperCase())}</span>`}
    <div style="min-width:0;flex:1">
      <h1>${esc(T.h1(prettyName))}</h1>
      <div class="meta">
        ${country ? `<span>${countryFlag(cc)}${esc(country)}</span>` : ""}
        ${genre ? `<span>·</span><span>${esc(genre)}</span>` : ""}
        ${br ? `<span>·</span><span>${br} kbps ${esc(codec)}</span>` : ""}
      </div>
    </div>
  </div>${visualHtml ? `\n\n  ${visualHtml}` : ""}

  <h2>${esc(editorial ? editorial.aboutTitle : T.aboutTitle(prettyName))}</h2>
  ${aboutHtml}${editorialExtra ? `\n  ${editorialExtra}` : ""}

  <h2>${esc(T.specs)}</h2>
  <div class="card specs">
    ${specs.map(([k, v]) => `<div class="spec"><b>${esc(k)}</b><span>${v}</span></div>`).join("\n    ")}
    ${isHttps(s.homepage) ? `<div class="spec"><b>${T.lang === "en" ? "Website" : "Сайт"}</b><span><a href="${esc(s.homepage)}" target="_blank" rel="noopener nofollow">${esc(String(s.homepage).replace(/^https?:\/\//, "").replace(/\/$/, ""))}</a></span></div>` : ""}
  </div>

  <h2>${esc(T.similar)}</h2>
  <div class="grid">
    ${related.map((r) => stationCard(r, T, slugs.get(r.stationuuid))).join("\n    ")}
  </div>

  ${extraSection(s, related, T, slugs)}

  <h2>${esc(editorial ? editorial.faqTitle : T.faqTitle)}</h2>
  ${faq.map((f) => `<div class="card" style="margin-bottom:10px"><b>${esc(f.q)}</b><p style="margin:8px 0 0;color:#94A3B8">${esc(f.a)}</p></div>`).join("\n  ")}
</main>

<footer class="site">
  <div class="wrap">
    <span>${esc(T.footer)}</span>
    <span><a href="${homeHref}">${esc(T.home)}</a></span>
  </div>
</footer>
</body>
</html>
`;
}

/* ─────────────────────── 404 ─────────────────────── */

/** Раздел «More stations in this genre / country» — только для непустых пулов */
function extraSection(s, related, T, slugsMap) {
  const g = publicTags(s)[0] || "";
  const cc = String(s.countrycode || "").toLowerCase();
  const inCountry = cc ? related.filter((x) => String(x.countrycode || "").toLowerCase() === cc) : [];
  const countryUrls = new Set(inCountry.map((x) => x.stationuuid));
  const inGenre = (g ? related.filter((x) => (publicTags(x)[0] || "").toLowerCase() === g.toLowerCase()) : [])
    .filter((x) => !countryUrls.has(x.stationuuid));
  let html = "";
  if (inGenre.length >= 3) {
    html += `<h2>${esc(T.sameGenre)}</h2>
  <div class="chips">${inGenre
    .slice(0, 12)
    .map((x) => `<a class="chip" href="${T.lang === "en" ? "/en" : ""}/station/${slugsMap.get(x.stationuuid)}/">${esc(x.name)}</a>`)
    .join("")}</div>`;
  }
  if (inCountry.length >= 3) {
    html += `<h2>${esc(T.sameCountry)}</h2>
  <div class="chips">${inCountry
    .slice(0, 12)
    .map((x) => `<a class="chip" href="${T.lang === "en" ? "/en" : ""}/station/${slugsMap.get(x.stationuuid)}/">${esc(x.name)}</a>`)
    .join("")}</div>`;
  }
  return html;
}

function render404(T) {
  const isEn = T.lang === "en";
  const prefix = isEn ? "/en" : "";
  // Канонический адрес — реально существующий файл:
  //   /404.html (RU) и /en/404.html (EN).
  // Раньше при английском адресе в canonical подставлялся /en/404.html,
  // которого сборка не создаёт, и Cloudflare отдавал на этот адрес файл
  // /en/404 БЕЗ расширения — как application/octet-stream. Отсюда и
  // «браузер предлагает скачать страницу».
  const canonical = `${SITE}${isEn ? "/en" : ""}/404.html`;

  const title = isEn
    ? "Page not found — Float Radio"
    : "Страница не найдена — Float Radio";
  const desc = isEn
    ? "This page does not exist. Search for a station by name, genre or country — or go back to the Float Radio player."
    : "Такой страницы нет. Найдите радиостанцию по названию, жанру или стране — или вернитесь в плеер Float Radio.";

  const ruBlock = `
  <div data-ru${isEn ? ' style="display:none"' : ""}>
    <h1>Такой страницы нет</h1>
    <p class="lead">Возможно, ссылка устарела или в адресе опечатка. Ищите по названию станции, жанру или стране.</p>
    <form class="search" action="/" method="get" role="search">
      <input type="hidden" name="lang" value="ru" />
      <input type="search" name="q" placeholder="Название станции, жанр или страна…" aria-label="Поиск радиостанции" />
      <button type="submit">Найти</button>
    </form>
    <h2>Популярные жанры</h2>
    <div class="chips">
      ${[["pop","Поп"],["rock","Рок"],["jazz","Джаз"],["electronic","Электроника"],["chillout","Chillout"],["classical","Классика"],["hip-hop","Хип-хоп"],["dance","Танцевальная"],["lounge","Лаунж"],["blues","Блюз"],["reggae","Регги"],["ambient","Эмбиент"]]
        .map(([slug, label]) => `<a class="chip" href="/genre/${encodeURIComponent(slug)}/">${esc(label)}</a>`)
        .join("\n      ")}
    </div>
    <h2>Популярные страны</h2>
    <div class="chips">
      ${[["by","Беларусь"],["ru","Россия"],["de","Германия"],["us","США"],["fr","Франция"],["gb","Великобритания"],["ua","Украина"],["pl","Польша"]]
        .map(([cc, label]) => `<a class="chip" href="/country/${cc}/">${esc(label)}</a>`)
        .join("\n      ")}
    </div>
    <h2>Полезное</h2>
    <p>
      <a href="/">Открыть плеер</a> ·
      <a href="/about/">О проекте</a> ·
      <a href="/sitemap.xml">Карта сайта</a>
    </p>
  </div>`;

  const enBlock = `
  <div data-en${isEn ? "" : ' style="display:none"'}>
    <h1>This page does not exist</h1>
    <p class="lead">The link may be outdated, or there is a typo in the address. Search by station name, genre or country.</p>
    <form class="search" action="/" method="get" role="search">
      <input type="hidden" name="lang" value="en" />
      <input type="search" name="q" placeholder="Station name, genre or country…" aria-label="Search for a station" />
      <button type="submit">Search</button>
    </form>
    <h2>Popular genres</h2>
    <div class="chips">
      ${[["jazz","Jazz"],["rock","Rock"],["electronic","Electronic"],["lofi","Lo-Fi"],["classical","Classical"],["country","Country"],["indie","Indie"],["oldies","Oldies"]]
        .map(([slug, label]) => `<a class="chip" href="/en/genre/${encodeURIComponent(slug)}/">${esc(label)}</a>`)
        .join("\n      ")}
    </div>
    <h2>Popular countries</h2>
    <div class="chips">
      ${[["us","United States"],["gb","United Kingdom"],["au","Australia"],["ca","Canada"],["nz","New Zealand"],["ie","Ireland"]]
        .map(([cc, label]) => `<a class="chip" href="/en/country/${cc}/">${esc(label)}</a>`)
        .join("\n      ")}
    </div>
    <h2>Useful links</h2>
    <p>
      <a href="/?lang=en">Open player</a> ·
      <a href="/en/about/">About</a> ·
      <a href="/sitemap.xml">Sitemap</a>
    </p>
  </div>`;

  // Переключатель языка меняет только текст на этой же странице (?lang=ru / ?lang=en).
  // Никаких переходов на /en/404/ — такого файла с расширением не существует,
  // и Cloudflare отдавал его как octet-stream (скачивание вместо показа).
  // Переключатель языка НЕ должен содержать шаблонных подстановок ${...}:
  // раньше в data-атрибутах оказывались готовые строки, и вместе с кнопкой
  // «Открыть плеер» ломался клик. Здесь всё строится самим скриптом.
  const langSwitch = `
<script>
  (function(){
    try{
      var p = location.pathname;
      var q = new URLSearchParams(location.search).get("lang");
      var stored = null; try{ stored = localStorage.getItem("fr_lang"); }catch(e){}
      var en = q ? q === "en" : (p.indexOf("/en/") === 0 || stored === "en");

      var ruBlock = document.querySelector("[data-ru]");
      var enBlock = document.querySelector("[data-en]");
      if (ruBlock) ruBlock.style.display = en ? "none" : "";
      if (enBlock) enBlock.style.display = en ? "" : "none";
      document.documentElement.setAttribute("lang", en ? "en" : "ru");
      document.title = en ? "Page not found — Float Radio" : "Страница не найдена — Float Radio";

      var meta = document.querySelector('meta[name="description"]');
      if (meta) meta.setAttribute("content", en
        ? "This page does not exist. Search for a station by name, genre or country — or go back to the Float Radio player."
        : "Такой страницы нет. Найдите радиостанцию по названию, жанру или стране — или вернитесь в плеер Float Radio.");

      var link = document.querySelector("[data-lang-switch]");
      if (link) {
        link.setAttribute("href", en ? "/404.html?lang=ru" : "/404.html?lang=en");
        link.setAttribute("hreflang", en ? "ru" : "en");
        link.textContent = en ? "RU" : "EN";
      }

      // Кнопка плеера: обычная ссылка без обработчиков.
      var btn = document.querySelector("[data-player-btn]");
      if (btn) {
        btn.setAttribute("href", en ? "/?lang=en" : "/?lang=ru");
        btn.textContent = en ? "Open player" : "Открыть плеер";
      }

      // Подвал: текст и ссылка «Главная / Home».
      var foot = document.querySelector("[data-footer-text]");
      if (foot) foot.textContent = en
        ? "© Float Radio — internet radio catalog. The site does not host or broadcast audio: all rights belong to the stations."
        : "© Float Radio — каталог интернет-радио. Сайт не хранит и не транслирует аудио: права принадлежат радиостанциям.";
      var home = document.querySelector("[data-home-link]");
      if (home) {
        home.setAttribute("href", en ? "/en/" : "/");
        home.textContent = en ? "Home" : "Главная";
      }

      try{ localStorage.setItem("fr_lang", en ? "en" : "ru"); }catch(e){}
    }catch(err){}
  })();
</script>`;

  return `<!doctype html>
<html lang="${isEn ? "en" : "ru"}" data-theme="dark">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<meta name="theme-color" content="#050B18" />
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}" />
<meta name="robots" content="noindex, follow" />
<link rel="canonical" href="${esc(canonical)}" />
<meta property="og:type" content="website" />
<meta property="og:locale" content="${isEn ? "en_US" : "ru_RU"}" />
<meta property="og:site_name" content="Float Radio" />
<meta property="og:title" content="${esc(title)}" />
<meta property="og:description" content="${esc(desc)}" />
<meta property="og:image" content="${SITE}/og-image-v2.jpg" />
<meta name="twitter:card" content="summary_large_image" />
<link rel="icon" href="/favicon.ico" sizes="any" />
<link rel="icon" type="image/png" sizes="192x192" href="/icon-192.png" />


<link href="/fonts/jakarta.css" rel="stylesheet" />
<style>
${CSS}
.error-art{display:block;width:100%;max-width:960px;height:auto;aspect-ratio:1672/941;margin:24px auto;border-radius:20px;border:1px solid rgba(148,163,184,.18);background:#050B18}
.err{font-size:clamp(64px,14vw,120px);font-weight:800;letter-spacing:-.05em;line-height:1;color:transparent;-webkit-text-stroke:2px #14F1D9;margin:8px 0 0}
.search{display:flex;gap:10px;margin:14px 0 4px;flex-wrap:wrap}
.search input{flex:1 1 260px;padding:13px 16px;border-radius:12px;border:1px solid rgba(148,163,184,.22);background:rgba(148,163,184,.06);color:#F1F5F9;font-size:16px;font-family:inherit}
.search input:focus{outline:none;border-color:#14F1D9}
.search button{padding:13px 22px;border-radius:12px;border:0;background:#14F1D9;color:#04211F;font-weight:800;font-size:16px;font-family:inherit;cursor:pointer}
</style>
</head>
<body>
<header class="topbar">
  <div class="wrap topbar-inner">
    <a class="brand" href="${prefix || ""}/">
      <img src="/logo-44.png" srcset="/logo-44@2x.png 2x" alt="" width="44" height="44" />
      <span>Float <span class="brand-accent">Radio</span></span>
    </a>
    <div class="head-right">
      <a class="lang" href="${isEn ? "/404.html?lang=ru" : "/404.html?lang=en"}"
         hreflang="${isEn ? "ru" : "en"}"
         data-lang-switch="${isEn ? "ru" : "en"}">${isEn ? "RU" : "EN"}</a>
      <a class="btn-open" href="/?lang=${isEn ? "en" : "ru"}" data-player-btn>${esc(isEn ? T.openPlayerEn : T.openPlayer)}</a>
    </div>
  </div>
</header>

<main class="wrap">
  <img class="error-art" src="/seo-assets/error-radio.jpg" width="1672" height="941" alt="" fetchpriority="high" decoding="async" />
  <div class="err">404</div>
${ruBlock}
${enBlock}
</main>

<footer class="site">
  <div class="wrap">
    <span data-footer-text>${esc(isEn ? T.footerEn : T.footer)}</span>
    <span><a href="${prefix || ""}/" data-home-link>${esc(isEn ? T.homeEn : T.home)}</a></span>
  </div>
</footer>
${langSwitch}
</body>
</html>
`;
}

/* ─────────────────────── main ─────────────────────── */

function main() {
  if (!existsSync(CACHE)) {
    console.log("· нет seo/stations.json — страницы станций не генерирую");
    return;
  }

  const data = JSON.parse(readFileSync(CACHE, "utf8"));
  const all = loadStations();

  // страны: код → русское и английское название
  for (const s of all) {
    const cc = String(s.countrycode || "").toLowerCase();
    if (!cc) continue;
    if (!CC_EN[cc]) CC_EN[cc] = s.country || "";
    if (s.country) {
      if (!(s.country in RU_NAME)) RU_NAME[s.country] = s.country;
    }
  }
  try {
    const texts = JSON.parse(readFileSync("seo/texts.json", "utf8"));
    for (const [cc, info] of Object.entries(texts.countries || {})) {
      if (info?.nameRu) CC_RU[cc] = info.nameRu;
      if (info?.nameRu && info?.nameEn) RU_NAME[info.nameEn] = info.nameRu;
      // genitive не нужен, но nameEn в texts.json отсутствует — берём из кэша
    }
  } catch { /* необязательно */ }
  // RU_NAME по коду: если код известен, но английского имени нет — добираем из кэша
  for (const [cc, ru] of Object.entries(CC_RU)) {
    const en = CC_EN[cc];
    if (en && !RU_NAME[en]) RU_NAME[en] = ru;
  }

  /* ── карта слагов: id8 + имя, с защитой от коллизий ── */
  const sorted = [...all].sort((a, b) => (b.votes || 0) - (a.votes || 0));
  const slugs = buildStationSlugs(all);

  /* ── индексы для похожих станций ── */
  const byGenre = new Map();
  const byCountry = new Map();
  for (const s of sorted) {
    const g = (publicTags(s)[0] || "").toLowerCase();
    if (g) {
      if (!byGenre.has(g)) byGenre.set(g, []);
      byGenre.get(g).push(s);
    }
    const cc = String(s.countrycode || "").toLowerCase();
    if (cc) {
      if (!byCountry.has(cc)) byCountry.set(cc, []);
      byCountry.get(cc).push(s);
    }
  }

  const pickRelated = (s) => {
    const g = (publicTags(s)[0] || "").toLowerCase();
    const cc = String(s.countrycode || "").toLowerCase();
    const pool = [];
    const seen = new Set([s.stationuuid]);
    const add = (list) => {
      for (const x of list || []) {
        if (seen.has(x.stationuuid)) continue;
        seen.add(x.stationuuid);
        pool.push(x);
        if (pool.length >= TARGET_MIN) return;
      }
    };
    add(byGenre.get(g));
    add(byCountry.get(cc));
    add(sorted);
    return pool.slice(0, TARGET_MIN);
  };

  /* ── чистим прошлые сборки, чтобы не оставались страницы станций,
        которых уже нет в каталоге (иначе в папке копится мусор) ── */
  for (const dir of [OUT_RU, OUT_EN]) {
    if (!existsSync(dir)) continue;
    for (const entry of readdirSync(dir)) {
      rmSync(path.join(dir, entry), { recursive: true, force: true });
    }
  }

  /* ── пишем страницы ── */
  let ru = 0;
  let en = 0;
  for (const s of sorted) {
    if (!isHttps(s.url_resolved) && !isHttps(s.url)) continue;
    const slug = slugs.get(s.stationuuid);
    const related = pickRelated(s);

    for (const T of [RU, EN]) {
      const dir = path.join(T.lang === "en" ? OUT_EN : OUT_RU, slug);
      mkdirSync(dir, { recursive: true });
      writeFileSync(path.join(dir, "index.html"), renderStation(s, slugs, related, T), "utf8");
      if (T.lang === "en") en++;
      else ru++;
    }
  }

  /* ── карта слагов для клиента ── */
  const map = {};
  for (const [uuid, slug] of slugs) map[uuid.slice(0, 8)] = slug;
  mkdirSync("public", { recursive: true });
  writeFileSync(MAP_FILE, JSON.stringify(map), "utf8");

  /* ── 404 на обоих языках ── */
  // public/404.html — единственный файл, который Cloudflare Pages отдаёт на
  // любой несуществующий адрес (и на /station/…, и на /en/…). Внутри него две
  // версии текста, нужная включается по адресу или по выбранному языку.
  writeFileSync("public/404.html", render404(RU), "utf8");

  // Английская версия отдельным файлом — для прямых ссылок и для «своего»
  // 404.html внутри /en/ (Cloudflare берёт ближайший по пути).
  mkdirSync("public/en", { recursive: true });
  writeFileSync("public/en/404.html", render404(EN), "utf8");
  // Старая папка /en/404/ больше НЕ создаётся: Cloudflare отдавал её как
  // application/octet-stream (файл без расширения), и браузер скачивал HTML
  // вместо того, чтобы показать страницу. Если папка осталась от прошлой
  // сборки — убираем, иначе она снова «всплывёт».
  try {
    rmSync("public/en/404", { recursive: true, force: true });
  } catch {
    /* нечего удалять */
  }

  console.log(`station pages: ru=${ru}, en=${en}; slug map=${Object.keys(map).length}; 404 ru+en`);
}

main();
