#!/usr/bin/env node
/**
 * Float Radio — генератор "/about" и "404.html".
 * Запуск: node seo/generate-static-pages.mjs   (до vite build, пишет в public/)
 *
 * Что делает:
 *  1) public/about/index.html — полноценная SSG-страница «О проекте»
 *     (источники данных, контакты, DMCA, FAQ + JSON-LD).
 *  2) public/404.html — страница «Не найдено» с поиском и популярными жанрами.
 *     Cloudflare Pages отдаёт её автоматически с HTTP-статусом 404.
 *
 * Дизайн повторяет /genre/* и /country/*: #050B18 / #00E5CC, тот же header и footer.
 */

import { writeFileSync, mkdirSync, existsSync, readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, '..');
const PUBLIC = join(ROOT, 'public');

const SITE = 'https://float-radio.com';
const SITE_NAME = 'Float Radio';

/** Популярные жанры: слаги должны совпадать с папками public/genre/ */
const GENRES = JSON.parse(
  existsSync(join(PUBLIC, 'seo-genres.json'))
    ? readFileSync(join(PUBLIC, 'seo-genres.json'), 'utf8')
    : 'null'
) || [
  { slug: 'pop', title: 'Поп' },
  { slug: 'rock', title: 'Рок' },
  { slug: 'jazz', title: 'Джаз' },
  { slug: 'electronic', title: 'Электроника' },
  { slug: 'chillout', title: 'Chillout' },
  { slug: 'classical', title: 'Классика' },
  { slug: 'hip-hop', title: 'Хип-хоп' },
  { slug: 'dance', title: 'Танцевальная' },
  { slug: 'lounge', title: 'Лаунж' },
  { slug: 'blues', title: 'Блюз' },
  { slug: 'reggae', title: 'Регги' },
  { slug: 'ambient', title: 'Эмбиент' },
];

/* ─────────────────────────── шапка / подвал ─────────────────────────── */

