// Генератор статического содержимого главной страницы для поисковиков.
// Запуск: node seo/generate-home-shell.mjs
//
// ЗАЧЕМ: React-приложение отдаёт пустой <div id="root">. Яндекс не выполняет
// JavaScript — для него главная пустая страница. Google выполняет, но с
// задержкой в недели.
//
// РЕШЕНИЕ: этот скрипт вставляет внутрь #root готовый HTML — заголовок, текст,
// карточки популярных станций и сетку ссылок на страны и жанры. React при
// старте полностью заменяет это содержимое своим приложением, поэтому
// пользователь ничего не замечает, а робот видит полноценную страницу.
// Если JS отключён совсем — посетитель всё равно увидит ссылки и сможет уйти
// на статическую страницу страны или станции.

import { readFileSync, writeFileSync, existsSync } from "node:fs";

const HOME_METADATA = JSON.parse(readFileSync(new URL("./home-metadata.json", import.meta.url), "utf8")).ru;
import { SERVICE_COPY } from './service-copy.mjs';

const SITE = "https://float-radio.com";
const WEBSITE_SCHEMA = {
  "@context": "https://schema.org",
  "@type": "WebSite",
  "name": "Float Radio",
  "url": `${SITE}/`
};
const CACHE = "seo/stations.json";
const TEXTS = "seo/texts.json";
const TARGETS = ["index.html", "dist/index.html"];

const esc = (s) =>
  String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

const slugify = (s) =>
  String(s)
    .toLowerCase()
    .trim()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 60) || "station";

// Слаг берём из карты, которую пишет generate-station-pages.mjs: там уже
// учтены коллизии имён (-2, -3) и нормализация кириллицы. Без карты ссылка
// «станция-<id8>» ведёт на несуществующую страницу.
const SLUG_MAP_FILE = "public/_station-slugs.json";
const slugMap = (() => {
  try {
    return JSON.parse(readFileSync(SLUG_MAP_FILE, "utf8"));
  } catch {
    return {};
  }
})();

const stationSlugFor = (s) => {
  const id8 = String(s.stationuuid || "").slice(0, 8);
  return slugMap[id8] || `${slugify(s.name)}-${id8}`;
};

const isHttps = (u) => typeof u === "string" && /^https:\/\//i.test(u.trim());

const GENRE_LABELS = {
  ambient: "Эмбиент", blues: "Блюз", chillout: "Чиллаут", classical: "Классика",
  country: "Кантри", dance: "Дэнс", "drum-and-bass": "Drum & Bass",
  electronic: "Электроника", funk: "Фанк", "hip-hop": "Хип-хоп", house: "Хаус",
  indie: "Инди", jazz: "Джаз", latin: "Латина", lofi: "Lo-Fi", metal: "Метал",
  oldies: "Ретро", pop: "Поп", reggae: "Регги", rock: "Рок", soul: "Соул",
  synthwave: "Synthwave", techno: "Техно", trance: "Транс",
};

const CSS = `
.shell{max-width:1180px;margin:0 auto;padding:40px 20px 80px;font-family:'Plus Jakarta Sans',system-ui,-apple-system,'Segoe UI',Roboto,sans-serif;color:#F1F5F9;background:#050B18}
.shell h1{font-size:clamp(28px,4.5vw,48px);line-height:1.12;font-weight:800;margin:0 0 18px;letter-spacing:-.02em}
.shell h1 em{font-style:normal;color:#14F1D9}
.shell .lead{font-size:17px;line-height:1.6;color:#94A3B8;max-width:760px;margin:0 0 32px}
.shell h2{font-size:clamp(20px,2.6vw,28px);font-weight:700;margin:48px 0 18px;letter-spacing:-.01em}
.shell .cta{display:inline-block;background:#14F1D9;color:#04211F;font-weight:700;border-radius:12px;padding:14px 26px;text-decoration:none;margin-bottom:8px}
.shell .sub{color:#64748B;font-size:13px;margin-top:10px}
.shell .grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:14px}
.shell .card{display:block;background:#0A1326;border:1px solid rgba(148,163,184,.16);border-radius:14px;padding:16px;text-decoration:none;color:inherit;transition:border-color .15s}
.shell .card:hover{border-color:rgba(20,241,217,.5)}
.shell .card .nm{font-weight:700;font-size:15px;margin-bottom:6px;color:#F1F5F9}
.shell .card .mt{font-size:12.5px;color:#94A3B8;display:flex;align-items:center;gap:6px}
.shell .card .mt img{width:16px;height:16px;border-radius:50%;display:block}
.shell .chips{display:flex;flex-wrap:wrap;gap:10px}
.shell .chip{display:inline-flex;align-items:center;gap:7px;background:#0A1326;border:1px solid rgba(148,163,184,.16);border-radius:999px;padding:8px 15px;text-decoration:none;color:#CBD5E1;font-size:14px}
.shell .chip:hover{border-color:rgba(20,241,217,.5);color:#14F1D9}
.shell .chip img{width:18px;height:18px;border-radius:50%;display:block}
.shell .prose{max-width:820px;color:#94A3B8;font-size:15.5px;line-height:1.7}
.shell .prose p{margin:0 0 14px}
`;

