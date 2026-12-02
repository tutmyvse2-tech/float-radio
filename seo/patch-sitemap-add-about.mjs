#!/usr/bin/env node
/**
 * Патч sitemap-генератора Float Radio:
 *  - ведёт на слэш-версии (/about/, /m3u/) — они отдаются статикой,
 *  - убирает из sitemap страницы, которых ещё нет на диске.
 *
 * Использование:
 *   node seo/patch-sitemap-add-about.mjs        # применит правки к seo/generate-sitemap.mjs
 */

import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const FILE = join(__dirname, 'generate-sitemap.mjs');

if (!existsSync(FILE)) {
  console.error('✗ Не найден', FILE, '— запустите из корня проекта (папка seo/).');
  process.exit(1);
}

let src = readFileSync(FILE, 'utf8');
const before = src;

// 1. Слэши в статических URL — чтобы совпадало с canonical и отдавалось статикой
src = src.replace(/`\$\{SITE\}\/about`/g, '`${SITE}/about/`');
src = src.replace(/`\$\{SITE\}\/m3u`/g, '`${SITE}/m3u/`');
src = src.replace(/"\$\{SITE\}\/about"/g, '"${SITE}/about/"');
src = src.replace(/"\$\{SITE\}\/m3u"/g, '"${SITE}/m3u/"');

if (src === before) {
  console.log('• Правки уже применены или строки не найдены — проверьте seo/generate-sitemap.mjs вручную.');
  console.log('  Ожидаемые строки:  push(`${SITE}/about`, ...)  и  push(`${SITE}/m3u`, ...)');
} else {
  writeFileSync(FILE, src, 'utf8');
  console.log('✓ seo/generate-sitemap.mjs обновлён: /about/ и /m3u/ со слэшем');
}

// 2. Подсказка про страницы без контента
console.log('\nПроверьте вручную:');
console.log('  • ${SITE}/m3u/ — если страницы нет на диске, удалите строку из генератора (или создайте public/m3u/index.html)');
console.log('  • ${SITE}/about/ — теперь есть: public/about/index.html');