const head = ({
  title,
  description,
  canonical,
  robots = 'index, follow',
  extraLd = '',
  alternates = '',
}) => `<!doctype html>
<html lang="ru" data-theme="dark">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />
<meta name="theme-color" content="#050B18" />
<title>${title}</title>
<meta name="description" content="${description}" />
${robots === 'noindex' ? '<meta name="robots" content="noindex, follow" />' : '<meta name="robots" content="index, follow, max-image-preview:large" />'}
<link rel="canonical" href="${canonical}" />
${alternates}
<meta property="og:type" content="website" />
<meta property="og:site_name" content="${SITE_NAME}" />
<meta property="og:locale" content="ru_RU" />
<meta property="og:url" content="${canonical}" />
<meta property="og:title" content="${title}" />
<meta property="og:description" content="${description}" />
<meta property="og:image" content="${SITE}/og-image-v2.jpg" />
<meta property="og:image:width" content="1200" />
<meta property="og:image:height" content="630" />
<meta name="twitter:card" content="summary_large_image" />
<meta name="twitter:title" content="${title}" />
<meta name="twitter:description" content="${description}" />
<meta name="twitter:image" content="${SITE}/og-image-v2.jpg" />
<link rel="icon" href="/favicon.ico" sizes="any" />
<link rel="icon" type="image/png" sizes="192x192" href="/icon-192.png" />
<link rel="apple-touch-icon" href="/apple-touch-icon.png" />
<link rel="manifest" href="/manifest.webmanifest" />
<link rel="preconnect" href="https://fonts.googleapis.com" />
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
<link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap" rel="stylesheet" />
${extraLd}
<style>
:root{--bg:#050B18;--panel:#0B1424;--line:rgba(255,255,255,.08);--text:#E8EEF7;--muted:#93A3B8;--accent:#00E5CC}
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
.btn{display:inline-flex;align-items:center;gap:8px;padding:10px 18px;border-radius:999px;font-weight:700;font-size:14px;transition:.18s}
.btn-primary{background:var(--accent);color:#04121A}
.btn-primary:hover{filter:brightness(1.1);text-decoration:none}
.btn-ghost{border:1px solid var(--line);color:var(--text)}
.btn-ghost:hover{border-color:var(--accent);text-decoration:none}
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
.grid.g4{grid-template-columns:repeat(auto-fill,minmax(180px,1fr))}
ul{margin:0 0 14px;padding-left:20px;color:#C7D3E2}
li{margin:6px 0}
.chip{display:inline-flex;align-items:center;padding:9px 16px;border-radius:999px;border:1px solid var(--line);background:var(--panel);color:var(--text);font-size:14px;font-weight:600}
.chip:hover{border-color:var(--accent);color:var(--accent);text-decoration:none}
details{background:var(--panel);border:1px solid var(--line);border-radius:14px;padding:16px 18px;margin:10px 0}
summary{cursor:pointer;font-weight:700;font-size:16px}
details p{margin:10px 0 0;color:var(--muted)}
footer.site{border-top:1px solid var(--line);padding:28px 0;color:var(--muted);font-size:13px}
footer.site .wrap{display:flex;flex-wrap:wrap;gap:14px;justify-content:space-between;align-items:center}
footer.site a{color:var(--muted)}
footer.site a:hover{color:var(--accent)}
/* «Как это работает» + скриншот */
.steps{display:grid;gap:14px;grid-template-columns:repeat(auto-fit,minmax(250px,1fr));margin:6px 0 4px}
.step{position:relative;background:var(--panel);border:1px solid var(--line);border-radius:16px;padding:22px 22px 20px}
.step .num{display:inline-flex;align-items:center;justify-content:center;width:34px;height:34px;border-radius:10px;
  background:rgba(0,229,204,.12);color:var(--accent);font-weight:800;font-size:15px;margin-bottom:12px}
.step h3{margin:0 0 6px}
.step p{margin:0;color:var(--muted);font-size:15px}
figure.shot{margin:26px 0 0}
figure.shot img{width:100%;height:auto;display:block;border-radius:16px;border:1px solid var(--line)}
figure.shot figcaption{color:var(--muted);font-size:13px;margin-top:10px;text-align:center}
/* hero-картинка на /about/ */
.hero-img{width:100%;height:auto;display:block;border-radius:18px;border:1px solid var(--line);margin:6px 0 26px;box-shadow:0 24px 60px -30px rgba(0,229,204,.35)}
@media(max-width:640px){.hero-img{border-radius:12px}}
/* поиск на 404 */
.search{display:flex;gap:10px;margin:8px 0 4px;flex-wrap:wrap}
.search input{flex:1 1 260px;padding:14px 18px;border-radius:12px;border:1px solid var(--line);background:var(--panel);color:var(--text);font-size:16px;font-family:inherit}
.search input:focus{outline:none;border-color:var(--accent);box-shadow:0 0 0 3px rgba(0,229,204,.15)}
.search button{padding:14px 24px;border-radius:12px;border:0;background:var(--accent);color:#04121A;font-weight:800;font-size:16px;font-family:inherit;cursor:pointer}
.err{font-size:clamp(64px,14vw,120px);font-weight:800;letter-spacing:-.05em;line-height:1;color:transparent;-webkit-text-stroke:2px var(--accent);margin:10px 0 0}
</style>
</head>
<body>
<header class="site">
  <div class="wrap">
    <a class="logo" href="/"><img class="logo-mark" src="/logo-44.png" srcset="/logo-44@2x.png 2x, /logo-44@3x.png 3x" alt="" width="40" height="40" />Float Radio</a>
    <span style="display:inline-flex;align-items:center;gap:8px">
      <a class="lang" href="/en/about/" hreflang="en" lang="en"
         style="font-size:13px;font-weight:700;color:var(--muted);border:1px solid var(--line);border-radius:999px;padding:6px 12px">EN</a>
      <a class="btn btn-primary" href="/">Открыть плеер</a>
    </span>
  </div>
</header>
`;

const footer = () => `
<footer class="site">
  <div class="wrap">
    <span>© ${new Date().getFullYear()} Float Radio — интернет-радио плавающим окном</span>
    <span>
      <a href="/about/">О проекте</a> ·
      <a href="/en/about/" hreflang="en" lang="en">About (EN)</a> ·
      <a href="/genre/pop/">Жанры</a> ·
      <a href="/country/ru/">Страны</a> ·
      <a href="/">Плеер</a>
    </span>
  </div>
</footer>
</body>
</html>
`;

/* ───────────────────────────── /about ───────────────────────────── */

const ABOUT_TITLE = 'О проекте Float Radio — интернет-радио с плавающим окном';
const ABOUT_DESC =
  'Что такое Float Radio: бесплатное интернет-радио с плавающим окном поверх экрана. Источники данных, контакты, правила использования и DMCA.';