function flagImg(cc, size = 16) {
  const c = String(cc || "").toLowerCase();
  if (!/^[a-z]{2}$/.test(c)) return "";
  return `<img src="/flags/${c}.png" alt="" width="${size}" height="${size}" loading="lazy" />`;
}

function main() {
  if (!existsSync(CACHE) || !existsSync(TEXTS)) {
    console.log("· нет seo/stations.json или seo/texts.json — пропускаю");
    return;
  }
  const data = JSON.parse(readFileSync(CACHE, "utf8"));
  const texts = JSON.parse(readFileSync(TEXTS, "utf8"));

  const countries = Object.keys(data.countries || {}).filter((cc) => existsSync(`public/country/${cc}/index.html`));
  const genres = Object.keys(texts.genres || {}).filter((g) => existsSync(`public/genre/${g}/index.html`));

  // Популярные станции для статической части главной.
  // Сортировка — по прослушиваниям (clickcount), как в плеере, поэтому карточки
  // на странице совпадают с «Популярным мировым эфиром» в каталоге.
  // Чтобы блок не выглядел «застывшим», из топ-60 берём окно из 12 подряд,
  // а начало окна сдвигается от даты сборки (и от номера дня, и от часа).
  const popularSorted = (data.topStations || [])
    .filter((s) => s && s.name && isHttps(s.url_resolved) && s.lastcheckok !== 0)
    .sort((a, b) => (b.clickcount || 0) - (a.clickcount || 0));

  const GROOVE = popularSorted.filter((s) => /groove salad/i.test(s.name));
  const rest = popularSorted.filter((s) => !/groove salad/i.test(s.name));

  const pool = rest.slice(0, 60);
  const now = new Date();
  const daySeed = Math.floor(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()) / 86400000);
  const start = pool.length > 12 ? (daySeed * 5) % pool.length : 0;
  const rotated = [...pool.slice(start), ...pool.slice(0, start)].slice(0, 12);

  const top = [...GROOVE.slice(0, 1), ...rotated].slice(0, 12);

  const cardsHtml = top
    .map((s) => {
      const cc = String(s.countrycode || "").toLowerCase();
      const ru = texts.countries?.[cc]?.nameRu || s.country || "";
      return `<a class="card" href="/station/${stationSlugFor(s)}/">
          <div class="nm">${esc(s.name)}</div>
          <div class="mt">${flagImg(cc)}${esc(ru)}</div>
        </a>`;
    })
    .join("\n        ");

  const countryChips = countries
    .map((cc) => {
      const info = texts.countries?.[cc];
      const name = info?.nameRu || cc.toUpperCase();
      return `<a class="chip" href="/country/${cc}/">${flagImg(cc, 18)}${esc(name)}</a>`;
    })
    .join("\n        ");

  const genreChips = genres
    .map((g) => `<a class="chip" href="/genre/${encodeURIComponent(g)}/">${esc(texts.genres[g]?.label || GENRE_LABELS[g] || g)}</a>`)
    .join("\n        ");

  const shell = `
<div class="shell" id="seo-shell">
  <h1>Float Radio — <em>интернет-радио</em> с плавающим окном</h1>
  <p class="lead">Радиостанции из ${countries.length} стран: поп, рок, джаз, электроника, лоу-фай и ретро. Слушайте в браузере без регистрации. ${SERVICE_COPY.ru.ads} Режим отдельного плавающего окна зависит от поддержки браузера. Слушайте радио фоном во время работы или учёбы — плавающий плеер будет под рукой.</p>
  <a class="cta" href="#play">Открыть плеер</a>
  <div class="sub">Бесплатно · без регистрации · работает на телефоне и компьютере</div>

  <h2>Популярные радиостанции</h2>
  <div class="grid">
        ${cardsHtml}
  </div>

  <h2>Радио по странам</h2>
  <div class="chips">
        ${countryChips}
  </div>

  <h2>Радио по жанрам</h2>
  <div class="chips">
        ${genreChips}
  </div>

  <div class="prose">
    <h2>Что такое Float Radio</h2>
    <p>Float Radio — браузерный плеер для поиска интернет-радиостанций по названию, стране и жанру. ${SERVICE_COPY.ru.playback}</p>
    <p>${SERVICE_COPY.ru.pip}</p>
    <p>${SERVICE_COPY.ru.account} Название трека отображается, если станция передаёт подходящие метаданные.</p>
  </div>
</div>
`;

  // Пока React не смонтировался, SEO-разметка видна. На медленном соединении
  // или холодном старте Cloudflare гость успевает увидеть её и только потом —
  // приложение: «мелькнула заглушка». Прячем shell до готовности React:
  // main.tsx снимает html-shell-pending сразу после createRoot(...).render().
  const STYLE = `<style id="seo-shell-style">
#seo-shell{transition:opacity .12s ease}
html.fr-shell-pending #seo-shell{opacity:0;pointer-events:none}
html.fr-shell-pending #root{opacity:0}
html.fr-shell-pending,html.fr-shell-pending body{width:100%;height:100%;overflow:hidden}
html.fr-shell-pending body > [data-fr-legal-footer]{visibility:hidden}
html.fr-app-mounted body > [data-fr-legal-footer]{display:none!important}
html.fr-app-mounted,html.fr-app-mounted body{width:100%;height:100%;overflow:hidden}
</style>
<style id="seo-shell-css">${CSS}</style>
<noscript id="seo-shell-noscript"><style>html.fr-shell-pending #root,html.fr-shell-pending #seo-shell{opacity:1;pointer-events:auto}html.fr-shell-pending,html.fr-shell-pending body{height:auto;overflow:auto}html.fr-shell-pending body > [data-fr-legal-footer]{visibility:visible}</style></noscript>`;

  let done = 0;
  for (const target of TARGETS) {
    if (!existsSync(target)) continue;
    let html = readFileSync(target, "utf8");
    // Approved MANUAL-001 metadata. Keep both source and built head in sync.
    html = html.replace(/<title>[\s\S]*?<\/title>/, () => `<title>${esc(HOME_METADATA.title)}</title>`);
    for (const [attribute, key, value] of [
      ['name', 'description', HOME_METADATA.description],
      ['property', 'og:title', HOME_METADATA.title],
      ['property', 'og:description', HOME_METADATA.description],
      ['name', 'twitter:title', HOME_METADATA.title],
      ['name', 'twitter:description', HOME_METADATA.description],
    ]) {
      const pattern = new RegExp(`<meta ${attribute}="${key}" content="[^"]*"\\s*\\/?>`);
      html = html.replace(pattern, () => `<meta ${attribute}="${key}" content="${esc(value)}" />`);
    }
    let websiteSchemaFound = false;
    html = html.replace(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g, (match, text) => {
      const data = JSON.parse(text);
      if (data['@type'] === 'WebSite' && data.url === `${SITE}/`) {
        websiteSchemaFound = true;
        data.name = WEBSITE_SCHEMA.name;
        data.url = WEBSITE_SCHEMA.url;
        return `<script type="application/ld+json">\n${JSON.stringify(data, null, 2).replace(/</g, '\\u003c')}\n    </script>`;
      }
      if (data['@type'] !== 'WebApplication' || data.url !== `${SITE}/`) return match;
      data.name = HOME_METADATA.title;
      data.description = HOME_METADATA.description;
      return `<script type="application/ld+json">\n${JSON.stringify(data, null, 2).replace(/</g, '\\u003c')}\n    </script>`;
    });
    if (!websiteSchemaFound) {
      const websiteLd = JSON.stringify(WEBSITE_SCHEMA, null, 2).split('\n').map(line => `      ${line}`).join('\n');
      const websiteMarkup = `<script type="application/ld+json">\n${websiteLd}\n    </script>`;
      html = html.replace('</head>', `${websiteMarkup}\n</head>`);
    }


    html = html.replace(/<noscript id="seo-shell-noscript">[\s\S]*?<\/noscript>/g, "");
    // защита от повторного запуска
    html = html.replace(/<style id="seo-shell-style">[\s\S]*?<\/style>/g, "");
    html = html.replace(/<style id="seo-shell-css">[\s\S]*?<\/style>/g, "");
    html = html.replace(/<html([^>]*?)class="fr-shell-pending"/, "<html$1");
    html = html.replace(/<div class="shell" id="seo-shell">[\s\S]*?<\/div>\s*(?=<\/div>\s*<script)/g, "");

    if (!/id="root"/.test(html)) {
      console.log(`· ${target}: нет <div id="root"> — пропускаю`);
      continue;
    }

    html = html.replace("</head>", `${STYLE}\n  </head>`);
    // помечаем документ как «shell ещё виден», main.tsx снимет метку
    html = html.replace(/<html lang="ru"/, '<html lang="ru" class="fr-shell-pending"');
    html = html.replace(
      /<div id="root">\s*<\/div>/,
      `<div id="root">${shell}</div>`
    );

    writeFileSync(target, html);
    console.log(`✓ ${target}: ${(html.length / 1024).toFixed(1)} КБ, ${top.length} станций, ${countries.length} стран, ${genres.length} жанров`);
    done++;
  }

  if (done === 0) console.log("· ни один index.html не найден");
}

main();
