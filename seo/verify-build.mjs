// Проверка сборки: ищет то, что чаще всего ломается молча.
// Запуск: node seo/verify-build.mjs (входит в npm run build)
import { readFileSync, existsSync, readdirSync } from "node:fs";
import { verifySeoLinks } from "./verify-seo-links.mjs";

let failed = 0;
const fail = (msg) => { console.error("✗ " + msg); failed++; };
const ok = (msg) => console.log("✓ " + msg);

// 1. Обязательные файлы
for (const f of ["public/404.html", "public/en/404.html", "public/sitemap.xml", "public/_station-slugs.json"]) {
  existsSync(f) ? ok(f) : fail(`нет файла ${f}`);
}

// 2. Главная ловушка Cloudflare Pages: файл БЕЗ расширения отдаётся как
//    application/octet-stream, и браузер предлагает его скачать вместо того,
//    чтобы показать страницу. Так было с public/en/404 — из-за него кнопка EN
//    на 404 открывала диалог сохранения. Проверяем, что таких файлов нет.
if (existsSync("public/en/404")) {
  fail("есть public/en/404 без расширения — Cloudflare отдаст его как octet-stream (скачивание)");
} else {
  ok("нет файлов без расширения (/en/404 убран)");
}

// 3. 404 не должна ссылаться на /en/404/ и не должна редиректить на неё.
{
  const html = readFileSync("public/404.html", "utf8");
  if (html.includes("/en/404/")) {
    fail("в public/404.html осталась ссылка/редирект на /en/404/");
  } else {
    ok("404 без ссылок на /en/404/");
  }
  if (!html.includes("data-ru") || !html.includes("data-en")) {
    fail("в 404 нет двуязычных блоков (data-ru / data-en)");
  } else {
    ok("404 двуязычная в одном файле");
  }
}

// 4. Ссылки переключения языка не должны вести на файл без расширения.
for (const page of ["public/404.html", "public/en/404.html"]) {
  if (!existsSync(page)) continue;
  const html = readFileSync(page, "utf8");
  const langHrefs = [...html.matchAll(/class="lang"[^>]*href="([^"]+)"/g)].map((m) => m[1]);
  for (const h of langHrefs) {
    const clean = h.split("?")[0];
    const last = clean.split("/").filter(Boolean).pop() || "";
    if (!/\./.test(last)) {
      fail(`${page}: переключатель языка ведёт на ${h} — файл без расширения скачается`);
    } else {
      ok(`${page}: переключатель языка → ${h}`);
    }
  }
}

// 4b. _redirects не должен создавать петлю: Cloudflare сам делает
//     308 /x.html → /x, поэтому правило «/x → /x.html» зацикливает редирект
//     (именно так «не работал» /en/404/).
if (existsSync("public/_redirects")) {
  const redirects = readFileSync("public/_redirects", "utf8")
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith("#"));
  const loops = redirects.filter((line) => {
    const [from, to] = line.split(/\s+/);
    return from && to && `${from}.html` === to;
  });
  if (loops.length > 0) {
    fail(`_redirects зациклит редирект (Cloudflare снимает .html): ${loops.join(", ")}`);
  } else {
    ok("_redirects без петель вида /x → /x.html");
  }
}

// 4c. В _redirects не должно быть шаблонных подстановок и непарсерных
//     комментариев «//» — Cloudflare читает их как правила.
if (existsSync("public/_redirects")) {
  const txt = readFileSync("public/_redirects", "utf8");
  const bad = [];
  if (/\$\{/.test(txt)) bad.push("подстановки вида доллар-скобки");
  if (/^\s*\/\//m.test(txt)) bad.push("комментарии // (в _redirects только #)");
  bad.length ? fail(`_redirects: ${bad.join(", ")} — Cloudflare сломает маршрутизацию`) : ok("_redirects безопасен для парсера");
}

// 4d. Кнопка плеера на 404 — живая ссылка (без JS href подставляется в разметке).
for (const page of ["public/404.html", "public/en/404.html"]) {
  if (!existsSync(page)) continue;
  const html = readFileSync(page, "utf8");
  const m = html.match(/<a class="btn-open"[^>]*>/);
  if (!m) fail(`${page}: нет кнопки плеера`);
  else if (!/data-player-btn/.test(m[0])) fail(`${page}: кнопка плеера без data-player-btn`);
  else ok(`${page}: кнопка плеера управляется скриптом`);
}

// 5. Страницы станций: их должно быть столько же, сколько в карте слагов
let count = 0;
if (existsSync("public/station")) count = readdirSync("public/station").length;
count > 100 ? ok(`страниц станций: ${count}`) : fail(`страниц станций слишком мало: ${count}`);
if (existsSync("public/en/station") && readdirSync("public/en/station").length !== count) {
  fail("русских и английских страниц станций разное количество");
} else {
  ok("ru/en страницы станций совпадают по количеству");
}

// 6. Битые «...»-заглушки в разметке (были в index.html)
const index = readFileSync("index.html", "utf8");
if (/^\s*\.\.\.\s*$/m.test(index)) fail("в index.html осталась строка-заглушка ...");
else ok("index.html без заглушек");

// 7. Английские статические страницы: /en/about/ (Contacts, DMCA).
//    Раньше кнопки в подвале английской версии вели на русскую /about/.
if (existsSync("public/en/about/index.html")) {
  const enAbout = readFileSync("public/en/about/index.html", "utf8");
  if (!/id="dmca"/.test(enAbout) || !/id="contacts"/.test(enAbout)) {
    fail("в /en/about/ нет якорей #contacts или #dmca");
  } else {
    ok("/en/about/ на месте (Contacts + DMCA)");
  }
} else {
  fail("нет public/en/about/index.html — Contacts/DMCA в EN ведут на русскую страницу");
}

// 8. Ссылки на станции в статической главной должны вести на существующие файлы.
//    Раньше слаг «самодельный» (<slug>-<id8>) не совпадал с картой
//    _station-slugs.json — карточки вели на 404.
try {
  const html = readFileSync("index.html", "utf8");
  const hrefs = [...html.matchAll(/href="\/station\/([^"]+)\/"/g)].map((m) => m[1]);
  const broken = hrefs.filter((h) => !existsSync(`public/station/${h}/index.html`));
  if (broken.length > 0) fail(`в главной ${broken.length} ссылок на несуществующие станции (${broken.slice(0, 3).join(", ")})`);
  else if (hrefs.length > 0) ok(`ссылки на станции в главной: ${hrefs.length}, все живые`);
} catch {
  /* index.html может отсутствовать на этапе до сборки */
}

// 9. Иллюстрация на обеих 404 и экране непредвиденной ошибки плеера.
{
  const imagePath = "/seo-assets/error-radio.jpg";
  if (!existsSync("public" + imagePath)) fail("нет иллюстрации страниц ошибок: " + imagePath);
  else ok("иллюстрация страниц ошибок на месте");
  for (const page of ["public/404.html", "public/en/404.html", "src/components/ErrorBoundary.tsx"]) {
    if (!existsSync(page) || !readFileSync(page, "utf8").includes('src="' + imagePath + '"')) {
      fail("нет иллюстрации в " + page);
    } else ok("иллюстрация: " + page);
  }
}

try { verifySeoLinks(); } catch (error) { fail(error.message); }

if (failed > 0) {
  console.error(`\nСборка проверена: ${failed} проблем(ы). Исправьте перед деплоем.`);
  process.exit(1); // stop deployment when generated links or SEO metadata are broken
}
console.log("\nПроверка сборки пройдена.");