const aboutLd = `<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "AboutPage",
  "url": "${SITE}/about/",
  "name": ${JSON.stringify(ABOUT_TITLE)},
  "description": ${JSON.stringify(ABOUT_DESC)},
  "inLanguage": "ru",
  "isPartOf": { "@type": "WebSite", "name": "${SITE_NAME}", "url": "${SITE}/" },
  "about": {
    "@type": "WebApplication",
    "name": "${SITE_NAME}",
    "url": "${SITE}/",
    "applicationCategory": "MultimediaApplication",
    "operatingSystem": "All",
    "offers": { "@type": "Offer", "price": "0", "priceCurrency": "RUB" }
  }
}
</script>
<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "BreadcrumbList",
  "itemListElement": [
    { "@type": "ListItem", "position": 1, "name": "Главная", "item": "${SITE}/" },
    { "@type": "ListItem", "position": 2, "name": "О проекте", "item": "${SITE}/about/" }
  ]
}
</script>
<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "FAQPage",
  "mainEntity": [
    {
      "@type": "Question",
      "name": "Float Radio — это легально?",
      "acceptedAnswer": { "@type": "Answer", "text": "Float Radio не хранит и не транслирует аудио. Сайт — это плеер: он открывает публичные потоки радиостанций, которые те сами публикуют в открытом каталоге Radio Browser. Все права на музыку и эфир принадлежат радиостанциям и правообладателям." }
    },
    {
      "@type": "Question",
      "name": "Нужна ли регистрация?",
      "acceptedAnswer": { "@type": "Answer", "text": "Нет. Слушать можно без регистрации. Избранное, история и свои M3U-плейлисты сохраняются в браузере, а при входе через аккаунт — синхронизируются между устройствами." }
    },
    {
      "@type": "Question",
      "name": "Почему станция не играет?",
      "acceptedAnswer": { "@type": "Answer", "text": "Чаще всего станция временно недоступна или сменила адрес потока. Мы автоматически скрываем нерабочие станции, но каталог обновляется сторонним сервисом, поэтому часть ссылок может устаревать. Попробуйте другую станцию из того же жанра." }
    },
    {
      "@type": "Question",
      "name": "Как добавить свою радиостанцию?",
      "acceptedAnswer": { "@type": "Answer", "text": "Откройте раздел «Свои» и добавьте прямой адрес потока (MP3, AAC или HLS) либо загрузите M3U-плейлист. Станция сразу появится в вашем списке и сохранится в браузере." }
    }
  ]
}
</script>`;

