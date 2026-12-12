// Offline regression for the actual footer: no radio/provider/network calls.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { build } from 'esbuild';
import { JSDOM } from 'jsdom';
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { renderToStaticMarkup } from 'react-dom/server';
const require = createRequire(import.meta.url);
const translatedCountries = Object.keys(JSON.parse(fs.readFileSync('seo/texts.en.json', 'utf8')).countries);
const countryInventory = JSON.parse(fs.readFileSync('src/data/countryLinks.json', 'utf8'));
const ruCountries = JSON.parse(fs.readFileSync('seo/texts.json', 'utf8')).countries;
const enCountries = JSON.parse(fs.readFileSync('seo/texts.en.json', 'utf8')).countries;
assert.equal(countryInventory.length, 99);
assert.equal(new Set(countryInventory.map(c => c.code)).size, 99);
assert.deepEqual(countryInventory.map(c => c.code).sort(), Object.keys(ruCountries).sort());
assert.deepEqual(countryInventory.map(c => c.code).sort(), translatedCountries.slice().sort());
for (const c of countryInventory) {
 assert.equal(c.label, ruCountries[c.code].nameRu); assert.equal(c.labelEn, enCountries[c.code].name);
 for (const prefix of ['', 'en/']) assert(fs.existsSync(`public/${prefix}country/${c.code}/index.html`));
}
const copy = JSON.parse(fs.readFileSync('src/data/siteIntroduction.json', 'utf8'));
const genres = JSON.parse(fs.readFileSync('src/data/styleLinks.json', 'utf8'));
const compiled = await build({ entryPoints: ['src/components/SiteFooter.tsx'], bundle: true, write: false, packages: 'external', platform: 'node', format: 'cjs', plugins: [{ name: 'footer-i18n', setup(b) {
  b.onResolve({ filter: /\/i18n$/ }, () => ({ path: 'i18n', namespace: 'test' }));
  b.onLoad({ filter: /.*/, namespace: 'test' }, () => ({ contents: 'export const useI18n=()=>({isEn:globalThis.__footerEn,t:s=>s});' }));
} }] });
const module = { exports: {} }; new Function('require', 'module', 'exports', compiled.outputFiles[0].text)(require, module, module.exports);
const Footer = module.exports.SiteFooter;
for (const en of [false, true]) {
  globalThis.__footerEn = en;
  const markup = renderToStaticMarkup(React.createElement(Footer));
  const doc = new JSDOM(markup).window.document;
  assert.equal(doc.querySelectorAll('footer').length, 1);
  assert.equal(doc.querySelectorAll('h1').length, 0);
  assert.equal(doc.querySelector('[data-footer-intro-heading]').textContent, copy[en ? 'en' : 'ru'].heading);
  assert.equal(doc.querySelector('[data-footer-intro]').textContent, copy[en ? 'en' : 'ru'].intro);
  assert.deepEqual([...doc.querySelectorAll('[data-footer-features] li span')].map(el => el.textContent), copy[en ? 'en' : 'ru'].bullets);
  const styles = [...doc.querySelectorAll('[data-footer-genre]')], countries = [...doc.querySelectorAll('[data-footer-country]')];
  assert.equal(styles.length, 35); assert.equal(countries.length, 99);
  assert.deepEqual(styles.map(a => a.dataset.footerGenre), genres.map(g => g.slug));
  for (const a of styles) assert.equal(a.getAttribute('href'), `${en ? '/en' : ''}/genre/${encodeURIComponent(a.dataset.footerGenre)}/`);
  assert.deepEqual(countries.slice(0, 6).map(a => a.dataset.footerCountry), ['ru','us','de','fr','gb','ua']);
  const labels = countryInventory.map(c => ({ ...c, name: en ? c.labelEn : c.label }));
  const expectedOrder = [...labels.slice(0, 6), ...labels.slice(6).sort((a,b) => a.name.localeCompare(b.name, en ? 'en' : 'ru'))];
  assert.deepEqual(countries.map(a => a.textContent), expectedOrder.map(c => c.name));
  const countryNav = doc.querySelector('[data-footer-expand=countries]').closest('nav');
  assert.equal(countryNav.querySelector('.fr-footer-count').textContent, '99');
  assert(countryNav.querySelector('summary').textContent.includes('(93)'));
  assert(!countryNav.querySelector('details').open);
  for (const a of countries) assert.equal(a.getAttribute('href'), `${en && translatedCountries.includes(a.dataset.footerCountry) ? '/en' : ''}/country/${a.dataset.footerCountry}/`);
  assert.equal(doc.querySelector('[data-footer-expand=genres]').querySelectorAll('a').length, 29);
  assert.equal(doc.querySelector('[data-footer-expand=countries]').querySelectorAll('a').length, 93);
  const hrefs = [...doc.querySelectorAll('a')].map(a => a.getAttribute('href'));
  for (const href of [`${en ? '/en' : ''}/about/`, `${en ? '/en' : ''}/about/#contacts`, `${en ? '/en' : ''}/about/#dmca`, `${en ? '/en' : ''}/privacy/`, `${en ? '/en' : ''}/privacy/#choices`, '/sitemap.xml', 'https://www.radio-browser.info', 'https://t.me/floatradio_music']) assert(hrefs.includes(href));
  const channelLink = doc.querySelector('[data-footer-telegram-channel]');
  assert(channelLink); assert.equal(channelLink.textContent, en ? 'Telegram channel' : 'Канал в Telegram');
  assert.equal(channelLink.target, '_blank'); assert.equal(channelLink.rel, 'noopener noreferrer');
  assert(doc.querySelector('[data-fr-consent-open]')); assert.equal(doc.querySelectorAll('[data-footer-action]').length, 3);
  assert(!markup.includes('Тысячи станций мира')); assert(!markup.includes('без регистрации и рекламы'));
}
const dom = new JSDOM('<div id="root"></div>', { url: 'https://float-radio.com/' });
const originalFetch = globalThis.fetch;
Object.assign(globalThis, { window: dom.window, document: dom.window.document, IS_REACT_ACT_ENVIRONMENT: true });
globalThis.fetch = () => assert.fail('Footer must not make network/provider calls');
let width = 390;
dom.window.HTMLElement.prototype.getBoundingClientRect = () => ({ width, height: 1, top: 0, right: width, bottom: 1, left: 0, x: 0, y: 0, toJSON() {} });
const root = createRoot(document.getElementById('root')), actions = [], selections = [];
let prevented;
document.addEventListener('click', e => { prevented = e.defaultPrevented; e.preventDefault(); });
const props = { onUploadM3U: () => actions.push('upload'), onSuggestStation: () => actions.push('station'), onSuggestGenre: () => actions.push('genre'), onOpenGenre: x => selections.push(x), onOpenCountry: x => selections.push(x) };
try {
  globalThis.__footerEn = false;
  await act(async () => root.render(React.createElement(Footer, props)));
  const details = [...document.querySelectorAll('details')]; assert(details.every(el => !el.open));
  for (const a of document.querySelectorAll('[data-footer-genre],[data-footer-country]')) {
    await act(async () => a.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true, cancelable: true })));
    assert.equal(prevented, true); assert.equal(selections.at(-1).href, a.getAttribute('href'));
  }
  assert.equal(selections.length, 134);
  const selectedCount = selections.length;
  for (const key of ['ctrlKey', 'metaKey', 'shiftKey', 'altKey']) for (const selector of ['[data-footer-genre]', '[data-footer-country]']) {
    await act(async () => document.querySelector(selector).dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true, cancelable: true, [key]: true })));
    assert.equal(prevented, false);
  }
  assert.equal(selections.length, selectedCount);
  for (const button of document.querySelectorAll('[data-footer-action]')) await act(async () => button.click());
  assert.deepEqual(actions, ['upload', 'station', 'genre']);
  details[0].open = true;
  await act(async () => window.dispatchEvent(new dom.window.Event('resize'))); assert(details[0].open, 'same-width event must not close user-expanded list');
  globalThis.__footerEn = true; await act(async () => root.render(React.createElement(Footer, props))); assert(details[0].open, 'language switch keeps expanded state');
  width = 1000; await act(async () => window.dispatchEvent(new dom.window.Event('resize'))); assert(details[0].open); assert(!details[1].open, '99-country list stays collapsed until the user expands it');
  details[1].open = true; width = 450; await act(async () => window.dispatchEvent(new dom.window.Event('resize'))); assert(details[1].open, 'country list keeps native user state across breakpoints');
  width = 1000; await act(async () => window.dispatchEvent(new dom.window.Event('resize')));
  details[1].open = false; await act(async () => window.dispatchEvent(new dom.window.Event('resize'))); assert(!details[1].open, 'content resize must not undo native user toggle');
  width = 450; await act(async () => window.dispatchEvent(new dom.window.Event('resize'))); assert(details.every(el => !el.open));
  await act(async () => root.unmount());
} finally { globalThis.fetch = originalFetch; dom.window.close(); delete globalThis.__footerEn; }
const app = fs.readFileSync('src/App.tsx', 'utf8');
assert.equal((app.match(/<SiteFooter\s/g) || []).length, 1);
assert(!app.includes('Know a station that is missing?'), 'duplicate suggestion card consolidated into footer action');
assert(!app.includes('siteIntroduction'), 'no introduction block above the catalogue');
console.log('PASS actual footer: approved RU/EN copy, all 35 genres/99 countries with original hrefs in SSR/DOM; source/legal/privacy and three callbacks retained.');
console.log('PASS normal in-app description clicks/native modified clicks, responsive details/user state/language persistence, no duplicate intro/suggestion card and zero network calls.');
