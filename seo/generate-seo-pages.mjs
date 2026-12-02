// Генератор эталонных SEO-страниц для float-radio.com (3 эталонные страницы)
// Запуск: node seo/generate-seo-pages.mjs
// Обновляет ТОЛЬКО:
//   1. public/genre/jazz/index.html
//   2. public/country/de/index.html
//   3. public/station/somafm-groove-salad-128k-mp3-960cf833/index.html
import { readFileSync, writeFileSync, mkdirSync, copyFileSync, existsSync } from "node:fs";
import path from "node:path";

const SITE = "https://float-radio.com";
const API_MIRRORS = [
  "https://de1.api.radio-browser.info/json",
  "https://de2.api.radio-browser.info/json",
  "https://all.api.radio-browser.info/json",
];
const UA = { "User-Agent": "FloatRadio-SEO/1.0 (contact: admin@float-radio.com)" };

const texts = JSON.parse(readFileSync("seo/texts.json", "utf8"));

// Копируем нужные изображения из src/assets/images в public/seo-assets/ для статических HTML
const ASSET_COPIES = {
  "hero-radio.jpg": "src/assets/images/hero_radio_listener_1795785327290.jpg",
  "card-jazz.jpg": "src/assets/images/card_jazz_lounge_1795785330353.jpg",
  "card-electronic.jpg": "src/assets/images/card_electronic_dreams_1795785330282.jpg",
  "card-chillout.jpg": "src/assets/images/card_chill_zone_1795785329864.jpg",
  "card-ambient.jpg": "src/assets/images/card_ambient_space_1795788236110.jpg",
  "card-blues.jpg": "src/assets/images/card_midnight_blues_1795788238093.jpg",
  "card-soul.jpg": "src/assets/images/card_funk_groove_1795788238938.jpg",
  "card-rock.jpg": "src/assets/images/card_rock_vibes_1795785327885.jpg",
  "card-pop.jpg": "src/assets/images/card_pop_hits_1795788237347.jpg",
  "card-house.jpg": "src/assets/images/card_deep_house_1795788237105.jpg",
  "card-classical.jpg": "src/assets/images/card_classic_symphony_1795788237693.jpg",
  "card-lofi.jpg": "src/assets/images/card_lofi_beats_1795788235248.jpg",
};

mkdirSync("public/seo-assets", { recursive: true });
for (const [destName, srcPath] of Object.entries(ASSET_COPIES)) {
  if (existsSync(srcPath)) {
    copyFileSync(srcPath, path.join("public/seo-assets", destName));
  }
}

const TAG_RU = {
  "rock": "Рок", "classic rock": "Классический рок", "alternative rock": "Альт-рок", "indie rock": "Инди-рок",
  "pop": "Поп", "jazz": "Джаз", "smooth jazz": "Смус-джаз", "smoothjazz": "Смус-джаз", "swing": "Свинг",
  "big band": "Биг-бэнд", "instrumental": "Инструментал", "electronic": "Электроника", "electro": "Электро",
  "dance": "Танцевальная", "house": "Хаус", "techno": "Техно", "trance": "Транс", "chillout": "Чилаут",
  "ambient": "Эмбиент", "downtempo": "Даунтемпо", "lounge": "Лаунж", "groove": "Грув", "sleep": "Для сна",
  "oldies": "Ретро", "70s": "70-е", "80s": "80-е", "90s": "90-е", "news": "Новости", "culture": "Культура",
  "classical": "Классика", "blues": "Блюз", "soul": "Соул", "funk": "Фанк", "easy listening": "Лёгкая музыка",
  "hits": "Хиты", "variety": "Разное", "space": "Спейс", "chill": "Чилл", "psybient": "Псайбиент",
};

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

async function apiGet(endpoint, timeoutMs = 6000) {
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
    if (/^\d{4}$/.test(t) || t === "hd" || t === "walm" || t === "srg ssr" || t === "public service") continue;
    const label = TAG_RU[t] || (t.length <= 20 ? t.charAt(0).toUpperCase() + t.slice(1) : "");
    if (label && !out.includes(label)) out.push(label);
    if (out.length >= 2) break;
  }
  return out;
}

function normalizeStationKey(name) {
  return String(name || "")
    .toLowerCase()
    .replace(/\([^)]*\)/g, "")
    .replace(/\b(opus|aac|mp3|flac|hd|hq|128k|192k|256k|320k|64k|32k|midfi|hifi)\b/gi, "")
    .replace(/[^a-zа-я0-9]+/gi, " ")
    .trim();
}

function cleanStationTitle(name) {
  const raw = String(name || "Радиостанция").trim();
  const dashIdx = raw.indexOf(" - ");
  if (raw.length > 56 && dashIdx > 8 && dashIdx < 48) {
    return raw.slice(0, dashIdx).trim();
  }
  return raw;
}

function isSpamStation(s, allowedKeywords = []) {
  const nameLower = String(s.name || "").toLowerCase();
  const rawTags = String(s.tags || "").toLowerCase();
  const tagsArr = rawTags.split(",").map((t) => t.trim()).filter(Boolean);

  if (tagsArr.length > 26) return true;
  const bannedWords = ["christmas", "xmas", "holiday", "advent", "noël", "weihnacht", "anime"];
  for (const w of bannedWords) {
    if (!allowedKeywords.includes(w) && (nameLower.includes(w) || tagsArr.some((t) => t.includes(w)))) {
      return true;
    }
  }
  return false;
}