const aboutBody = `
<main class="wrap">
  <nav class="crumbs"><a href="/">Главная</a> / О проекте</nav>
  <h1>О проекте Float Radio</h1>
  <p class="lead">Float Radio — бесплатное интернет-радио, которое живёт в плавающем окне поверх других программ. Тысячи станций мира, поиск по жанрам и странам, свои M3U-плейлисты и определение играющего трека — без регистрации и без рекламы в эфире.</p>

  <img class="hero-img" src="/about-hero.jpg" width="1200" height="520" loading="eager" decoding="async"
       alt="Float Radio — логотип: неоновый круг с буквами FR в бирюзово-фиолетовых тонах" />

  <h2>Что умеет сайт</h2>
  <div class="grid g3">
    <div class="card">
      <h3>Плавающее окно</h3>
      <p>Мини-плеер остаётся поверх окон и не мешает работе. Управление, громкость и название трека — всегда под рукой.</p>
    </div>
    <div class="card">
      <h3>Каталог станций</h3>
      <p>Поиск по названию, жанру и стране, сортировка по популярности, скрытие нерабочих потоков.</p>
    </div>
    <div class="card">
      <h3>Свои плейлисты</h3>
      <p>Загрузите M3U/M3U8 или добавьте прямой адрес потока — список сохранится в браузере.</p>
    </div>
    <div class="card">
      <h3>Избранное и история</h3>
      <p>Любимые станции и история прослушивания; при входе через аккаунт синхронизируются между устройствами.</p>
    </div>
    <div class="card">
      <h3>Определение трека</h3>
      <p>Если станция передаёт метаданные в потоке, сайт показывает исполнителя и название композиции.</p>
    </div>
  </div>

  <h2>Как это работает</h2>
  <div class="steps">
    <div class="step">
      <span class="num">1</span>
      <h3>Выберите станцию</h3>
      <p>Найдите её по названию, жанру или стране — или откройте готовую подборку: <a href="/genre/jazz/">джаз</a>, <a href="/genre/rock/">рок</a>, <a href="/country/ru/">радио России</a>.</p>
    </div>
    <div class="step">
      <span class="num">2</span>
      <h3>Нажмите «Слушать»</h3>
      <p>Эфир запустится сразу в браузере: без регистрации, без установки приложения и без ожидания загрузки.</p>
    </div>
    <div class="step">
      <span class="num">3</span>
      <h3>Сверните в плавающее окно</h3>
      <p>Плеер останется поверх других программ, а избранное и история сохранятся — вернётесь и продолжите с того же места.</p>
    </div>
  </div>

  <figure class="shot">
    <img src="/screenshot-player-v2.jpg" width="2103" height="1187" loading="lazy" decoding="async"
         alt="Интерфейс Float Radio: поиск станций, рекомендованные станции, мировой эфир и панель плеера с LED-спектром" />
    <figcaption>Так выглядит Float Radio: поиск и фильтры, рекомендованные станции, популярный мировой эфир и панель плеера с LED-спектром.</figcaption>
  </figure>

  <h2>Откуда берутся радиостанции</h2>
  <p>Float Radio не создаёт собственный каталог и не хранит аудио. Список станций приходит из открытых источников:</p>
  <ul>
    <li><strong>Radio Browser</strong> — некоммерческий открытый каталог интернет-радиостанций (API <a href="https://api.radio-browser.info" rel="nofollow noopener" target="_blank">api.radio-browser.info</a>). Здесь хранятся названия, жанры, страны, битрейты и адреса потоков.</li>
    <li><strong>Публичные потоки станций</strong> — SomaFM, Radio Paradise, Radio France, KEXP, SRG SSR и других вещателей, которые сами публикуют свои адреса для открытого прослушивания.</li>
    <li><strong>Ваши собственные плейлисты</strong> — M3U-файлы и прямые ссылки, которые вы добавляете вручную. Они хранятся только в вашем браузере (или в вашем аккаунте).</li>
  </ul>
  <p>Мы автоматически проверяем доступность станций и скрываем те, что перестали отвечать, но каталог обновляется сторонним сервисом — поэтому часть ссылок может устаревать. Если станция не играет, попробуйте другую из того же <a href="/genre/pop/">жанра</a> или <a href="/country/ru/">страны</a>.</p>

  <h2 id="dmca">Авторские права и DMCA</h2>
  <p>Сайт не хранит, не копирует и не ретранслирует музыкальные произведения. Float Radio — это плеер, который открывает прямые ссылки на публичные эфиры. Все права на музыку, передачи и торговые марки принадлежат соответствующим радиостанциям и правообладателям.</p>
  <p>Если вы правообладатель и считаете, что какая-то станция нарушает ваши права, напишите нам — мы уберём её из каталога в течение 72 часов. В обращении укажите:</p>
  <ul>
    <li>название станции и ссылку на её страницу на сайте;</li>
    <li>произведение или контент, права на который нарушаются;</li>
    <li>подтверждение ваших прав и контактные данные для ответа.</li>
  </ul>

  <h2 id="contacts">Контакты</h2>
  <div class="card">
    <p style="margin:0 0 8px">Связь по любым вопросам — от сообщений о нерабочих станциях до предложений о сотрудничестве:</p>
    <p style="margin:0"><a href="mailto:hello@float-radio.com">hello@float-radio.com</a></p>
    <p style="margin:10px 0 0;color:var(--muted);font-size:14px">Отвечаем в течение 2–3 рабочих дней. По вопросам авторских прав — в письме добавьте тему «DMCA».</p>
  </div>

  <h2 id="privacy">Конфиденциальность</h2>
  <p>Для подключений из 27 стран ЕС аналитика включается только после согласия; вне ЕС — по умолчанию с возможностью отказа. При неизвестной стране требуется согласие. Вебвизор отключён. Подробнее о данных и сервисах — <a href="/privacy/">в проекте политики конфиденциальности</a>. <a href="/privacy/#choices" data-fr-consent-open>Настройки аналитики</a>.</p>

  <h2>Частые вопросы</h2>
  <details><summary>Float Radio — это легально?</summary><p>Сайт не хранит и не транслирует аудио. Это плеер, который открывает публичные потоки из открытого каталога Radio Browser. Права на музыку принадлежат радиостанциям и правообладателям.</p></details>
  <details><summary>Нужна ли регистрация?</summary><p>Нет. Избранное, история и M3U-плейлисты сохраняются в браузере, а при входе через аккаунт — синхронизируются между устройствами.</p></details>
  <details><summary>Почему станция не играет?</summary><p>Станция временно недоступна или сменила адрес потока. Попробуйте другую станцию того же жанра.</p></details>
  <details><summary>Как добавить свою радиостанцию?</summary><p>Раздел «Свои» → добавьте прямой адрес потока (MP3, AAC или HLS) либо загрузите M3U-плейлист.</p></details>

  <h2>С чего начать</h2>
  <div class="grid g4">
    ${GENRES.slice(0, 8).map((g) => `<a class="chip" href="/genre/${g.slug}/">${g.title}</a>`).join('\n    ')}
  </div>
  <p style="margin-top:24px"><a class="btn btn-primary" href="/">Включить радио</a></p>
</main>
`;

