import {loadStationCatalog} from './station-catalog.mjs';
import {selectCountryCandidates,countryPlayHref} from '../src/utils/countrySelection.mjs';
import {build} from 'esbuild';
import fs from 'node:fs';
const esc=v=>String(v??'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');
let catalog;
export const countryCandidates=cc=>selectCountryCandidates(catalog||=(loadStationCatalog()),cc,10);
export async function prepareCountryBrowserAssets(){
 await build({entryPoints:['src/countryBrowse.ts'],bundle:true,format:'esm',platform:'browser',target:'es2020',minify:true,outfile:'public/country-browse.js',legalComments:'none'});
 fs.copyFileSync('src/countryBrowse.css','public/country-browse.css');
}
export function renderCountryBrowser(stations,cc,lang,slugs){
 const en=lang==='en',code=cc.toUpperCase(),all='/?country='+code+'&lang='+lang;
 return `<section data-country-browser data-country="${esc(code)}" data-language="${lang}" aria-label="${en?'Stations in this country':'Станции страны'}">
 <h2 data-country-count>${en?'Stations in this selection':'Станций в подборке'}: ${stations.length}</h2>
 <p class="country-note">${en?'Saved HTTPS catalogue selection, ordered by source popularity (click count), not a national audience ranking. Availability can change.':'Сохранённая подборка HTTPS-ссылок по популярности в источнике (числу кликов), не национальный рейтинг аудитории. Доступность меняется.'}</p>
 <div class="country-actions"><button type="button" data-country-refresh>${en?'Refresh selection':'Обновить подборку'}</button><button type="button" data-country-more>${en?'Show more':'Показать ещё'}</button><a href="${esc(all)}">${en?'All stations in this country':'Все станции этой страны'} →</a></div>
 <p class="country-note" role="status" aria-live="polite" data-country-status>${en?'Saved selection. Refresh to request the current catalogue.':'Сохранённая подборка. Обновите её для запроса актуального каталога.'}</p>
 <div class="country-grid" data-country-list>${stations.map(s=>{const slug=slugs.get(s.stationuuid);const info=slug?`/${en?'en/':''}station/${slug}/`:null;return `<article class="country-station" data-country-station data-uuid="${esc(s.stationuuid)}" data-name="${esc(s.name)}"><h3>${esc(s.name)}</h3><p class="country-note">${esc(code)}</p><div class="country-actions"><a class="country-listen" data-country-play href="${esc(countryPlayHref(s.stationuuid,code,lang))}">▶ ${en?'Listen':'Слушать'}</a>${info?`<a data-country-info href="${esc(info)}">${en?'Station information':'О станции'}</a>`:''}</div></article>`;}).join('')}</div>
 <noscript><p>${en?'Live refresh requires JavaScript. The saved links above and full country catalogue remain available.':'Обновление требует JavaScript. Сохранённые ссылки и каталог страны доступны выше.'}</p></noscript></section>`;
}