function hasExactTag(s, targetTags) {
  const tagsArr = String(s.tags || "")
    .toLowerCase()
    .split(",")
    .map((t) => t.trim())
    .filter(Boolean);
  return tagsArr.some((t) => targetTags.includes(t));
}

function dedupeStations(list, limit = 10) {
  const out = [];
  const seenKeys = new Set();
  const seenUuids = new Set();
  for (const s of list) {
    if (!s || !isHttps(s.url_resolved) || seenUuids.has(s.stationuuid)) continue;
    const key = normalizeStationKey(s.name);
    if (key && seenKeys.has(key)) continue;
    seenUuids.add(s.stationuuid);
    if (key) seenKeys.add(key);
    out.push(s);
    if (out.length >= limit) break;
  }
  return out;
}

const CURATED_JAZZ_FALLBACK = [
  {
    stationuuid: "766a0b33-3936-458b-ab92-db8500dccaf9",
    name: "Radio Swiss Jazz",
    url_resolved: "https://stream.srg-ssr.ch/m/rsj/mp3_128",
    favicon: "https://www.radioswissjazz.ch/static/img/meta/rsj_social_share_1200x630.png",
    tags: "jazz,swing,blues,soul",
    countrycode: "CH",
    bitrate: 128,
    codec: "MP3",
  },
  {
    stationuuid: "fip-jazz",
    name: "FIP Jazz",
    url_resolved: "https://icecast.radiofrance.fr/fipjazz-midfi.mp3",
    favicon: "https://www.radiofrance.fr/sites/default/files/styles/square_600/public/2022-03/fip-carre.png",
    tags: "jazz,fusion,bop",
    countrycode: "FR",
    bitrate: 128,
    codec: "MP3",
  },
  {
    stationuuid: "0eb3dbcf-05f7-480e-83f4-7718102a4820",
    name: "SmoothJazz.com Global",
    url_resolved: "https://smoothjazz.cdnstream1.com/2585_128.mp3",
    favicon: "https://www.smoothjazz.com/favicon.ico",
    tags: "smooth jazz,jazz",
    countrycode: "US",
    bitrate: 128,
    codec: "MP3",
  },
  {
    stationuuid: "960c7c81-0601-11e8-ae97-52543be04c81",
    name: "SomaFM Secret Agent",
    url_resolved: "https://ice5.somafm.com/secretagent-128-mp3",
    favicon: "https://somafm.com/img3/secretagent-400.jpg",
    tags: "jazz,lounge,downtempo",
    countrycode: "US",
    bitrate: 128,
    codec: "MP3",
  },
];

const CURATED_AMBIENT_FALLBACK = [
  {
    stationuuid: "960cf833-0601-11e8-ae97-52543be04c81",
    name: "SomaFM Groove Salad",
    url_resolved: "https://ice5.somafm.com/groovesalad-128-mp3",
    favicon: "https://somafm.com/img3/groovesalad-400.jpg",
    tags: "ambient,chillout,downtempo",
    countrycode: "US",
    bitrate: 128,
    codec: "MP3",
  },
  {
    stationuuid: "960e3746-0601-11e8-ae97-52543be04c81",
    name: "SomaFM Drone Zone",
    url_resolved: "https://ice5.somafm.com/dronezone-128-mp3",
    favicon: "https://somafm.com/img3/dronezone-400.jpg",
    tags: "ambient,space",
    countrycode: "US",
    bitrate: 128,
    codec: "MP3",
  },
  {
    stationuuid: "ambient-sleeping-pill",
    name: "Ambient Sleeping Pill",
    url_resolved: "https://radio.stereoscenic.com/asp-h",
    favicon: "",
    tags: "ambient,sleep,downtempo",
    countrycode: "US",
    bitrate: 256,
    codec: "MP3",
  },
  {
    stationuuid: "radioparadise-mellow",
    name: "Radio Paradise (Mellow Mix)",
    url_resolved: "https://stream.radioparadise.com/mellow-320",
    favicon: "https://radioparadise.com/graphics/rp_logo_300.png",
    tags: "chillout,ambient,eclectic",
    countrycode: "US",
    bitrate: 320,
    codec: "MP3",
  },
];

