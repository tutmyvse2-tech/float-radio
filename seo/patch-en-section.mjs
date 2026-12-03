/**
 * Патч «английский раздел» для Float Radio.
 *
 * Что делает:
 *  1. seo/generate-seo-pages.mjs  — добавляет hreflang (ru / en / x-default) и og:locale
 *                                    в <head> всех 496 русских страниц.
 *  2. seo/generate-seo-pages.mjs  — добавляет переключатель языка RU|EN в шапку.
 *  3. index.html                  — добавляет hreflang и og:locale на главную.
 *  4. seo/generate-sitemap.mjs    — добавляет 15 URL раздела /en/ в sitemap.xml.
 *
 * Запуск:  node seo/patch-en-section.mjs
 * Проверка: node --check seo/generate-seo-pages.mjs seo/generate-sitemap.mjs
 *
 * Скрипт идемпотентный: повторный запуск ничего не сломает.
 */
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { join } from "node:path";

const ROOT = process.cwd();
const log = [];

function patch(file, edits) {
  const p = join(ROOT, file);
  if (!existsSync(p)) {
    log.push(`✗ ${file}: файл не найден`);
    return;
  }
  let src = readFileSync(p, "utf8");
  let touched = 0;
  for (const [from, to, label] of edits) {
    if (src.includes(to)) {
      log.push(`· ${file}: «${label}» уже есть`);
      continue;
    }
    if (!src.includes(from)) {
      log.push(`✗ ${file}: не найдено «${label}»`);
      continue;
    }
    src = src.replace(from, to);
    touched++;
    log.push(`✓ ${file}: ${label}`);
  }
  if (touched) writeFileSync(p, src);
  return touched;
}

/* ───────────────────────────── 1. hreflang-хелпер ───────────────────────────── */

const HELPER = `
/* ── hreflang: карта русский URL ↔ английский URL (раздел /en/) ──
   Островок английских страниц ограничен: 6 стран + 8 жанров + главная.
   Для остальных страниц отдаём только hreflang="ru" и x-default,
   иначе Google получит пары с 404. */
const EN_COUNTRIES = ["us", "gb", "au", "ca", "nz", "ie"];
const EN_GENRES = ["jazz", "rock", "electronic", "lofi", "classical", "country", "indie", "oldies"];

function enUrlFor(canonical) {
  const p = String(canonical).replace(/^https:\\/\\/float-radio\\.com/, "").replace(/\\/$/, "");
  if (p === "" || p === "/") return "/en/";
  const m = p.match(/^\\/(country|genre)\\/([a-z-]+)$/);
  if (!m) return "/en/";
  const list = m[1] === "country" ? EN_COUNTRIES : EN_GENRES;
  if (!list.includes(m[2])) return "/en/";
  return \`/en/\${m[1]}/\${m[2]}/\`;
}

function hreflangBlock(canonical) {
  const self = String(canonical).replace(/\\/$/, "");
  const en = enUrlFor(canonical);
  return [
    \`    <link rel="alternate" hreflang="ru" href="\${esc(self)}/" />\`,
    \`    <link rel="alternate" hreflang="en" href="\${esc(SITE + en)}" />\`,
    \`    <link rel="alternate" hreflang="x-default" href="\${esc(SITE + en)}" />\`,
  ].join("\\n");
}

function langSwitchHtml(canonical) {
  const en = enUrlFor(canonical);
  return \`<div class="head-right"><a class="lang" href="\${esc(en)}" hreflang="en" lang="en" title="Switch to English">EN</a><a class="btn-open" href="/">Открыть плеер</a></div>\`;
}
`;

const HEAD_CSS = `
/* переключатель языка RU|EN */
.head-right{display:inline-flex;align-items:center;gap:10px}
.lang{display:inline-flex;align-items:center;justify-content:center;font-size:13px;font-weight:700;color:#94A3B8;text-decoration:none;border:1px solid rgba(148,163,184,.22);border-radius:999px;padding:7px 13px;line-height:1}
.lang:hover{color:#14F1D9;border-color:rgba(20,241,217,.5)}
`;

patch("seo/generate-seo-pages.mjs", [
  [
    "function renderPage({ title, description, canonical, breadcrumbs, hero, mainHtml, jsonLdList, ogImage }) {",
    HELPER.trim() +
      "\n\nfunction renderPage({ title, description, canonical, breadcrumbs, hero, mainHtml, jsonLdList, ogImage }) {",
    "hreflang-хелперы",
  ],
  [
    `    <link rel="canonical" href="\${esc(canonical)}" />\n    <meta property="og:type" content="website" />`,
    `    <link rel="canonical" href="\${esc(canonical)}" />\n\${hreflangBlock(canonical)}\n    <meta property="og:type" content="website" />\n    <meta property="og:locale" content="ru_RU" />`,
    "hreflang + og:locale в <head>",
  ],
  [
    `          <a class="btn-open" href="/">Открыть плеер</a>\n        </div>\n      </header>`,
    `          \${langSwitchHtml(canonical)}\n        </div>\n      </header>`,
    "переключатель языка в шапке",
  ],
  [
    "  .topbar-inner {",
    HEAD_CSS.trim() + "\n  .topbar-inner {",
    "CSS для .lang",
  ],
]);

/* ───────────────────────────── 2. главная (index.html) ───────────────────────────── */

patch("index.html", [
  [
    `    <link rel="canonical" href="https://float-radio.com/" />`,
    `    <link rel="canonical" href="https://float-radio.com/" />\n    <link rel="alternate" hreflang="ru" href="https://float-radio.com/" />\n    <link rel="alternate" hreflang="en" href="https://float-radio.com/en/" />\n    <link rel="alternate" hreflang="x-default" href="https://float-radio.com/en/" />\n    <meta property="og:locale" content="ru_RU" />\n    <meta property="og:locale:alternate" content="en_US" />`,
    "hreflang на главной",
  ],
]);

/* ───────────────────────────── 3. sitemap ───────────────────────────── */

const SITEMAP_BLOCK = `
// ── Английский раздел /en/ (6 стран + 8 жанров + хаб) ──────────────
// Файлы генерит seo/generate-en-pages.mjs. Список дублируем здесь,
// чтобы sitemap собирался даже если /en/ ещё не сгенерирован на диске.
const EN_SITEMAP = [
  "/en/",
  ...["us", "gb", "au", "ca", "nz", "ie"].map((cc) => \`/en/country/\${cc}/\`),
  ...["jazz", "rock", "electronic", "lofi", "classical", "country", "indie", "oldies"].map(
    (g) => \`/en/genre/\${g}/\`
  ),
];
for (const p of EN_SITEMAP) {
  if (!urls.some((u) => u.loc === SITE + p)) push(SITE + p, 0.6, "monthly");
}
`;

patch("seo/generate-sitemap.mjs", [
  [
    `const xml =\n`,
    SITEMAP_BLOCK.trim() +
      "\n\nconst xml =\n",
    "15 URL раздела /en/",
  ],
]);

console.log(log.join("\n"));
console.log("\nГотово. Дальше: node --check + полная сборка.");