/* ───────────────────────────── 404 ───────────────────────────── */

const NOT_FOUND_TITLE = 'Страница не найдена — Float Radio';
const NOT_FOUND_DESC =
  'Такой страницы нет. Найдите радиостанцию по названию, жанру или стране — или вернитесь в плеер Float Radio.';

const notFoundLd = `<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "WebPage",
  "name": ${JSON.stringify(NOT_FOUND_TITLE)},
  "inLanguage": "ru",
  "isPartOf": { "@type": "WebSite", "name": "${SITE_NAME}", "url": "${SITE}/" }
}
</script>`;

const notFoundBody = `
<main class="wrap">
  <div class="err">404</div>
  <h1>Такой страницы нет</h1>
  <p class="lead">Возможно, ссылка устарела или в адресе опечатка. Найти нужное можно через поиск — он ищет по названию, жанру и стране.</p>

  <form class="search" action="/" method="get" role="search">
    <input type="search" name="q" placeholder="Название станции, жанр или страна…" aria-label="Поиск радиостанции" autofocus />
    <button type="submit">Найти</button>
  </form>

  <h2>Популярные жанры</h2>
  <div class="grid g4">
    ${GENRES.slice(0, 12).map((g) => `<a class="chip" href="/genre/${g.slug}/">${g.title}</a>`).join('\n    ')}
  </div>

  <h2>Популярные страны</h2>
  <div class="grid g4">
    <a class="chip" href="/country/by/">Беларусь</a>
    <a class="chip" href="/country/ru/">Россия</a>
    <a class="chip" href="/country/de/">Германия</a>
    <a class="chip" href="/country/us/">США</a>
    <a class="chip" href="/country/fr/">Франция</a>
    <a class="chip" href="/country/gb/">Великобритания</a>
    <a class="chip" href="/country/ua/">Украина</a>
    <a class="chip" href="/country/pl/">Польша</a>
    <a class="chip" href="/country/it/">Италия</a>
    <a class="chip" href="/country/es/">Испания</a>
    <a class="chip" href="/country/jp/">Япония</a>
    <a class="chip" href="/country/fi/">Финляндия</a>
    <a class="chip" href="/country/ec/">Эквадор</a>
    <a class="chip" href="/country/ma/">Марокко</a>
  </div>

  <h2>Полезное</h2>
  <p>
    <a href="/">Плеер</a> ·
    <a href="/about/">О проекте</a> ·
    <a href="/m3u/">Свои M3U-плейлисты</a>
  </p>
</main>
`;

/* ───────────────────────────── запись ───────────────────────────── */

function writePage(relPath, html) {
  const full = join(PUBLIC, relPath);
  mkdirSync(dirname(full), { recursive: true });
  writeFileSync(full, html, 'utf8');
  console.log('✓', relPath, `${(Buffer.byteLength(html) / 1024).toFixed(1)} KB`);
}

writePage(
  'about/index.html',
  head({
    title: ABOUT_TITLE,
    description: ABOUT_DESC,
    canonical: `${SITE}/about/`,
    extraLd: aboutLd,
    // Английская версия той же страницы — /en/about/ (её пишет
    // generate-en-about.mjs). Без этих тегов Google считал страницы
    // дублями, а переключатель языка вёл на главную.
    alternates: `<link rel="alternate" hreflang="ru" href="${SITE}/about/" />
<link rel="alternate" hreflang="en" href="${SITE}/en/about/" />
<link rel="alternate" hreflang="x-default" href="${SITE}/about/" />`,
  }) + aboutBody + footer()
);

// 404.html здесь НЕ пишется: его генерирует seo/generate-station-pages.mjs —
// на двух языках (public/404.html и public/en/404.html) и с автопереключением
// на английскую версию для адресов /en/… .
// Иначе этот скрипт, запущенный после, затирал русскую 404 старой версией.

console.log('\nГотово. 404.html генерирует seo/generate-station-pages.mjs.');