const SHARED_CSS = `
  :root {
    --bg: #050B18;
    --surface: #0A152B;
    --surface2: #10203F;
    --card-hover: #14284E;
    --line: rgba(148, 163, 184, 0.16);
    --text: #F1F5F9;
    --dim: #94A3B8;
    --primary: #00E5CC;
    --primary-ink: #041218;
    --primary-soft: rgba(0, 229, 204, 0.12);
    --primary-line: rgba(0, 229, 204, 0.36);
    --primary-glow: rgba(0, 229, 204, 0.28);
  }
  * { box-sizing: border-box; }
  html, body {
    margin: 0;
    padding: 0;
    background: var(--bg);
    color: var(--text);
    font-family: "Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif;
    line-height: 1.6;
    -webkit-font-smoothing: antialiased;
  }
  a { color: var(--primary); text-decoration: none; }
  a:hover { text-decoration: underline; }
  .ocean-bg {
    min-height: 100vh;
    display: flex;
    flex-direction: column;
    background:
      radial-gradient(circle at 12% 0%, rgba(0, 229, 204, 0.08), transparent 42%),
      radial-gradient(circle at 88% 12%, rgba(56, 189, 248, 0.08), transparent 44%),
      var(--bg);
  }
  .wrap { max-width: 1080px; margin: 0 auto; padding: 0 20px; width: 100%; }

  /* Header matching main SPA */
  header.topbar {
    position: sticky;
    top: 0;
    z-index: 30;
    border-bottom: 1px solid var(--line);
    background: rgba(5, 11, 24, 0.88);
    backdrop-filter: blur(14px);
  }
  .topbar-inner {
    height: 62px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 14px;
  }
  .brand {
    display: inline-flex;
    align-items: center;
    gap: 10px;
    font-size: 19px;
    font-weight: 800;
    letter-spacing: -0.02em;
    color: #FFFFFF;
    text-decoration: none;
  }
  .brand:hover { text-decoration: none; }
  .brand-mark {
    width: 36px;
    height: 36px;
    border-radius: 11px;
    background: var(--surface2);
    border: 1px solid var(--line);
    display: inline-flex;
    align-items: center;
    justify-content: center;
    box-shadow: 0 4px 12px rgba(0, 0, 0, 0.25);
  }
  .brand-accent { color: var(--primary); }
  .btn-open {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    padding: 9px 18px;
    border-radius: 999px;
    background: var(--primary);
    color: var(--primary-ink);
    font-weight: 800;
    font-size: 13px;
    text-decoration: none;
    box-shadow: 0 0 22px var(--primary-glow);
    transition: transform 0.15s ease, filter 0.15s ease;
    white-space: nowrap;
  }
  .btn-open:hover { text-decoration: none; filter: brightness(1.08); transform: translateY(-1px); }

  main { flex: 1; padding: 22px 0 54px; }

  /* Breadcrumbs */
  .breadcrumbs {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px;
    font-size: 13px;
    color: var(--dim);
    margin-bottom: 18px;
  }
  .breadcrumbs a { color: var(--dim); transition: color 0.15s; }
  .breadcrumbs a:hover { color: var(--primary); text-decoration: none; }
  .breadcrumbs .sep { opacity: 0.45; }
  .breadcrumbs .cur { color: var(--text); font-weight: 600; }

  /* Hero Card with background artwork */
  .hero-card {
    position: relative;
    overflow: hidden;
    border-radius: 22px;
    border: 1px solid var(--line);
    background: #061024;
    padding: 30px 28px;
    margin-bottom: 26px;
    box-shadow: 0 24px 54px rgba(0, 0, 0, 0.45);
    min-height: 230px;
    display: flex;
    align-items: center;
  }
  .hero-art {
    position: absolute;
    right: 0;
    top: 0;
    width: 62%;
    height: 100%;
    object-fit: cover;
    object-position: center;
    opacity: 0.72;
    pointer-events: none;
  }
  .hero-mask {
    position: absolute;
    inset: 0;
    background:
      linear-gradient(90deg, #050C1B 0%, rgba(6, 16, 36, 0.94) 44%, rgba(6, 16, 36, 0.55) 78%, rgba(6, 16, 36, 0.25) 100%),
      linear-gradient(180deg, rgba(5, 11, 24, 0.25) 0%, transparent 45%, rgba(5, 11, 24, 0.72) 100%);
    pointer-events: none;
  }
  .hero-content {
    position: relative;
    z-index: 2;
    max-width: 650px;
  }
  .eyebrow {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 4px 12px;
    border-radius: 999px;
    background: var(--primary-soft);
    border: 1px solid var(--primary-line);
    color: var(--primary);
    font-size: 12px;
    font-weight: 700;
    margin-bottom: 12px;
    backdrop-filter: blur(8px);
  }
  h1 {
    margin: 0 0 10px;
    font-size: clamp(28px, 4.2vw, 40px);
    line-height: 1.15;
    font-weight: 800;
    letter-spacing: -0.025em;
    color: #FFFFFF;
  }
  .subtitle {
    margin: 0;
    color: #CBD5E1;
    font-size: 15.5px;
    line-height: 1.55;
  }
  .hero-badges {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    margin-top: 16px;
  }
  .hero-badge {
    padding: 5px 11px;
    border-radius: 999px;
    background: rgba(16, 32, 63, 0.85);
    border: 1px solid rgba(255, 255, 255, 0.12);
    font-size: 12px;
    font-weight: 600;
    color: #E2E8F0;
  }
  .hero-actions {
    margin-top: 20px;
    display: flex;
    flex-wrap: wrap;
    gap: 10px;
    align-items: center;
  }
  .btn-play-hero {
    display: inline-flex;
    align-items: center;
    gap: 9px;
    padding: 12px 24px;
    border-radius: 999px;
    background: var(--primary);
    color: var(--primary-ink);
    font-weight: 800;
    font-size: 15px;
    text-decoration: none;
    box-shadow: 0 0 28px var(--primary-glow);
    transition: transform 0.15s ease, filter 0.15s ease;
  }
  .btn-play-hero:hover { text-decoration: none; filter: brightness(1.08); transform: translateY(-1px); }
  .btn-secondary {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 10px 16px;
    border-radius: 999px;
    background: rgba(16, 32, 63, 0.88);
    border: 1px solid var(--line);
    color: var(--text);
    font-size: 13px;
    font-weight: 600;
    text-decoration: none;
  }
  .btn-secondary:hover { border-color: var(--primary-line); color: var(--primary); text-decoration: none; }

  /* Station Cards Grid */
  .section-head {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 12px;
    margin-bottom: 16px;
  }
  h2 {
    margin: 0;
    font-size: 21px;
    font-weight: 800;
    letter-spacing: -0.015em;
    color: #FFFFFF;
  }
  .section-hint {
    font-size: 12.5px;
    color: var(--dim);
    font-weight: 600;
  }
  .cards-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(295px, 1fr));
    gap: 14px;
    margin-bottom: 26px;
  }
  .st-card {
    background: var(--surface);
    border: 1px solid var(--line);
    border-radius: 18px;
    padding: 16px;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    gap: 14px;
    transition: transform 0.16s ease, border-color 0.16s ease, background 0.16s ease;
  }
  .st-card:hover {
    border-color: var(--primary-line);
    background: #0D1B36;
    transform: translateY(-2px);
  }
  .st-top {
    display: flex;
    align-items: center;
    gap: 12px;
    min-width: 0;
  }
  .st-logo-wrap {
    width: 52px;
    height: 52px;
    border-radius: 13px;
    background: var(--surface2);
    border: 1px solid var(--line);
    overflow: hidden;
    flex-shrink: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    position: relative;
  }
  .st-logo {
    width: 100%;
    height: 100%;
    object-fit: cover;
    display: block;
  }
  .st-fallback {
    width: 100%;
    height: 100%;
    display: flex;
    align-items: center;
    justify-content: center;
    font-weight: 800;
    font-size: 16px;
    color: var(--primary);
    background: linear-gradient(135deg, rgba(0, 229, 204, 0.16), rgba(56, 189, 248, 0.14));
  }
  .st-title-col {
    min-width: 0;
    flex: 1;
  }
  .st-title {
    margin: 0;
    font-size: 15.5px;
    font-weight: 700;
    line-height: 1.3;
    color: #FFFFFF;
    display: -webkit-box;
    -webkit-line-clamp: 2;
    -webkit-box-orient: vertical;
    overflow: hidden;
  }
  .st-title a { color: #FFFFFF; }
  .st-title a:hover { color: var(--primary); text-decoration: none; }
  .st-country {
    margin-top: 3px;
    font-size: 12.5px;
    color: var(--dim);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .st-tags {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px;
  }
  .tag-pill {
    padding: 3px 9px;
    border-radius: 999px;
    background: var(--surface2);
    border: 1px solid var(--line);
    font-size: 11.5px;
    font-weight: 600;
    color: #CBD5E1;
  }
  .tag-bitrate {
    margin-left: auto;
    padding: 3px 9px;
    border-radius: 999px;
    background: var(--primary-soft);
    border: 1px solid var(--primary-line);
    font-size: 11.5px;
    font-weight: 700;
    color: var(--primary);
    font-variant-numeric: tabular-nums;
  }
  .btn-card-play {
    width: 100%;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    padding: 10px 14px;
    border-radius: 12px;
    background: var(--primary);
    color: var(--primary-ink);
    font-weight: 800;
    font-size: 13.5px;
    text-decoration: none;
    transition: filter 0.15s ease;
  }
  .btn-card-play:hover { text-decoration: none; filter: brightness(1.08); }

  /* Content Blocks */
  section.block {
    background: var(--surface);
    border: 1px solid var(--line);
    border-radius: 20px;
    padding: 24px 26px;
    margin-bottom: 22px;
  }
  section.block h2 { margin-bottom: 14px; }
  .prose p {
    margin: 0 0 13px;
    color: #CBD5E1;
    font-size: 15.5px;
    line-height: 1.75;
  }
  .prose p:last-child { margin-bottom: 0; }

  /* FAQ */
  .faq-list { display: grid; gap: 10px; }
  .faq-item {
    border: 1px solid var(--line);
    border-radius: 14px;
    background: var(--surface2);
    padding: 15px 18px;
  }
  .faq-q { margin: 0 0 6px; font-size: 15px; font-weight: 700; color: #FFFFFF; }
  .faq-a { margin: 0; font-size: 14px; color: #CBD5E1; line-height: 1.62; }

  /* Bottom Internal Links */
  .genre-cards-3 {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(210px, 1fr));
    gap: 12px;
    margin-bottom: 18px;
  }
  .g-card {
    position: relative;
    overflow: hidden;
    border-radius: 16px;
    border: 1px solid var(--line);
    min-height: 92px;
    padding: 16px;
    display: flex;
    flex-direction: column;
    justify-content: flex-end;
    background: var(--surface2);
    text-decoration: none;
    transition: border-color 0.15s ease, transform 0.15s ease;
  }
  .g-card:hover { border-color: var(--primary-line); transform: translateY(-2px); text-decoration: none; }
  .g-card img {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    object-fit: cover;
    opacity: 0.42;
  }
  .g-card-mask {
    position: absolute;
    inset: 0;
    background: linear-gradient(180deg, rgba(5, 11, 24, 0.25) 0%, rgba(5, 11, 24, 0.92) 100%);
  }
  .g-card-body { position: relative; z-index: 2; }
  .g-card-title { font-size: 15.5px; font-weight: 800; color: #FFFFFF; display: block; }
  .g-card-sub { font-size: 12px; color: var(--primary); font-weight: 600; }

  .links-sub {
    font-size: 12px;
    text-transform: uppercase;
    letter-spacing: 0.06em;
    color: var(--dim);
    font-weight: 700;
    margin: 0 0 10px;
  }
  .links-row { display: flex; flex-wrap: wrap; gap: 10px; }
  .country-link {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    padding: 9px 15px;
    border-radius: 12px;
    background: var(--surface2);
    border: 1px solid var(--line);
    color: var(--text);
    font-size: 13.5px;
    font-weight: 600;
    text-decoration: none;
  }
  .country-link:hover { border-color: var(--primary-line); color: var(--primary); text-decoration: none; }

  footer { border-top: 1px solid var(--line); padding: 22px 0; font-size: 13px; color: var(--dim); }
  .footer-inner { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 12px; }

  @media (max-width: 640px) {
    .hero-card { padding: 22px 18px; min-height: 200px; }
    .hero-art { width: 100%; opacity: 0.38; }
    .hero-mask { background: linear-gradient(180deg, rgba(5, 11, 24, 0.78) 0%, rgba(5, 11, 24, 0.94) 100%); }
    section.block { padding: 18px 16px; }
    .cards-grid { grid-template-columns: 1fr; }
    .section-head { flex-direction: column; align-items: flex-start; gap: 4px; }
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

function renderStationCardsGrid(stations, stationLinkMap = {}) {
  return `<div class="cards-grid">
    ${stations
      .map((s) => {
        const displayTitle = cleanStationTitle(s.name);
        const cc = (s.countrycode || "").toLowerCase();
        const countryRu = texts.countries[cc]?.nameRu || s.country || "Мир";
        const tags = translateTags(s.tags);
        const bitrateLabel = Number(s.bitrate) > 0 ? `${s.bitrate} kbps · ${(s.codec || "MP3").toUpperCase()}` : `${(s.codec || "MP3").toUpperCase()} · HTTPS`;
        const initials = displayTitle.replace(/[^A-Za-zА-Яа-я0-9]/g, "").slice(0, 2).toUpperCase() || "FM";
        const fav = isHttps(s.favicon) ? s.favicon.trim() : "";
        const logoHtml = fav
          ? `<img class="st-logo" src="${esc(fav)}" alt="${esc(displayTitle)}" loading="lazy" referrerpolicy="no-referrer" onerror="this.style.display='none';this.nextElementSibling.style.display='flex';" /><div class="st-fallback" style="display:none">${esc(initials)}</div>`
          : `<div class="st-fallback">${esc(initials)}</div>`;
        const pagePath = stationLinkMap[s.stationuuid];
        const titleHtml = pagePath
          ? `<a href="${esc(pagePath)}">${esc(displayTitle)}</a>`
          : esc(displayTitle);

        return `<article class="st-card">
          <div>
            <div class="st-top">
              <div class="st-logo-wrap">${logoHtml}</div>
              <div class="st-title-col">
                <h3 class="st-title">${titleHtml}</h3>
                <div class="st-country">${getFlag(cc)} ${esc(countryRu)}</div>
              </div>
            </div>
            <div class="st-tags" style="margin-top:12px;">
              ${tags.map((t) => `<span class="tag-pill">${esc(t)}</span>`).join("")}
              <span class="tag-bitrate">${esc(bitrateLabel)}</span>
            </div>
          </div>
          <a class="btn-card-play" href="/?play=${encodeURIComponent(s.stationuuid)}">▶ Слушать</a>
        </article>`;
      })
      .join("\n    ")}
  </div>`;
}

function renderGenreCards3(genreItems) {
  return `<div class="genre-cards-3">
    ${genreItems
      .map(
        (g) => `<a class="g-card" href="/genre/${encodeURIComponent(g.slug)}/">
      <img src="${esc(g.img)}" alt="${esc(g.label)}" loading="lazy" />
      <div class="g-card-mask"></div>
      <div class="g-card-body">
        <span class="g-card-title">${esc(g.label)}</span>
        <span class="g-card-sub">Слушать онлайн →</span>
      </div>
    </a>`
      )
      .join("\n    ")}
  </div>`;
}

function renderFaqSection(faqItems) {
  return `<section class="block">
    <h2>Частые вопросы</h2>
    <div class="faq-list">
      ${faqItems
        .map(
          (f) => `<div class="faq-item">
        <h3 class="faq-q">${esc(f.q)}</h3>
        <p class="faq-a">${esc(f.a)}</p>
      </div>`
        )
        .join("\n      ")}
    </div>
  </section>`;
}

function renderPage({ title, description, canonical, breadcrumbs, hero, mainHtml, jsonLdList }) {
  const crumbsHtml = breadcrumbs
    .map((b, i) =>
      i === breadcrumbs.length - 1
        ? `<span class="cur">${esc(b.name)}</span>`
        : `<a href="${esc(b.path)}">${esc(b.name)}</a><span class="sep" aria-hidden="true">/</span>`
    )
    .join("\n          ");

  const jsonLdHtml = jsonLdList
    .map((obj) => `<script type="application/ld+json">${escJson(obj)}</script>`)
    .join("\n    ");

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
    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
    <link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap" rel="stylesheet" />
    ${jsonLdHtml}
    <style>${SHARED_CSS}</style>${METRIKA_HEAD}
  </head>
  <body>
    ${METRIKA_BODY}
    <div class="ocean-bg">
      <header class="topbar">
        <div class="wrap topbar-inner">
          <a class="brand" href="/">
            <span class="brand-mark" aria-hidden="true">
              <svg viewBox="0 0 36 24" fill="none" width="22" height="15">
                <path d="M2 15C6.5 15 8.5 7 14 7C19.5 7 21.5 17 27 17C30.2 17 32.5 14.5 34 12" stroke="#00E5CC" stroke-width="2.8" stroke-linecap="round"/>
                <path d="M2 10.5C6.5 10.5 9.5 4 15.5 4C21.5 4 23.5 13 29 13C31.5 13 33 11.5 34 10" stroke="#38BDF8" stroke-opacity="0.82" stroke-width="2" stroke-linecap="round"/>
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

        <section class="hero-card">
          ${hero.image ? `<img class="hero-art" src="${esc(hero.image)}" alt="${esc(hero.h1)}" />` : ""}
          <div class="hero-mask"></div>
          <div class="hero-content">
            ${hero.eyebrow ? `<div class="eyebrow">${esc(hero.eyebrow)}</div>` : ""}
            <h1>${esc(hero.h1)}</h1>
            <p class="subtitle">${esc(hero.subtitle)}</p>
            ${hero.badges ? `<div class="hero-badges">${hero.badges.map((b) => `<span class="hero-badge">${esc(b)}</span>`).join("")}</div>` : ""}
            ${hero.actionsHtml || ""}
          </div>
        </section>

        ${mainHtml}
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

function writeOut(relDir, html) {
  const dir = path.join("public", relDir);
  mkdirSync(dir, { recursive: true });
  writeFileSync(path.join(dir, "index.html"), html, "utf8");
}

// ---------------------------------------------------------------------------
// 1. Эталон Жанра: public/genre/jazz/index.html
// ---------------------------------------------------------------------------
async function buildJazzReference() {
  const gInfo = texts.genres.jazz;
  let jazzCandidates = [];
  try {
    const [byJazz, bySmooth] = await Promise.all([
      apiGet("/stations/bytag/jazz?hidebroken=true&order=votes&reverse=true&limit=40"),
      apiGet("/stations/bytag/smooth%20jazz?hidebroken=true&order=votes&reverse=true&limit=20"),
    ]);
    const combined = [...byJazz, ...bySmooth].filter(
      (s) =>
        isHttps(s.url_resolved) &&
        hasExactTag(s, ["jazz", "smooth jazz", "smoothjazz", "vocal jazz", "acid jazz"]) &&
        !isSpamStation(s)
    );
    jazzCandidates = combined;
  } catch {
    jazzCandidates = [];
  }

  // Объединяем с проверенными джаз-станциями (Radio Swiss Jazz, FIP Jazz, SmoothJazz.com, SomaFM Secret Agent)
  const merged = dedupeStations([...CURATED_JAZZ_FALLBACK.slice(0, 2), ...jazzCandidates, ...CURATED_JAZZ_FALLBACK], 10);
  const canonical = `${SITE}/genre/jazz`;
  const title = "Джаз-радио онлайн — слушать бесплатно | Float Radio";

  const mainHtml = `
    <div class="section-head">
      <h2>Топ-10 джазовых станций</h2>
      <span class="section-hint">Проверенные HTTPS-потоки · Клик запускает плеер</span>
    </div>
    ${renderStationCardsGrid(merged)}

    <section class="block prose">
      <h2>О джазовом радио</h2>
      ${gInfo.paragraphs.map((p) => `<p>${esc(p)}</p>`).join("\n      ")}
    </section>

    ${renderFaqSection(gInfo.faq)}

    <section class="block">
      <h2>Другие жанры</h2>
      ${renderGenreCards3([
        { slug: "blues", label: "Блюз", img: "/seo-assets/card-blues.jpg" },
        { slug: "soul", label: "Соул", img: "/seo-assets/card-soul.jpg" },
        { slug: "chillout", label: "Чилаут", img: "/seo-assets/card-chillout.jpg" },
      ])}
      <p class="links-sub">Радио по странам</p>
      <div class="links-row">
        <a class="country-link" href="/country/ch/">🇨🇭 Швейцария</a>
        <a class="country-link" href="/country/us/">🇺🇸 США</a>
        <a class="country-link" href="/country/fr/">🇫🇷 Франция</a>
      </div>
    </section>
  `;

  const html = renderPage({
    title,
    description: gInfo.description,
    canonical,
    breadcrumbs: [
      { name: "Главная", path: "/" },
      { name: "Жанры", path: "/#genres" },
      { name: "Джаз", path: "/genre/jazz/" },
    ],
    hero: {
      eyebrow: "Жанр · Джаз",
      h1: "Джаз-радио онлайн",
      subtitle: "Свинг, смус-джаз, бибоп, босса-нова и живые импровизации из США, Швейцарии и Франции в прямом эфире.",
      image: "/seo-assets/card-jazz.jpg",
      badges: ["10 проверенных станций", "128–320 кбит/с HTTPS", "Без регистрации"],
    },
    mainHtml,
    jsonLdList: [
      {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Главная", item: `${SITE}/` },
          { "@type": "ListItem", position: 2, name: "Жанры", item: `${SITE}/#genres` },
          { "@type": "ListItem", position: 3, name: "Джаз", item: canonical },
        ],
      },
      {
        "@context": "https://schema.org",
        "@type": "FAQPage",
        mainEntity: gInfo.faq.map((f) => ({
          "@type": "Question",
          name: f.q,
          acceptedAnswer: { "@type": "Answer", text: f.a },
        })),
      },
    ],
  });

  writeOut("genre/jazz", html);
  console.log(`Ref 1/3: public/genre/jazz/index.html (${merged.length} stations)`);
}

