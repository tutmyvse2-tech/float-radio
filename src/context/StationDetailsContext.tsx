import {resolveCountryStation} from '../services/countryCatalogue';
import React, { createContext, useContext, useEffect, useRef, useState, useCallback } from 'react';
import { createPortal } from 'react-dom';
import type { Station } from '../types';
import { useRadio } from './RadioContext';
import { useI18n } from '../i18n';
import { getSafeHomepageUrl } from '../utils/stationSlug';
import { fetchStationByUuid, isHttpsUrl } from '../services/radioApi';
import { stationGenre, localizeCountryName } from '../utils/localize';

type Selection = { name: string; href: string; station: Station | null };
type CountryListen=(station:Station)=>void;
const Context = createContext<{ open: (station: Station | null, href: string, name?: string) => void; listen:(station:Station)=>void; registerCountryListen:(handler:CountryListen)=>()=>void }>({ open() {},listen(){},registerCountryListen(){return ()=>{};} });
export const useStationDetails = () => useContext(Context);
const safePath = (value: string) => /^\/(?:en\/)?station\/[a-z0-9-]+\/$/.test(value);

export function StationDetailsProvider({ children }: { children: React.ReactNode }) {
  const { isEn } = useI18n();
  const { playStation, currentStation, status } = useRadio();
  const [selected, setSelected] = useState<Selection | null>(null);
  const [station, setStation] = useState<Station | null>(null);
  const [about, setAbout] = useState('');
  const [related, setRelated] = useState<{ name: string; href: string }[]>([]);
  const [loading, setLoading] = useState(false);
  const [unavailable, setUnavailable] = useState(false);
  const countryListenRef=useRef<CountryListen|null>(null);
  const registerCountryListen=useCallback((handler:CountryListen)=>{countryListenRef.current=handler;return ()=>{if(countryListenRef.current===handler)countryListenRef.current=null;};},[]);
  const listen=(station:Station)=>{
    countryListenRef.current?.(station);
    if(!(currentStation?.url===station.url&&(status==='playing'||status==='loading')))playStation(station);
  };
  const panel = useRef<HTMLDivElement>(null);
  const active = Boolean(selected);

  useEffect(() => {
    if (!active) return;
    const previous = document.activeElement as HTMLElement | null;
    panel.current?.querySelector<HTMLButtonElement>('button')?.focus({ preventScroll: true });
    return () => { if (previous?.isConnected) previous.focus({ preventScroll: true }); };
  }, [active]);

  useEffect(() => {
    setStation(selected?.station || null); setAbout(''); setRelated([]); setUnavailable(false);
    if (!selected) return;
    const controller = new AbortController();
    setLoading(true);
    (async () => {
      try {
        const response = await fetch(selected.href, { signal: controller.signal });
        if (!response.ok) throw Error('Missing station page');
        const doc = new DOMParser().parseFromString(await response.text(), 'text/html');
        const canonical = doc.querySelector('link[rel="canonical"]')?.getAttribute('href');
        if (!canonical || new URL(canonical, location.origin).pathname !== selected.href) throw Error('Wrong station page');
        if (controller.signal.aborted) return;
        // Text only: remote HTML, scripts, styles and event handlers are never inserted.
        setAbout(doc.querySelector('main > p')?.textContent?.trim() || '');
        setRelated([...doc.querySelectorAll<HTMLAnchorElement>('main .grid a.st')].map(a => ({ name: a.querySelector('.nm')?.textContent?.trim() || '', href: a.getAttribute('href') || '' })).filter(item => item.name && safePath(item.href)).slice(0, 8));
        if (!selected.station) {
          const href = doc.querySelector('a.btn-open')?.getAttribute('href');
          const uuid = href ? new URL(href, location.origin).searchParams.get('play') : null;
          const code=href?new URL(href,location.origin).searchParams.get('country'):null;
          const next=uuid?(code?await resolveCountryStation(uuid,code,controller.signal):await fetchStationByUuid(uuid)):null;
          if (!controller.signal.aborted) setStation(next);
        }
      } catch {
        if (!controller.signal.aborted) setUnavailable(true);
      } finally { if (!controller.signal.aborted) setLoading(false); }
    })();
    return () => controller.abort();
  }, [selected]);

  const close = () => setSelected(null);
  const homepage = getSafeHomepageUrl(station?.homepage);
  return <Context.Provider value={{ listen,registerCountryListen, open: (st, href, name) => { if (safePath(href)) setSelected({ name: st?.name || name || (isEn ? "Station" : "Станция"), href, station: st }); } }}>
    <div style={{ display: 'contents' }} inert={active || undefined}>{children}</div>
    {selected && createPortal(<div className="fixed inset-0 z-[100] bg-black/70 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6" onClick={e => { if (e.target === e.currentTarget) close(); }}>
      <div ref={panel} role="dialog" aria-modal="true" aria-labelledby="station-details-title" data-station-details className="w-full max-w-2xl max-h-[90dvh] overflow-y-auto rounded-2xl border border-[var(--line)] bg-[var(--surface)] text-[var(--text)] p-5 shadow-2xl" onKeyDown={e => {
        if (e.key === 'Escape') { e.stopPropagation(); close(); }
        if (e.key === 'Tab') {
          const items = [...(panel.current?.querySelectorAll<HTMLElement>('button:not(:disabled),a[href],input,select,textarea') || [])];
          const first = items[0], last = items[items.length - 1];
          if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last?.focus(); }
          else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first?.focus(); }
        }
      }}>
        <div className="flex items-start justify-between gap-3"><h2 id="station-details-title" className="text-xl font-bold break-words">{selected.name}</h2><button type="button" onClick={close} className="shrink-0 px-3 py-2 rounded-lg bg-[var(--surface2)]" aria-label={isEn ? 'Close station details' : 'Закрыть описание станции'}>×</button></div>
        <p className="text-xs text-[var(--dim)] mt-2">{isEn ? 'Viewing details does not change or interrupt your current station.' : 'Просмотр описания не переключает и не прерывает текущий эфир.'}</p>
        {loading && <p role="status" className="mt-4">{isEn ? 'Loading description…' : 'Загрузка описания…'}</p>}
        {about && <p className="mt-4 leading-relaxed whitespace-pre-line">{about}</p>}
        {unavailable && <p role="status" className="mt-4 text-[var(--dim)]">{isEn ? 'Extended description is unavailable. Available station information is shown below.' : 'Расширенное описание недоступно. Ниже показаны доступные сведения о станции.'}</p>}
        {station && <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-2 my-5 text-sm"><dt>{isEn ? 'Genre' : 'Жанр'}</dt><dd className="break-words">{stationGenre(station, isEn) || '—'}</dd><dt>{isEn ? 'Country' : 'Страна'}</dt><dd>{localizeCountryName(station, isEn) || '—'}</dd><dt>{isEn ? 'Quality' : 'Качество'}</dt><dd>{station.bitrate || '—'} kbps {station.codec || ''}</dd></dl>}
        <div className="flex flex-wrap gap-3 my-4 items-center">
          <button type="button" disabled={!station || !isHttpsUrl(station.url)} onClick={() => { if (station && isHttpsUrl(station.url)) listen(station); }} className="rounded-xl px-4 py-2 bg-[var(--primary)] text-[var(--primary-ink)] font-bold disabled:opacity-40">{isEn ? 'Listen to this station' : 'Слушать эту станцию'}</button>
          {homepage && <a href={homepage} target="_blank" rel="noopener noreferrer" className="underline">{isEn ? 'Official website' : 'Официальный сайт'}</a>}
          <a href={selected.href} target="_blank" rel="noopener noreferrer" className="underline text-sm">{isEn ? 'Open separate page' : 'Открыть отдельную страницу'}</a>
        </div>
        {related.length > 0 && <><h3 className="font-bold mt-6 mb-3">{isEn ? 'More stations' : 'Другие станции'}</h3><div className="grid sm:grid-cols-2 gap-2">{related.map(item => <a key={item.href} href={item.href} className="px-3 py-2 rounded-lg bg-[var(--surface2)] hover:underline" onClick={e => { if (!e.ctrlKey && !e.metaKey && !e.shiftKey && !e.altKey && e.button === 0) { e.preventDefault(); setStation(null); setSelected({ ...item, station: null }); panel.current?.scrollTo({ top: 0 }); } }}>{item.name}</a>)}</div></>}
      </div>
    </div>, document.body)}
  </Context.Provider>;
}
