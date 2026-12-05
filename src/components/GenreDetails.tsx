import React, { useEffect, useRef, useState } from 'react';
import STYLE_LINKS from '../data/styleLinks.json';
import { useI18n } from '../i18n';
import { useStationDetails } from '../context/StationDetailsContext';

export type GenreSelection = { slug: string; name: string; href: string };
type Link = { name: string; href: string };
const normalClick = (e: React.MouseEvent) => e.button === 0 && !e.ctrlKey && !e.metaKey && !e.shiftKey && !e.altKey;
const safeStation = (href: string) => /^\/(?:en\/)?station\/[a-z0-9-]+\/$/.test(href);

/** Text-only view of an existing page. No provider/audio changes, scripts or imported HTML. */
export function GenreDetails({ selected, onClose, onSelect, onOpen }: {
  selected: GenreSelection; onClose: () => void; onSelect: (slug: string) => void; onOpen: (next: GenreSelection) => void;
}) {
  const { isEn } = useI18n();
  const { open: openStation } = useStationDetails();
  const panel = useRef<HTMLDivElement>(null);
  const [content, setContent] = useState<{ paragraphs: string[]; references: string[]; stations: Link[] }>({ paragraphs: [], references: [], stations: [] });
  const [loading, setLoading] = useState(true), [failed, setFailed] = useState(false);
  const text = (ru: string, en: string) => isEn ? en : ru;
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    panel.current?.querySelector<HTMLButtonElement>('button')?.focus({ preventScroll: true });
    return () => { if (previous?.isConnected) previous.focus({ preventScroll: true }); };
  }, []);
  useEffect(() => {
    panel.current?.querySelector<HTMLButtonElement>('button')?.focus({ preventScroll: true });
  }, [selected.slug]);
  useEffect(() => {
    const ctrl = new AbortController();
    setLoading(true); setFailed(false); setContent({ paragraphs: [], references: [], stations: [] });
    const timer = setTimeout(() => ctrl.abort(), 10000);
    let cancelled = false;
    (async () => {
      try {
        const expected = `${isEn ? '/en' : ''}/genre/${encodeURIComponent(selected.slug)}/`;
        if (!STYLE_LINKS.some(s => s.slug === selected.slug) || selected.href !== expected) throw Error('path');
        const response = await fetch(expected, { signal: ctrl.signal, credentials: 'same-origin' });
        if (!response.ok) throw Error('missing');
        const doc = new DOMParser().parseFromString(await response.text(), 'text/html');
        const canonical = doc.querySelector('link[rel="canonical"]')?.getAttribute('href');
        const url = canonical ? new URL(canonical, location.origin) : null;
        if (!url || ![location.origin, 'https://float-radio.com'].includes(url.origin) || url.pathname !== expected) throw Error('canonical');
        const paragraphs = [...doc.querySelectorAll('[data-style-editorial] p')].map(el => el.textContent?.trim() || '').filter(Boolean);
        if (!paragraphs.length) throw Error('content');
        const references = [...doc.querySelectorAll('[data-style-references] li')].map(el => el.textContent?.trim() || '').filter(Boolean);
        const stations = [...doc.querySelectorAll<HTMLAnchorElement>('.st-title a,.cards a.card')].map(a => ({ name: a.querySelector('.nm')?.textContent?.trim() || a.textContent?.trim() || '', href: a.getAttribute('href') || '' })).filter(l => l.name && safeStation(l.href)).slice(0, 10);
        if (!ctrl.signal.aborted) setContent({ paragraphs, references, stations });
      } catch { if (!cancelled) setFailed(true); }
      finally { clearTimeout(timer); if (!cancelled) setLoading(false); }
    })();
    return () => { cancelled = true; clearTimeout(timer); ctrl.abort(); };
  }, [selected, isEn]);
  return <div data-genre-details-overlay className="fixed inset-0 z-[90] bg-black/70 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6" onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
    <div ref={panel} role="dialog" aria-modal="true" aria-labelledby="genre-details-title" data-genre-details className="w-full max-w-2xl max-h-[90dvh] overflow-y-auto rounded-2xl border border-[var(--line)] bg-[var(--surface)] text-[var(--text)] p-5 shadow-2xl" onKeyDown={e => {
      if (e.key === 'Escape') { e.stopPropagation(); onClose(); }
      if (e.key === 'Tab') {
        const items = [...(panel.current?.querySelectorAll<HTMLElement>('button:not(:disabled),a[href]') || [])]; const first = items[0], last = items[items.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last?.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first?.focus(); }
      }
    }}>
      <div className="flex justify-between items-start gap-3"><h2 id="genre-details-title" className="text-xl font-bold">{selected.name}</h2><button type="button" className="px-3 py-2 rounded-lg bg-[var(--surface2)]" onClick={onClose} aria-label={text('Закрыть описание жанра', 'Close genre details')}>×</button></div>
      <p className="text-xs text-[var(--dim)] mt-2">{text('Просмотр описания не переключает и не прерывает текущий эфир.', 'Viewing details does not change or interrupt your current station.')}</p>
      {loading && <p role="status" className="mt-4">{text('Загрузка описания…', 'Loading description…')}</p>}
      {failed && <p role="status" className="mt-4">{text('Не удалось загрузить описание. Можно закрыть окно или открыть страницу отдельно.', 'The description could not be loaded. Close this dialog or open the page separately.')}</p>}
      {content.paragraphs.map((p, i) => <p key={i} className="mt-4 leading-relaxed whitespace-pre-line">{p}</p>)}
      {content.references.length > 0 && <><h3 className="font-bold mt-5">{text('Представители и ориентиры', 'Artists and references')}</h3><ul className="list-disc pl-5 space-y-2 mt-2">{content.references.map((p, i) => <li key={i}>{p}</li>)}</ul></>}
      <div className="flex flex-wrap gap-3 my-5 items-center"><button type="button" className="rounded-xl px-4 py-2 bg-[var(--primary)] text-[var(--primary-ink)] font-bold" onClick={() => onSelect(selected.slug)}>{text('Показать станции жанра', 'Show stations in this genre')}</button><a href={selected.href} target="_blank" rel="noopener noreferrer" className="underline text-sm">{text('Открыть отдельную страницу', 'Open separate page')}</a></div>
      {content.stations.length > 0 && <><h3 className="font-bold mt-5 mb-2">{text('Станции из каталога', 'Stations from the catalogue')}</h3><div className="grid sm:grid-cols-2 gap-2">{content.stations.map(l => <a key={l.href} href={l.href} className="p-3 rounded-lg bg-[var(--surface2)] underline" onClick={e => { if (normalClick(e)) { e.preventDefault(); onClose(); openStation(null, l.href, l.name); } }}>{l.name}</a>)}</div></>}
      <h3 className="font-bold mt-5 mb-2">{text('Другие жанры', 'Other genres')}</h3><div className="flex flex-wrap gap-3">{STYLE_LINKS.filter(s => s.slug !== selected.slug).map(s => {
        const name = isEn ? s.labelEn : s.label, href = `${isEn ? '/en' : ''}/genre/${encodeURIComponent(s.slug)}/`;
        return <a key={s.slug} href={href} className="underline text-sm" onClick={e => { if (normalClick(e)) { e.preventDefault(); onOpen({ slug: s.slug, name, href }); panel.current?.scrollTo({ top: 0 }); } }}>{name}</a>;
      })}</div>
    </div>
  </div>;
}