// ---------------------------------------------------------------------------
// 2. Эталон Страны: public/country/de/index.html
// ---------------------------------------------------------------------------
async function buildGermanyReference() {
  const cInfo = texts.countries.de;
  let deCandidates = [];
  try {
    const raw = await apiGet("/stations/bycountrycodeexact/DE?hidebroken=true&order=votes&reverse=true&limit=45");
    deCandidates = raw
      .filter((s) => isHttps(s.url_resolved) && !isSpamStation(s))
      .sort((a, b) => (Number(b.bitrate) > 0 ? 1 : 0) - (Number(a.bitrate) > 0 ? 1 : 0));
  } catch {
    deCandidates = [];
  }

  const top10 = dedupeStations(deCandidates, 10);
  const canonical = `${SITE}/country/de`;
  const title = "Радио Германии онлайн — слушать бесплатно | Float Radio";

  const mainHtml = `
    <div class="section-head">
      <h2>Топ-10 радиостанций Германии</h2>
      <span class="section-hint">Лучшие FM и онлайн-потоки Германии по HTTPS</span>
    </div>
    ${renderStationCardsGrid(top10)}

    <section class="block prose">
      <h2>Радиовещание Германии</h2>
      ${cInfo.paragraphs.map((p) => `<p>${esc(p)}</p>`).join("\n      ")}
    </section>

    ${renderFaqSection(cInfo.faq)}

    <section class="block">
      <h2>Популярные жанры</h2>
      ${renderGenreCards3([
        { slug: "electronic", label: "Электроника", img: "/seo-assets/card-electronic.jpg" },
        { slug: "rock", label: "Рок", img: "/seo-assets/card-rock.jpg" },
        { slug: "classical", label: "Классика", img: "/seo-assets/card-classical.jpg" },
      ])}
      <p class="links-sub">Соседние страны</p>
      <div class="links-row">
        <a class="country-link" href="/country/ch/">🇨🇭 Швейцария</a>
        <a class="country-link" href="/country/at/">🇦🇹 Австрия</a>
        <a class="country-link" href="/country/fr/">🇫🇷 Франция</a>
      </div>
    </section>
  `;

  const html = renderPage({
    title,
    description: cInfo.description,
    canonical,
    breadcrumbs: [
      { name: "Главная", path: "/" },
      { name: "Страны", path: "/#countries" },
      { name: "Германия", path: "/country/de/" },
    ],
    hero: {
      eyebrow: "🇩🇪 Германия · Топ-10 эфира",
      h1: "Радио Германии онлайн",
      subtitle: "Общенациональные каналы SWR3 и Deutschlandfunk, немецкий рок, классика и берлинская электроника в прямом эфире.",
      image: "/seo-assets/hero-radio.jpg",
      badges: ["10 лучших станций ФРГ", "Высокий битрейт HTTPS", "Плавающее окно"],
    },
    mainHtml,
    jsonLdList: [
      {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Главная", item: `${SITE}/` },
          { "@type": "ListItem", position: 2, name: "Страны", item: `${SITE}/#countries` },
          { "@type": "ListItem", position: 3, name: "Германия", item: canonical },
        ],
      },
      {
        "@context": "https://schema.org",
        "@type": "FAQPage",
        mainEntity: cInfo.faq.map((f) => ({
          "@type": "Question",
          name: f.q,
          acceptedAnswer: { "@type": "Answer", text: f.a },
        })),
      },
    ],
  });

  writeOut("country/de", html);
  console.log(`Ref 2/3: public/country/de/index.html (${top10.length} stations)`);
}

