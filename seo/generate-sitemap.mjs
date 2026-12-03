// Генератор sitemap.xml для float-radio.com
// Запуск: node seo/generate-sitemap.mjs
// Результат: public/sitemap.xml
import { writeFileSync, mkdirSync, readFileSync, existsSync, readdirSync } from "node:fs";

const SITE = "https://float-radio.com";
const API_MIRRORS = [
  "https://de1.api.radio-browser.info/json",
  "https://de2.api.radio-browser.info/json",
  "https://all.api.radio-browser.info/json",
];
const UA = { "User-Agent": "FloatRadio-sitemap/1.0 (contact: admin@float-radio.com)" };

async function get(path) {
  let lastErr;
  for (const base of API_MIRRORS) {
    try {
      const r = await fetch(base + path, { headers: UA, signal: AbortSignal.timeout(10000) });
      if (r.ok) return await r.json();
      lastErr = new Error(`${base}${path}: ${r.status}`);
    } catch (err) {
      lastErr = err;
    }
  }
  throw lastErr || new Error(`Failed ${path}`);
}

const GENRES = [
  "rock", "pop", "jazz", "electronic", "house", "techno", "lofi", "chillout",
  "ambient", "classical", "blues", "funk", "reggae", "hip-hop", "indie", "metal",
  "synthwave", "oldies", "dance", "trance", "drum and bass", "soul", "country", "latin",
];

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const slugify = (s) => String(s).toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60) || "station";

const urls = [];
const push = (loc, priority = 0.5, changefreq = "weekly") =>
  urls.push({ loc, priority, changefreq, lastmod: new Date().toISOString().slice(0, 10) });

push(`${SITE}/`, 1.0, "daily");
push(`${SITE}/about/`, 0.3, "monthly");

for (const g of GENRES) {
  // drum and bass лежит в папке «drum and bass» — для URL нужен +, а не %20
  const seg = encodeURIComponent(g).replace(/%20/g, "+");
  push(`${SITE}/genre/${seg}/`, 0.8, "daily");
}

const [allCountries, topClick, topVote] = await Promise.all([
  get(`/countries?order=stationcount&reverse=true&limit=50`),
  get(`/stations/topclick/500?hidebroken=true`),
  get(`/stations/topvote/500?hidebroken=true`),
]);

const FORCE_COUNTRIES = [
  // Беларусь
  "by",
  // Новые страны (отобраны по реальному HTTPS-каталогу)
  "ec","uy","bo","hn","ke","do","fi","th","jp","lb","ng","dz",
  "py","ee","al","sk","md","lt","gt","tz","sv","zm","pa","ni",
  "my","ao","mw","ma","cy"
];

// Страны: только те, для которых generate-seo-pages.mjs реально создал страницу
// (public/country/{cc}/index.html). Раньше список строился по ответу API с порогом
// stationcount > 20 — а генератор падал на странах с пустым HTTPS-пулом (lv, np),
// и эти URL отдавали 404.
const readyCountries = new Set(
  existsSync("public/country")
    ? readdirSync("public/country").filter((d) => existsSync(`public/country/${d}/index.html`))
    : []
);
if (readyCountries.size === 0) {
  console.warn("⚠ public/country пуст — сначала запустите seo/generate-seo-pages.mjs");
}

for (const c of allCountries) {
  const cc = (c.iso_3166_1 || "").toLowerCase();
  if (cc && c.stationcount > 20 && readyCountries.has(cc)) {
    push(`${SITE}/country/${cc}/`, 0.7, "weekly");
  }
}

// Страны ниже порога, но с рабочим HTTPS-каталогом
for (const cc of FORCE_COUNTRIES) {
  if (!urls.some((u) => u.loc === `${SITE}/country/${cc}`)) {
    push(`${SITE}/country/${cc}/`, 0.7, "weekly");
  }
}

// Станции: раньше в sitemap попадали только 100 страниц из topStations.
// Сейчас seo/generate-station-pages.mjs делает страницу для КАЖДОЙ станции
// каталога и на обоих языках, поэтому список берём из файлов на диске:
// что реально лежит в public/station и public/en/station, то и в sitemap.
// Так sitemap физически не может содержать 404.
let sitemapStations = [];
let stationSlugs = [];
if (existsSync("public/station")) {
  stationSlugs = readdirSync("public/station").filter((d) =>
    existsSync(`public/station/${d}/index.html`)
  );
}
if (existsSync("seo/stations.json")) {
  try {
    const cache = JSON.parse(readFileSync("seo/stations.json", "utf8"));
    sitemapStations = Array.isArray(cache.topStations) ? cache.topStations : [];
  } catch {
    sitemapStations = [];
  }
}
if (sitemapStations.length === 0) {
  console.warn("⚠ seo/stations.json без topStations — станции в sitemap не попали");
}

if (stationSlugs.length > 0) {
  for (const slug of stationSlugs) {
    push(`${SITE}/station/${encodeURIComponent(slug)}/`, 0.6, "monthly");
    if (existsSync(`public/en/station/${slug}/index.html`)) {
      push(`${SITE}/en/station/${encodeURIComponent(slug)}/`, 0.5, "monthly");
    }
  }
} else {
  console.warn("⚠ public/station пуст — сначала запустите seo/generate-station-pages.mjs");
}

// ── Английский раздел /en/ (6 стран + 8 жанров + хаб) ──────────────
// Файлы генерит seo/generate-en-pages.mjs. Список дублируем здесь,
// чтобы sitemap собирался даже если /en/ ещё не сгенерирован на диске.
const EN_SITEMAP = [
  "/en/",
  "/en/about/",
  ...["us", "gb", "au", "ca", "nz", "ie"].map((cc) => `/en/country/${cc}/`),
  ...["jazz", "rock", "electronic", "lofi", "classical", "country", "indie", "oldies"].map(
    (g) => `/en/genre/${g}/`
  ),
];
for (const p of EN_SITEMAP) {
  if (!urls.some((u) => u.loc === SITE + p)) push(SITE + p, 0.6, "monthly");
}

const xml =
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
  urls.map(u => `  <url><loc>${esc(u.loc)}</loc><lastmod>${u.lastmod}</lastmod><changefreq>${u.changefreq}</changefreq><priority>${u.priority}</priority></url>`).join("\n") +
  `\n</urlset>\n`;

mkdirSync("public", { recursive: true });
writeFileSync("public/sitemap.xml", xml);
console.log(`sitemap.xml: ${urls.length} URL -> public/sitemap.xml`);
