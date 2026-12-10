import {loadCountryBatch,countryCandidates} from './services/countryCatalogue';
import {countryPlayHref} from './utils/countrySelection.mjs';
import type {Station} from './types';
export function attachCountryBrowser(root:HTMLElement){
 const cc=root.dataset.country||'',lang=root.dataset.language==='en'?'en':'ru',en=lang==='en';
 if(!/^[A-Z]{2}$/.test(cc)||root.dataset.ready)return;
 root.dataset.ready='true';
 const refresh=root.querySelector<HTMLButtonElement>('[data-country-refresh]')!,more=root.querySelector<HTMLButtonElement>('[data-country-more]')!,list=root.querySelector<HTMLElement>('[data-country-list]')!,status=root.querySelector<HTMLElement>('[data-country-status]')!,count=root.querySelector<HTMLElement>('[data-country-count]')!;
 let rows:Station[]=[],shown=10,offset=0,hasMore=true,source='seed',controller:AbortController|null=null,slugs:Record<string,string>={};
 let busy=false;
 const text=(ru:string,eng:string)=>en?eng:ru;
 const render=()=>{
  const nodes=rows.slice(0,shown).map(s=>{const card=document.createElement('article');card.className='country-station';card.dataset.countryStation='';card.dataset.uuid=s.stationuuid||s.id;card.dataset.name=s.name;const h=document.createElement('h3');h.textContent=s.name;card.append(h);const actions=document.createElement('div');actions.className='country-actions';const play=document.createElement('a');play.className='country-listen';play.dataset.countryPlay='';play.href=countryPlayHref(s.stationuuid||s.id,cc,lang);play.textContent='▶ '+text('Слушать','Listen');actions.append(play);const slug=slugs[(s.stationuuid||s.id).slice(0,8)];if(slug&&/^[a-z0-9-]+$/.test(slug)){const info=document.createElement('a');info.dataset.countryInfo='';info.href=`/${en?'en/':''}station/${slug}/`;info.textContent=text('О станции','Station information');actions.append(info);}card.append(actions);return card;});
  list.replaceChildren(...nodes);count.textContent=text('Станций в подборке: ','Stations in this selection: ')+nodes.length;more.hidden=shown>=rows.length&&!hasMore;
 };
 const load=async(reset:boolean)=>{
  if(busy)return;busy=true;controller?.abort();const ctrl=new AbortController();controller=ctrl;refresh.disabled=more.disabled=true;status.textContent=text('Загрузка каталога страны…','Loading country catalogue…');
  try{
   if(!reset&&rows.length>shown){shown+=10;render();status.textContent=text('Показаны дополнительные станции той же страны.','More stations from the same country.');return;}
   const result=await loadCountryBatch(cc,reset?0:offset,ctrl.signal,!reset&&source==='saved');
   if(ctrl.signal.aborted)return;
   if(!result.stations.length&&(source==='seed'||(reset&&result.source==='saved'))){status.textContent=text('Новых записей не получено. Сохранённая подборка остаётся доступной.','No new entries were received. The saved selection remains available.');more.hidden=true;return;}
   if(!Object.keys(slugs).length)try{const res=await fetch('/_station-slugs.json',{signal:ctrl.signal});const data=await res.json();if(res.ok&&data&&typeof data==='object'&&!Array.isArray(data))slugs=data;}catch{/* Listen does not require an information page */}
   if(ctrl.signal.aborted)return;
   rows=countryCandidates(reset||source!==result.source?result.stations:[...rows,...result.stations],cc);offset=result.offset;hasMore=result.hasMore;source=result.source;shown=reset?10:shown+10;render();
   status.textContent=result.source==='live'?text('Обновлено по каталогу. Порядок — популярность в источнике, не рейтинг аудитории.','Updated from the catalogue. Ordered by source popularity, not audience ratings.'):text('Свежий каталог недоступен или не дал записей. Показана сохранённая подборка; она может быть неполной.','The live catalogue is unavailable or returned no entries. Showing the saved selection; it may be incomplete.');
  }catch{if(!ctrl.signal.aborted)status.textContent=text('Не удалось обновить. Предыдущая подборка сохранена.','Refresh failed. The previous selection is retained.');}
  finally{if(controller===ctrl){busy=false;refresh.disabled=more.disabled=false;}}
 };
 refresh.addEventListener('click',()=>void load(true));more.addEventListener('click',()=>void load(false));
 window.addEventListener('pagehide',()=>controller?.abort(),{once:true});
}
if(typeof document!=='undefined')document.querySelectorAll<HTMLElement>('[data-country-browser]').forEach(attachCountryBrowser);
