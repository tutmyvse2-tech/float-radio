/** Whitelisted informational documents. Never navigate or insert fetched HTML. */
export type SiteInfoKind = 'about' | 'privacy' | 'sitemap';
export type SiteInfoSelection = { kind: SiteInfoKind; section?: string };
export type InfoNode = { tag: string; text?: string; href?: string; anchor?: string; settings?: boolean; children?: InfoNode[] };
export function siteInfoHref(selected: SiteInfoSelection, en: boolean): string {
  return (selected.kind === 'sitemap' ? '/sitemap.xml' : `${en ? '/en' : ''}/${selected.kind}/`) + (selected.section ? `#${selected.section}` : '');
}
export function siteInfoSelection(href: string): SiteInfoSelection | null {
  const match = /^(?:\/en)?\/(about|privacy)\/(?:#([a-z][a-z0-9-]*))?$/.exec(href);
  if (match) return { kind: match[1] as SiteInfoKind, ...(match[2] ? { section: match[2] } : {}) };
  return href === '/sitemap.xml' ? { kind: 'sitemap' } : null;
}
export function openAnalyticsSettings(): boolean {
  try {
    if (typeof window.FloatPrivacy?.open !== 'function') return false;
    window.FloatPrivacy.open();
    return true;
  } catch { return false; }
}
const safeLink = (value: string, base: string, origin: string): string | undefined => {
  try {
    const url = new URL(value, origin + base);
    if (url.protocol === 'mailto:') return url.href;
    if (url.protocol !== 'https:' || url.username || url.password) return;
    return [origin, 'https://float-radio.com'].includes(url.origin) ? url.pathname + url.search + url.hash : url.href;
  } catch { return; }
};
export function readSiteInfoDocument(source: string, path: string, origin: string): InfoNode[] {
  if (source.length > 2_000_000) throw Error('oversize');
  const doc = new DOMParser().parseFromString(source, 'text/html');
  const canonical = doc.querySelector('link[rel="canonical"]')?.getAttribute('href');
  const url = canonical ? new URL(canonical, origin) : null;
  if (!url || ![origin, 'https://float-radio.com'].includes(url.origin) || url.pathname !== path || url.search || url.hash) throw Error('canonical');
  const main = doc.querySelector('main');
  if (!main || !main.textContent?.trim()) throw Error('content');
  const skip = new Set(['script','style','noscript','template','iframe','object','embed','form','input','button','select','textarea','svg','img','video','audio','source','link','meta','header','footer','nav']);
  const allowed = new Set(['p','h1','h2','h3','h4','ul','ol','li','strong','b','em','i','code','br','a','blockquote','details','summary']);
  let count = 0;
  function convert(node: Node): InfoNode[] {
    if (++count > 12000) throw Error('nodes');
    if (node.nodeType === 3) return [{tag:'text',text:node.textContent || ''}];
    if (node.nodeType !== 1) return [];
    const el = node as Element, tag = el.tagName.toLowerCase();
    if (skip.has(tag)) return [];
    const children = [...el.childNodes].flatMap(convert);
    const anchor = /^[a-z][a-z0-9-]*$/.test(el.id) ? el.id : undefined;
    if (tag === 'a') {
      const href = safeLink(el.getAttribute('href') || '', path, origin);
      return href ? [{tag,href,children,settings:el.hasAttribute('data-fr-consent-open')}] : children;
    }
    if (!allowed.has(tag)) return anchor ? [{tag:'section',anchor,children}] : children;
    return [{tag,anchor,children}];
  }
  const nodes = [...main.childNodes].flatMap(convert);
  if (!nodes.length) throw Error('empty');
  return nodes;
}
export function readSiteMap(source: string, origin: string): string[] {
  if (source.length > 2_000_000) throw Error('oversize');
  const doc = new DOMParser().parseFromString(source, 'application/xml');
  if (doc.querySelector('parsererror') || doc.documentElement.localName !== 'urlset') throw Error('xml');
  const urls = [...doc.getElementsByTagNameNS('*','loc')].map(node => node.textContent?.trim() || '');
  if (!urls.length || urls.length > 20000) throw Error('count');
  for (const value of urls) {
    const url = new URL(value);
    if (![origin,'https://float-radio.com'].includes(url.origin) || url.protocol !== 'https:' || url.username || url.password || url.search || url.hash) throw Error('url');
  }
  return [...new Set(urls)];
}
