import {getStationSeoHref,useStationSlugMap} from '../utils/stationSlug';
import {loadCountryBatch,resolveCountryStation,countryCandidates} from '../services/countryCatalogue';
import {countryPlayHref} from '../utils/countrySelection.mjs';
import type {Station} from '../types';
import React, { useEffect, useRef, useState } from 'react';
import { useI18n } from '../i18n';
import { useStationDetails } from '../context/StationDetailsContext';
import { countryPageHref, EN_COUNTRY_CODES, type CountrySelection } from '../utils/countryPages';

type CountryCard={name:string;href:string;uuid?:string;station?:Station};
type Content = { paragraphs: string[]; stations: CountryCard[] };
const emptyContent = (): Content => ({ paragraphs: [], stations: [] });
const normalClick = (e: React.MouseEvent) => e.button === 0 && !e.ctrlKey && !e.metaKey && !e.shiftKey && !e.altKey;

/** Existing country descriptions as text, without navigation or a second player. */
export function CountryDetails({ selected, onClose, onSelect }: {
  selected: CountrySelection; onClose: () => void; onSelect: (country: CountrySelection) => void;
}) {
  const { isEn } = useI18n();
  useStationSlugMap();
  const { open: openStation,listen } = useStationDetails();
  const panel = useRef<HTMLDivElement>(null);
  const [content, setContent] = useState<Content>(emptyContent);
  const [rows,setRows]=useState<Station[]>([]),[shown,setShown]=useState(10),[more,setMore]=useState(true),[busy,setBusy]=useState(false),[notice,setNotice]=useState('');
  const [playingId,setPlayingId]=useState('');
  const browse=useRef({offset:0,source:'seed'}),request=useRef<AbortController|null>(null),playRequest=useRef<AbortController|null>(null);
  useEffect(()=>()=>{request.current?.abort();playRequest.current?.abort();},[]);
  const [loading, setLoading] = useState(true), [failed, setFailed] = useState(false);
  const text = (ru: string, en: string) => isEn ? en : ru;
  const href = countryPageHref(selected.code, isEn);
  const russianFallback = isEn && !EN_COUNTRY_CODES.includes(selected.code);
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    panel.current?.querySelector<HTMLButtonElement>('button')?.focus({ preventScroll: true });
    return () => { if (previous?.isConnected) previous.focus({ preventScroll: true }); };
  }, []);
  useEffect(() => {
    const ctrl = new AbortController(); let cancelled = false;
    const timer = setTimeout(() => ctrl.abort(), 10000);
    request.current?.abort();playRequest.current?.abort();setPlayingId('');setRows([]);setShown(10);setMore(true);setBusy(false);setNotice('');browse.current={offset:0,source:'seed'};
    setContent(emptyContent()); setLoading(true); setFailed(false);
    (async () => {
      try {
        if (!/^[a-z]{2}$/.test(selected.code)) throw Error('path');
        const response = await fetch(href, { signal: ctrl.signal, credentials: 'same-origin' });
        if (!response.ok) throw Error('missing');
        const doc = new DOMParser().parseFromString(await response.text(), 'text/html');
        const canonical = doc.querySelector('link[rel="canonical"]')?.getAttribute('href');
        const url = canonical ? new URL(canonical, location.origin) : null;
        if (!url || ![location.origin, 'https://float-radio.com'].includes(url.origin) || url.pathname.replace(/\/$/, '') !== href.replace(/\/$/, '')) throw Error('canonical');
        const paragraphs = [...doc.querySelectorAll('main .prose p')].map(el => el.textContent?.trim() || '').filter(Boolean).slice(0, 20);
        if (!paragraphs.length) throw Error('content');
        const legacy = [...doc.querySelectorAll<HTMLAnchorElement>('main .st-title a,main .cards a.card')].map(a => ({ name: a.querySelector('.nm')?.textContent?.trim() || a.textContent?.trim() || '', href: a.getAttribute('href') || '' })).filter(a => a.name && /^\/(?:en\/)?station\/[a-z0-9-]+\/$/.test(a.href)).slice(0, 10);
        const cards:CountryCard[]=[...doc.querySelectorAll<HTMLElement>('main [data-country-station]')].map(card=>({name:card.dataset.name||'',uuid:card.dataset.uuid,href:card.querySelector('[data-country-info]')?.getAttribute('href')||''})).filter(card=>card.name&&/^[a-f0-9-]{36}$/i.test(card.uuid||''));
        const stations=cards.length?cards:legacy;
        if (!cancelled) setContent({ paragraphs, stations });
      } catch { if (!cancelled) setFailed(true); }
      finally { clearTimeout(timer); if (!cancelled) setLoading(false); }
    })();
    return () => { cancelled = true; clearTimeout(timer); ctrl.abort(); };
  }, [selected.code, href]);
  const refresh=async(reset:boolean)=>{
    if(busy)return;
    if(!reset&&shown<rows.length){setShown(shown+10);return;}
    request.current?.abort();const ctrl=new AbortController();request.current=ctrl;setBusy(true);
    setNotice(text('Загрузка каталога страны…','Loading country catalogue…'));
    try{
      const result=await loadCountryBatch(selected.code,reset?0:browse.current.offset,ctrl.signal,!reset&&browse.current.source==='saved');
      if(ctrl.signal.aborted)return;
      if(!result.stations.length&&(browse.current.source==='seed'||(reset&&result.source==='saved'))){setMore(false);setNotice(text('Новых записей нет. Сохранённая подборка остаётся доступной.','No new entries. The saved selection remains available.'));return;}
      setRows(prev=>countryCandidates(reset||browse.current.source!==result.source?result.stations:[...prev,...result.stations],selected.code));
      setShown(reset?10:shown+10);setMore(result.hasMore);browse.current={offset:result.offset,source:result.source};
      setNotice(result.source==='live'?text('Обновлено по популярности в источнике; это не рейтинг аудитории.','Updated by source popularity; this is not an audience ranking.'):text('Свежий каталог недоступен или пуст. Сохранённая подборка может быть неполной.','The live catalogue is unavailable or empty. The saved selection may be incomplete.'));
    }catch{if(!ctrl.signal.aborted)setNotice(text('Обновление не удалось. Предыдущая подборка сохранена.','Refresh failed. The previous selection is retained.'));}
    finally{if(!ctrl.signal.aborted)setBusy(false);}
  };
  const play=async(card:CountryCard)=>{
    if(!card.uuid)return;
    playRequest.current?.abort();const ctrl=new AbortController();playRequest.current=ctrl;setPlayingId(card.uuid);
    try{
      const station=card.station||await resolveCountryStation(card.uuid,selected.code,ctrl.signal);
      if(ctrl.signal.aborted)return;
      if(station){listen(station);onClose();}else setNotice(text('Точная станция сейчас недоступна. Другой эфир не подставлен.','This exact station is unavailable. No other station was substituted.'));
    }catch{if(!ctrl.signal.aborted)setNotice(text('Не удалось открыть станцию. Текущий эфир продолжается.','Could not open the station. Current playback continues.'));}
    finally{if(!ctrl.signal.aborted)setPlayingId('');}
  };
  const cards:CountryCard[]=browse.current.source==='seed'?content.stations:rows.slice(0,shown).map(station=>({name:station.name,uuid:station.stationuuid,station,href:getStationSeoHref(station,isEn)||''}));
  return <div data-country-details-overlay className="fixed inset-0 z-[90] bg-black/70 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6" onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
    <div ref={panel} role="dialog" aria-modal="true" aria-labelledby="country-details-title" data-country-details className="w-full max-w-2xl max-h-[90dvh] overflow-y-auto rounded-2xl border border-[var(--line)] bg-[var(--surface)] text-[var(--text)] p-5 shadow-2xl" onKeyDown={e => {
      if (e.key === 'Escape') { e.stopPropagation(); onClose(); }
      if (e.key === 'Tab') {
        const items = [...(panel.current?.querySelectorAll<HTMLElement>('button:not(:disabled),a[href]') || [])], first = items[0], last = items[items.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last?.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first?.focus(); }
      }
    }}>
      <div className="flex justify-between items-start gap-3"><h2 id="country-details-title" className="text-xl font-bold">{selected.name}</h2><button type="button" className="px-3 py-2 rounded-lg bg-[var(--surface2)]" onClick={onClose} aria-label={text('Закрыть описание страны', 'Close country details')}>×</button></div>
      <p className="text-xs text-[var(--dim)] mt-2">{text('Просмотр страны не переключает и не прерывает текущий эфир.', 'Viewing a country does not change or interrupt your current station.')}</p>
      {russianFallback && <p className="text-sm text-[var(--dim)] mt-3">This country description is currently available in Russian. Your interface and playback language have not changed.</p>}
      {loading && <p role="status" className="mt-4">{text('Загрузка описания…', 'Loading description…')}</p>}
      {failed && <p role="status" className="mt-4">{text('Не удалось загрузить описание. Эфир продолжается; можно закрыть окно или открыть страницу отдельно.', 'The description could not be loaded. Playback continues; close this dialog or open the page separately.')}</p>}
      <div lang={russianFallback ? 'ru' : isEn ? 'en' : 'ru'}>{content.paragraphs.map((p, i) => <p key={i} className="mt-4 leading-relaxed whitespace-pre-line">{p}</p>)}</div>
      <div className="flex flex-wrap gap-3 my-5 items-center"><button type="button" className="rounded-xl px-4 py-2 bg-[var(--primary)] text-[var(--primary-ink)] font-bold" onClick={() => onSelect(selected)}>{text('Все станции этой страны', 'All stations in this country')}</button><a href={href} target="_blank" rel="noopener noreferrer" className="underline text-sm">{text('Открыть отдельную страницу', 'Open separate page')}</a></div>
      <p className="text-xs text-[var(--dim)]">{text('Подборка каталога, не национальный рейтинг аудитории. Обновление не прерывает эфир.','Catalogue selection, not a national audience ranking. Refresh does not interrupt playback.')}</p>
      <div className="flex gap-3 flex-wrap my-3"><button type="button" disabled={busy} className="underline disabled:opacity-50" onClick={()=>void refresh(true)}>{text('Обновить подборку','Refresh selection')}</button>{(more||shown<rows.length)&&<button type="button" disabled={busy} className="underline disabled:opacity-50" onClick={()=>void refresh(false)}>{text('Показать ещё','Show more')}</button>}</div>
      <p role="status" aria-live="polite" className="text-sm text-[var(--dim)]">{notice}</p>
      {cards.length>0&&<><h3 className="font-bold mt-5 mb-2">{text('Станции в подборке','Stations in this selection')}: {cards.length}</h3><div className="grid sm:grid-cols-2 gap-2">{cards.map((a,i)=><article key={a.uuid||a.href||i} className="p-3 rounded-lg bg-[var(--surface2)]"><h4 className="font-bold break-words">{a.name}</h4><div className="flex gap-3 flex-wrap mt-3">{a.uuid&&<a href={countryPlayHref(a.uuid,selected.code,isEn?'en':'ru')} aria-busy={playingId===a.uuid} className="underline" onClick={e=>{if(normalClick(e)){e.preventDefault();void play(a);}}}>{playingId===a.uuid?text('Загрузка…','Loading…'):text('Слушать','Listen')}</a>}{a.href&&/^\/(?:en\/)?station\/[a-z0-9-]+\/$/.test(a.href)&&<a href={a.href} className="underline" onClick={e=>{if(normalClick(e)){e.preventDefault();onClose();openStation(a.station||null,a.href,a.name);}}}>{a.uuid?text('О станции','Station information'):a.name}</a>}</div></article>)}</div></>}

    </div>
  </div>;
}
