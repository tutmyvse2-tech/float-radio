// FIX56: deterministic checks on generated copy; no network or provider calls.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { JSDOM } from 'jsdom';
import { SERVICE_COPY, aboutFaq } from './service-copy.mjs';
const root = process.argv.includes('--dist') ? 'dist' : 'public';
const schemas = doc => [...doc.querySelectorAll('script[type="application/ld+json"]')].flatMap(el => {
  const value = JSON.parse(el.textContent); return Array.isArray(value) ? value : [value];
});
const compareFaq = (doc, visible) => {
  const faq = schemas(doc).find(x => x['@type'] === 'FAQPage'); assert(faq);
  const pairs = faq.mainEntity.map(x => ({ q: x.name, a: x.acceptedAnswer.text }));
  assert.deepEqual(pairs, visible);
  for (const {q,a} of pairs) { assert(doc.body.textContent.includes(q)); assert(doc.body.textContent.includes(a)); }
};
let stations = 0, countries = 0;
for (const lang of ['ru', 'en']) {
  const prefix = lang === 'en' ? 'en/' : '', c = SERVICE_COPY[lang];
  const dom = new JSDOM(fs.readFileSync(path.join(root, prefix+'about/index.html'),'utf8'));
  try {
    const doc = dom.window.document;
    const entries = [...doc.querySelectorAll('details')].map(el => ({q:el.querySelector('summary').textContent,a:el.querySelector('p').textContent}));
    assert.deepEqual(entries,aboutFaq(lang)); compareFaq(doc,entries);
    for (const text of [c.ads,c.account,c.playback,c.pip]) assert(doc.body.textContent.includes(text));
    assert(!/без рекламы в эфире|no ads in the stream|sign in to sync|при входе через аккаунт — синхронизируются/.test(doc.body.textContent));
    // Contacts, original DMCA promise and privacy policy were not removed or finalised.
    assert(doc.querySelector('#contacts')); assert(doc.querySelector('#dmca'));
    assert(doc.body.textContent.includes('72')); assert(doc.querySelector(`a[href="/${prefix}privacy/"]`));
  } finally { dom.window.close(); }
  for (const entry of fs.readdirSync(path.join(root,prefix+'station'),{withFileTypes:true})) {
    if (!entry.isDirectory()) continue;
    const html = fs.readFileSync(path.join(root,prefix+'station',entry.name,'index.html'),'utf8');
    if (entry.name === 'peace-fm-ce8350cc') {
      assert(html.includes('data-station-visual')); // FIX55 editorial and art remain on the explicit path.
      continue;
    }
    // Do not retain thousands of JSDOM documents during a production build.
    // Generated station markup has a fixed escaped FAQ layout: parse every actual
    // block and compare its text with the parsed JSON-LD, not a copied FAQ array.
    for (const text of [c.ads,c.account,c.playback,c.pip,c.unavailable]) assert(html.includes(text),entry.name);
    const decode = value => value.replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&amp;/g,'&');
    const visible = [...html.matchAll(/<div class="card" style="margin-bottom:10px"><b>(.*?)<\/b><p[^>]*>(.*?)<\/p><\/div>/g)]
      .map(m => ({q:decode(m[1]),a:decode(m[2])}));
    assert.equal(visible.length,3,entry.name);
    const blocks=[...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map(m=>JSON.parse(m[1]));
    const faq=blocks.find(x=>x['@type']==='FAQPage');assert(faq);
    assert.deepEqual(faq.mainEntity.map(x=>({q:x.name,a:x.acceptedAnswer.text})),visible,entry.name);
    stations++;
  }
  for (const entry of fs.readdirSync(path.join(root,prefix+'country'),{withFileTypes:true})) {
    if(!entry.isDirectory())continue;
    const html=fs.readFileSync(path.join(root,prefix+'country',entry.name,'index.html'),'utf8');
    assert(!/в прямом HTTPS-эфире без рекламы|no ads in the stream/.test(html));
    if(lang==='ru')assert(!/Эфир запустится сразу|обеспечивает мгновенный запуск|Float Radio мгновенно|поверх любых окон|поверх других программ/.test(html),entry.name);
    countries++;
  }
}
const home=fs.readFileSync(root==='dist'?'dist/index.html':'index.html','utf8');
assert(home.includes(SERVICE_COPY.ru.ads));assert(home.includes(SERVICE_COPY.ru.pip));assert(home.includes(SERVICE_COPY.ru.account));
assert(!/без регистрации и рекламы —|без потери качества|плеер останется поверх других программ/.test(home));
console.log(`PASS FIX56: ${stations} generic station pages, ${countries} country pages; exact visible/JSON-LD FAQ parity for RU/EN About and station pages; honest ad/startup/account/PiP copy. Peace FM explicit editorial kept.`);