// ---------------------------------------------------------------------------
// 3. Эталон Станции: public/station/somafm-groove-salad-128k-mp3-960cf833/index.html
// ---------------------------------------------------------------------------
async function buildStationReference() {
  const STATION_UUID = "960cf833-0601-11e8-ae97-52543be04c81";
  const STATION_SLUG = "somafm-groove-salad-128k-mp3-960cf833";

  let station = null;
  let relatedPool = [];
  try {
    const [byUuid, byAmbient, byChill] = await Promise.all([
      apiGet(`/stations/byuuid/${STATION_UUID}`),
      apiGet("/stations/bytag/ambient?hidebroken=true&order=votes&reverse=true&limit=25"),
      apiGet("/stations/bytag/chillout?hidebroken=true&order=votes&reverse=true&limit=25"),
    ]);
    station = byUuid?.[0] || null;
    relatedPool = [...byAmbient, ...byChill].filter(
      (s) =>
        s.stationuuid !== STATION_UUID &&
        isHttps(s.url_resolved) &&
        hasExactTag(s, ["ambient", "chillout", "downtempo", "lounge", "groove", "chill"]) &&
        !isSpamStation(s)
    );
  } catch {
    station = null;
    relatedPool = [];
  }

  if (!station) {
    station = {
      stationuuid: STATION_UUID,
      name: "SomaFM Groove Salad (128k MP3)",
      url_resolved: "https://ice5.somafm.com/groovesalad-128-mp3",
      homepage: "https://somafm.com/groovesalad/",
      favicon: "https://somafm.com/img3/groovesalad-400.jpg",
      tags: "ambient,chillout,downtempo,groove,lounge",
      countrycode: "US",
      bitrate: 128,
      codec: "MP3",
      votes: 980,
      clickcount: 4500,
    };
  }

  const relatedTop10 = dedupeStations([...CURATED_AMBIENT_FALLBACK.slice(1), ...relatedPool], 10);
  const canonical = `${SITE}/station/${STATION_SLUG}`;
  const title = "SomaFM Groove Salad — слушать онлайн | Float Radio";
  const description =
    "Слушайте SomaFM Groove Salad онлайн бесплатно в прямом эфире: эмбиент, даунтемпо и чилаут 128 кбит/с без рекламы в плавающем плеере Float Radio.";

  const stationProse = [
    "SomaFM Groove Salad — одна из самых знаменитых и любимых некоммерческих интернет-радиостанций мира, вещающая из Сан-Франциско с 2000 года. В её круглосуточном эфире органично сплетаются мягкие эмбиент-грувы, даунтемпо, атмосферный трип-хоп и утончённый чилаут без коммерческой рекламы и навязчивых голосовых вставок.",
    "Музыкальную программу вручную курирует основатель SomaFM Расти Ходж: каждый трек выверен по динамике, чтобы сохранять уютный и сбалансированный темп. Станция стала культовым саундтреком для программирования, дизайна, чтения, вечернего отдыха и спокойных ночных поездок по городу.",
    "На Float Radio поток SomaFM Groove Salad работает по защищённому протоколу HTTPS в стабильном качестве 128 кбит/с (MP3) с мгновенным отображением названия текущего трека и исполнителя. Нажмите кнопку «Слушать онлайн» выше, чтобы запустить эфир в плеере или закрепить его в компактном плавающем окне поверх любых открытых приложений и вкладок."
  ];

  const stationFaq = [
    {
      q: "Какая музыка играет на SomaFM Groove Salad?",
      a: "В ротации звучит гармоничный микс из даунтемпо, эмбиента, мягкого электро-грува и чилаута, идеально подходящий для концентрации и релаксации.",
    },
    {
      q: "Есть ли реклама на SomaFM Groove Salad?",
      a: "Нет, это независимая слушательская радиостанция без коммерческих рекламных блоков — в эфире звучит почти непрерывный музыкальный поток.",
    },
    {
      q: "Как открыть SomaFM Groove Salad в плавающем окне поверх экрана?",
      a: "Нажмите кнопку «Слушать онлайн», а затем в шапке веб-плеера Float Radio выберите режим «В окно» или «Пузырь».",
    },
  ];

  const mainHtml = `
    <section class="block prose">
      <h2>О радиостанции SomaFM Groove Salad</h2>
      ${stationProse.map((p) => `<p>${esc(p)}</p>`).join("\n      ")}
    </section>

    <div class="section-head">
      <h2>Похожие станции (Эмбиент и Чилаут)</h2>
      <span class="section-hint">Топ-10 проверенных волн в том же настроении</span>
    </div>
    ${renderStationCardsGrid(relatedTop10)}

    ${renderFaqSection(stationFaq)}

    <section class="block">
      <h2>Другие жанры и страны</h2>
      ${renderGenreCards3([
        { slug: "ambient", label: "Эмбиент", img: "/seo-assets/card-ambient.jpg" },
        { slug: "chillout", label: "Чилаут", img: "/seo-assets/card-chillout.jpg" },
        { slug: "lofi", label: "Lo-Fi", img: "/seo-assets/card-lofi.jpg" },
      ])}
      <p class="links-sub">Радио по странам</p>
      <div class="links-row">
        <a class="country-link" href="/country/us/">🇺🇸 США</a>
        <a class="country-link" href="/country/de/">🇩🇪 Германия</a>
        <a class="country-link" href="/country/fr/">🇫🇷 Франция</a>
      </div>
    </section>
  `;

  const html = renderPage({
    title,
    description,
    canonical,
    breadcrumbs: [
      { name: "Главная", path: "/" },
      { name: "Чилаут", path: "/genre/chillout/" },
      { name: "SomaFM Groove Salad", path: `/station/${STATION_SLUG}/` },
    ],
    hero: {
      eyebrow: "🇺🇸 США · Без рекламы",
      h1: "SomaFM Groove Salad — слушать онлайн",
      subtitle: "Легендарная калифорнийская волна эмбиента, даунтемпо и чилаута в прямом HTTPS-эфире.",
      image: "/seo-assets/card-chillout.jpg",
      badges: ["MP3 · 128 кбит/с HTTPS", "Эмбиент · Чилаут · Даунтемпо", "ICY метаданные трека"],
      actionsHtml: `<div class="hero-actions">
        <a class="btn-play-hero" href="/?play=${encodeURIComponent(STATION_UUID)}">▶ Слушать онлайн</a>
        <a class="btn-secondary" href="/genre/chillout/">Жанр: Чилаут</a>
        <a class="btn-secondary" href="/country/us/">🇺🇸 Радио США</a>
      </div>`,
    },
    mainHtml,
    jsonLdList: [
      {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Главная", item: `${SITE}/` },
          { "@type": "ListItem", position: 2, name: "Чилаут", item: `${SITE}/genre/chillout` },
          { "@type": "ListItem", position: 3, name: "SomaFM Groove Salad", item: canonical },
        ],
      },
      {
        "@context": "https://schema.org",
        "@type": "RadioStation",
        name: "SomaFM Groove Salad",
        url: canonical,
        genre: "Ambient, Chillout, Downtempo",
        areaServed: "США",
        sameAs: "https://somafm.com/groovesalad/",
        potentialAction: {
          "@type": "ListenAction",
          target: `${SITE}/?play=${STATION_UUID}`,
        },
      },
      {
        "@context": "https://schema.org",
        "@type": "FAQPage",
        mainEntity: stationFaq.map((f) => ({
          "@type": "Question",
          name: f.q,
          acceptedAnswer: { "@type": "Answer", text: f.a },
        })),
      },
    ],
  });

  writeOut(path.join("station", STATION_SLUG), html);
  console.log(`Ref 3/3: public/station/${STATION_SLUG}/index.html (${relatedTop10.length} related)`);
}

await Promise.all([
  buildJazzReference(),
  buildGermanyReference(),
  buildStationReference(),
]);
