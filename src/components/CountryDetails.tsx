import React, { useEffect, useRef, useState } from 'react';
import { useI18n } from '../i18n';
import { useStationDetails } from '../context/StationDetailsContext';
import { countryPageHref, EN_COUNTRY_CODES, type CountrySelection } from '../utils/countryPages';

type Content = { paragraphs: string[]; stations: { name: string; href: string }[] };
const emptyContent = (): Content => ({ paragraphs: [], stations: [] });
const normalClick = (e: React.MouseEvent) => e.button === 0 && !e.ctrlKey && !e.metaKey && !e.shiftKey && !e.altKey;

/** Existing country descriptions as text, without navigation or a second player. */
export function CountryDetails({ selected, onClose, onSelect }: {
  selected: CountrySelection; onClose: () => void; onSelect: (country: CountrySelection) => void;
}) {
  const { isEn } = useI18n();
  const { open: openStation } = useStationDetails();
  const panel = useRef<HTMLDivElement>(null);
  const [content, setContent] = useState<Content>(emptyContent);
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
        const stations = [...doc.querySelectorAll<HTMLAnchorElement>('main .st-title a,main .cards a.card')].map(a => ({ name: a.querySelector('.nm')?.textContent?.trim() || a.textContent?.trim() || '', href: a.getAttribute('href') || '' })).filter(a => a.name && /^\/(?:en\/)?station\/[a-z0-9-]+\/$/.test(a.href)).slice(0, 10);
        if (!cancelled) setContent({ paragraphs, stations });
      } catch { if (!cancelled) setFailed(true); }
      finally { clearTimeout(timer); if (!cancelled) setLoading(false); }
    })();
    return () => { cancelled = true; clearTimeout(timer); ctrl.abort(); };
  }, [selected.code, href]);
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
      <div className="flex flex-wrap gap-3 my-5 items-center"><button type="button" className="rounded-xl px-4 py-2 bg-[var(--primary)] text-[var(--primary-ink)] font-bold" onClick={() => onSelect(selected)}>{text('Показать станции страны', 'Show stations in this country')}</button><a href={href} target="_blank" rel="noopener noreferrer" className="underline text-sm">{text('Открыть отдельную страницу', 'Open separate page')}</a></div>
      {content.stations.length > 0 && <><h3 className="font-bold mt-5 mb-2">{text('Станции из каталога', 'Stations from the catalogue')}</h3><div className="grid sm:grid-cols-2 gap-2">{content.stations.map(a => <a key={a.href} href={a.href} className="p-3 rounded-lg bg-[var(--surface2)] underline" onClick={e => { if (normalClick(e)) { e.preventDefault(); onClose(); openStation(null, a.href, a.name); } }}>{a.name}</a>)}</div></>}
    </div>
  </div>;
}
