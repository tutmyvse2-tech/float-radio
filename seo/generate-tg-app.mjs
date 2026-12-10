// Telegram Mini App entry (/tg/): same shared React app, no SEO shell, noindex.
import fs from 'node:fs';

const dist = process.argv.includes('--dist');
const input = dist ? 'dist/index.html' : 'index.html';
const output = dist ? 'dist/tg/index.html' : 'public/tg/index.html';

let html = fs.readFileSync(input, 'utf8');

html = html.replace(/<html([^>]*)class="([^"]*)"/, '<html$1class="$2 fr-tg-app"');
if (!html.includes('fr-tg-app')) {
  html = html.replace(/<html/, '<html class="fr-tg-app"');
}

if (/<meta name="robots"[^>]*>/i.test(html)) {
  html = html.replace(/<meta name="robots"[^>]*>/i, '<meta name="robots" content="noindex, nofollow" />');
} else {
  html = html.replace('</head>', '  <meta name="robots" content="noindex, nofollow" />\n  </head>');
}

html = html.replace(/\s*<link rel="canonical"[^>]*>/gi, '');

const tgScript = '  <script src="https://telegram.org/js/telegram-web-app.js"></script>\n  ';
if (!html.includes('telegram-web-app.js')) {
  html = html.replace('</head>', `${tgScript}</head>`);
}

const rootStart = html.indexOf('<div id="root">');
if (rootStart < 0) throw Error('Telegram entry: source application root not found');
const bodyEntry = html.indexOf('<script type="module"', rootStart);
const legal = html.indexOf('<!-- FR LEGAL START -->', rootStart);
const boundary = [bodyEntry, legal, html.indexOf('</body>', rootStart)].filter(i => i >= 0).sort((a, b) => a - b)[0];
const rootEnd = html.lastIndexOf('</div>', boundary);
if (rootEnd < rootStart) throw Error('Telegram entry: closing application root not found');
html = html.slice(0, rootStart) + '<div id="root"></div>\n    ' + html.slice(rootEnd + 6);

if (dist && html.includes('src="/src/main.tsx"')) {
  throw Error('Telegram entry: source entry leaked into dist');
}

fs.mkdirSync(output.slice(0, output.lastIndexOf('/')), { recursive: true });
fs.writeFileSync(output, html);
console.log(`PASS ${output}: Telegram Mini App entry (noindex, clean root, telegram-web-app.js).`);
