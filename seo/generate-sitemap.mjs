// Генератор sitemap.xml для float-radio.com
// Запуск: node seo/generate-sitemap.mjs
// Результат: public/sitemap.xml
import { writeFileSync, mkdirSync } from "node:fs";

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

for (const g of GENRES) push(`${SITE}/genre/${encodeURIComponent(g)}`, 0.8, "daily");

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

for (const c of allCountries) {
  if (c.iso_3166_1 && c.stationcount > 20) {
    push(`${SITE}/country/${c.iso_3166_1.toLowerCase()}`, 0.7, "weekly");
  }
}

// Страны ниже порога, но с рабочим HTTPS-каталогом
for (const cc of FORCE_COUNTRIES) {
  if (!urls.some((u) => u.loc === `${SITE}/country/${cc}`)) {
    push(`${SITE}/country/${cc}`, 0.7, "weekly");
  }
}

const seen = new Set();
for (const stations of [topClick, topVote]) {
  for (const s of stations) {
    if (!s.url_resolved?.startsWith("https://")) continue;
    if (seen.has(s.stationuuid)) continue;
    seen.add(s.stationuuid);
    push(`${SITE}/station/${slugify(s.name)}-${s.stationuuid.slice(0, 8)}`, 0.6, "monthly");
  }
}

const xml =
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
  urls.map(u => `  <url><loc>${esc(u.loc)}</loc><lastmod>${u.lastmod}</lastmod><changefreq>${u.changefreq}</changefreq><priority>${u.priority}</priority></url>`).join("\n") +
  `\n</urlset>\n`;

mkdirSync("public", { recursive: true });
writeFileSync("public/sitemap.xml", xml);
console.log(`sitemap.xml: ${urls.length} URL -> public/sitemap.xml`);
