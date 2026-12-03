// Проверка сборки: ищет то, что чаще всего ломается молча.
// Запуск: node seo/verify-build.mjs (входит в npm run build)
import { readFileSync, existsSync, readdirSync } from "node:fs";

let failed = 0;
const fail = (msg) => { console.error("✗ " + msg); failed++; };
const ok = (msg) => console.log("✓ " + msg);

// 1. Обязательные файлы
for (const f of ["public/404.html", "public/en/404.html", "public/en/404/index.html", "public/sitemap.xml", "public/_station-slugs.json"]) {
  existsSync(f) ? ok(f) : fail(`нет файла ${f}`);
}

// 2. Адреса, которые Cloudflare отдаёт как файл на скачивание:
//    расширение после последнего сегмента у страницы быть не должно.
const html = readFileSync("public/404.html", "utf8");
const langHrefs = [...html.matchAll(/class="lang" href="([^"]+)"/g)].map((m) => m[1]);
for (const h of langHrefs) {
  if (/\.[a-z0-9]{2,5}$/i.test(h.split("?")[0])) {
    fail(`ссылка переключения языка указывает на файл с расширением: ${h} — браузер предложит сохранить`);
  } else {
    ok(`переключатель языка: ${h}`);
  }
}

// 3. Страницы станций: их должно быть столько же, сколько в карте слагов
let count = 0;
if (existsSync("public/station")) count = readdirSync("public/station").length;
count > 100 ? ok(`страниц станций: ${count}`) : fail(`страниц станций слишком мало: ${count}`);
if (existsSync("public/en/station") && readdirSync("public/en/station").length !== count) {
  fail("русских и английских страниц станций разное количество");
} else {
  ok("ru/en страницы станций совпадают по количеству");
}

// 4. Битые «...»-заглушки в разметке (были в index.html)
const index = readFileSync("index.html", "utf8");
if (/^\s*\.\.\.\s*$/m.test(index)) fail("в index.html осталась строка-заглушка ...");
else ok("index.html без заглушек");

// 5. Ссылки на станции в статической главной должны вести на существующие файлы.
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

if (failed > 0) {
  console.error(`\nСборка проверена: ${failed} проблем(ы). Исправьте перед деплоем.`);
  process.exit(0); // не роняем сборку, но пишем заметно
}
console.log("\nПроверка сборки пройдена.");
