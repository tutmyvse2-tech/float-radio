// FIX61: offline self-hosted font release gate, no provider calls or downloads.
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
const root = process.argv.includes('--dist') ? 'dist' : 'public';
const dir = path.join(root, 'fonts');
const external = new RegExp('fonts\\.(?:googleapis|gstatic)\\.com', 'i');
const sources = JSON.parse(fs.readFileSync(path.join(dir, 'SOURCES.json'), 'utf8'));
const sha = b => crypto.createHash('sha256').update(b).digest('hex');
for (const file of sources.files) {
  const data = fs.readFileSync(path.join(dir, file.file));
  assert.equal(sha(data), file.sha256, `Font/license integrity: ${file.file}`);
  if (file.file.endsWith('.woff2')) assert.equal(data.subarray(0, 4).toString(), 'wOF2');
  else assert.match(data.toString(), /SIL OPEN FONT LICENSE/);
}
for (const [cssFile, counts] of [['fonts.css', 38], ['jakarta.css', 20]]) {
  const css = fs.readFileSync(path.join(dir, cssFile), 'utf8');
  assert(!external.test(css), `${cssFile}: external host`);
  const blocks = [...css.matchAll(/@font-face\s*\{([^}]+)\}/g)];
  assert.equal(blocks.length, counts);
  for (const [, block] of blocks) {
    assert.match(block, /font-display:\s*swap/);
    assert.match(block, /font-style:\s*normal/);
    assert.match(block, /unicode-range:/);
    const url = block.match(/url\(([^)]+)\)/)?.[1];
    assert(url?.startsWith('/fonts/') && !url.includes('..'));
    assert(fs.existsSync(path.join(root, url.slice(1))), `Missing font: ${url}`);
  }
}
let htmlCount = 0, localFontPages = 0;
function visit(dir) {
  for (const item of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, item.name);
    if (item.isDirectory()) visit(p);
    else if (/\.(?:html|css|js)$/.test(p)) {
      const text = fs.readFileSync(p, 'utf8');
      assert(!external.test(text), `External font host: ${p}`);
      if (p.endsWith('.html')) {
        htmlCount++;
        for (const [, href] of text.matchAll(/<link\b[^>]*href="(\/fonts\/[^"]+)"[^>]*>/g)) {
          assert(fs.existsSync(path.join(root, href.slice(1))), `Missing stylesheet: ${p}`);
          localFontPages++;
        }
      }
    }
  }
}
visit(root);
if (root === 'public') {
  const index = fs.readFileSync('index.html', 'utf8');
  assert(!external.test(index));
  assert(index.includes('/fonts/fonts.css'));
  for (const name of ['generate-static-pages', 'generate-station-pages', 'generate-en-pages', 'generate-en-about', 'generate-seo-pages']) {
    const source = fs.readFileSync(`seo/${name}.mjs`, 'utf8');
    assert(!external.test(source), `Generator can reintroduce font host: ${name}`);
    assert(source.includes('/fonts/jakarta.css'));
  }
}
assert(htmlCount > 3800 && localFontPages > 3800, 'Generated page coverage unexpectedly reduced');
console.log(`PASS self-hosted fonts ${root}: ${htmlCount} HTML, ${localFontPages} local font links; 10 WOFF2 + 2 OFL hashes; no external font hosts in HTML/CSS/JS.`);
