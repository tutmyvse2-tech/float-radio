import React, { useEffect, useRef, useState } from 'react';
import { useI18n } from '../i18n';
import { openAnalyticsSettings, readSiteInfoDocument, readSiteMap, siteInfoHref, siteInfoSelection, type InfoNode, type SiteInfoSelection } from '../utils/siteInfo';
const normalClick = (e: React.MouseEvent) => e.button === 0 && !e.ctrlKey && !e.metaKey && !e.shiftKey && !e.altKey;

/** Text-only informational view above the existing application/player. */
export function SiteInfo({ selected, onClose, onOpen }: { selected: SiteInfoSelection; onClose: () => void; onOpen: (next: SiteInfoSelection) => void }) {
  const { isEn } = useI18n();
  const text = (ru: string, en: string) => isEn ? en : ru;
  const href = siteInfoHref(selected, isEn), path = href.split('#')[0];
  const title = selected.kind === 'sitemap' ? text('Карта сайта','Sitemap') : selected.kind === 'privacy' ? text('Приватность (черновик)','Privacy (draft)') : selected.section === 'contacts' ? text('Контакты','Contacts') : selected.section === 'dmca' ? 'DMCA' : text('О проекте','About');
  const panel = useRef<HTMLDivElement>(null);
  const [nodes, setNodes] = useState<InfoNode[]>([]), [urls,setUrls] = useState<string[]>([]);
  const [loading,setLoading] = useState(true), [failed,setFailed] = useState(false), [query,setQuery] = useState(''), [settingsMissing,setSettingsMissing] = useState(false);
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    panel.current?.querySelector<HTMLButtonElement>('button')?.focus({preventScroll:true});
    return () => { if (previous?.isConnected) previous.focus({preventScroll:true}); };
  }, []);
  useEffect(() => {
    const ctrl = new AbortController(); let cancelled = false;
    const timer = setTimeout(()=>ctrl.abort(),10000);
    setLoading(true);setFailed(false);setNodes([]);setUrls([]);setQuery('');setSettingsMissing(false);
    (async()=>{
      try {
        const response = await fetch(path,{signal:ctrl.signal,credentials:'same-origin'});
        if (!response.ok || (response.redirected && new URL(response.url).pathname !== path)) throw Error('response');
        const source = await response.text();
        const parsed = selected.kind === 'sitemap' ? readSiteMap(source,location.origin) : readSiteInfoDocument(source,path,location.origin);
        if (!cancelled) { if (selected.kind === 'sitemap') setUrls(parsed as string[]); else setNodes(parsed as InfoNode[]); }
      } catch { if (!cancelled) setFailed(true); }
      finally { clearTimeout(timer);if (!cancelled) setLoading(false); }
    })();
    return ()=>{cancelled=true;clearTimeout(timer);ctrl.abort();};
  },[path,selected.kind]);
  useEffect(()=>{
    if (loading) return;
    if (selected.section) panel.current?.querySelector<HTMLElement>(`[data-info-anchor="${selected.section}"]`)?.scrollIntoView?.({block:'start'});
    else panel.current?.scrollTo?.({top:0});
  },[loading,nodes,selected.section]);
  function render(items: InfoNode[], prefix=''): React.ReactNode {
    return items.map((node,i)=>{
      const key=prefix+i;
      if(node.tag==='text') return node.text;
      const children=render(node.children || [],key+'.');
      if(node.tag==='a') return <a key={key} href={node.href} target="_blank" rel="noopener noreferrer" className="underline text-[var(--primary)]" onClick={e=>{
        if(!normalClick(e)) return;
        if(node.settings){e.preventDefault();setSettingsMissing(!openAnalyticsSettings());return;}
        const next=node.href ? siteInfoSelection(node.href) : null;
        if(next){e.preventDefault();onOpen(next);}
      }}>{children}</a>;
      const tag = node.tag==='h1'||node.tag==='h2' ? 'h3' : node.tag==='h3'||node.tag==='h4' ? 'h4' : node.tag;
      const className = /^h[34]$/.test(tag) ? 'text-lg font-bold mt-6 mb-3' : ['p','blockquote','details','section'].includes(tag) ? 'my-4 leading-relaxed' : tag==='ul'||tag==='ol' ? 'list-inside list-disc my-4 space-y-2' : tag==='code' ? 'break-words text-sm' : undefined;
      return React.createElement(tag,{key,className,...(node.anchor?{'data-info-anchor':node.anchor}: {})},children);
    });
  }
  const filtered = urls.filter(url=>url.toLowerCase().includes(query.trim().toLowerCase()));
  return <div data-site-info-overlay className="fixed inset-0 z-[95] bg-black/70 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6" onClick={e=>{if(e.target===e.currentTarget)onClose();}}>
    <div ref={panel} data-site-info role="dialog" aria-modal="true" aria-labelledby="site-info-title" className="w-full max-w-3xl max-h-[90dvh] overflow-y-auto rounded-2xl border border-[var(--line)] bg-[var(--surface)] text-[var(--text)] p-5 shadow-2xl select-text break-words" onKeyDown={e=>{
      if(e.key==='Escape'){e.stopPropagation();onClose();}
      if(e.key==='Tab'){
        const items=[...(panel.current?.querySelectorAll<HTMLElement>('button:not(:disabled),a[href],input,summary')||[])],first=items[0],last=items[items.length-1];
        if(e.shiftKey&&document.activeElement===first){e.preventDefault();last?.focus();}
        else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first?.focus();}
      }
    }}>
      <div className="flex justify-between items-start gap-3"><h2 id="site-info-title" className="text-xl font-bold">{title}</h2><button type="button" onClick={onClose} aria-label={text('Закрыть информацию','Close information')} className="px-3 py-2 rounded-lg bg-[var(--surface2)]">×</button></div>
      <p className="text-xs text-[var(--dim)] mt-2">{text('Просмотр информации не прерывает текущий эфир.','Viewing information does not interrupt your current station.')}</p>
      {selected.kind==='privacy'&&<div className="my-4 p-3 border border-[var(--line)] rounded-lg"><button type="button" className="underline text-[var(--primary)]" data-info-settings onClick={()=>setSettingsMissing(!openAnalyticsSettings())}>{text('Открыть настройки аналитики','Open analytics settings')}</button><p className="text-xs mt-2">{text('Открытие настроек не меняет выбор. Отключение уже работающей аналитики может перезагрузить страницу и прервать эфир.','Opening settings does not change your choice. Disabling active analytics may reload the page and interrupt playback.')}</p></div>}
      {settingsMissing&&<p role="status" data-info-settings-unavailable className="my-4">{text('Панель настроек сейчас недоступна. Ваш выбор не изменён; эфир продолжается. Можно попробовать кнопку ещё раз или открыть политику отдельно.','The settings panel is unavailable. Your choice is unchanged and playback continues. You can try the button again or open the policy separately.')}</p>}
      {loading&&<p role="status" className="my-4">{text('Загрузка информации…','Loading information…')}</p>}
      {failed&&<p role="status" className="my-4">{text('Не удалось загрузить информацию. Эфир продолжается. Можно закрыть окно или открыть документ в новой вкладке.','Information could not be loaded. Playback continues. Close this dialog or open the document in a new tab.')}</p>}
      <div data-site-info-content>{render(nodes)}</div>
      {urls.length>0&&<div><p className="my-4">{text('Адресов в карте','URLs in sitemap')}: {urls.length}. {text('Это не число страниц в поиске. Ссылки ниже открываются в новой вкладке.','This is not an indexed-page count. Links below open in a new tab.')}</p><label className="block my-3">{text('Поиск адреса','Find a URL')}<input type="search" value={query} onChange={e=>setQuery(e.target.value)} className="block w-full p-3 mt-2 rounded-lg bg-[var(--surface2)]" /></label><p className="text-sm">{text('Показано','Showing')} {Math.min(filtered.length,80)} / {filtered.length}</p><ul className="my-4 space-y-2">{filtered.slice(0,80).map(url=><li key={url}><a href={url} target="_blank" rel="noopener noreferrer" className="underline text-sm text-[var(--primary)]">{new URL(url).pathname}</a></li>)}</ul></div>}
      <a href={href} target="_blank" rel="noopener noreferrer" className="inline-block mt-5 underline text-sm" data-info-separate>{text('Открыть исходный документ в новой вкладке','Open original document in a new tab')}</a>
    </div>
  </div>;
}
