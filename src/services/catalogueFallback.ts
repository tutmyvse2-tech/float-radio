import {stationAlias} from '../utils/stationAliases';
// FIX64: saved catalogue only. Never treat this subset as a live or complete result.
import type {Station, CountryItem, GenreItem} from '../types';
import {getCountryFlag, getTagRussianLabel} from '../data/builtinStations';
import countryLinks from '../data/countryLinks.json';
import {normalizedStationName, withoutFrequency} from '../utils/stationSearch';

export interface SavedSearchOptions {
  name?: string;
  countrycode?: string;
  tag?: string;
  offset?: number;
  limit?: number;
  order?: 'clickcount' | 'votes' | 'bitrate' | 'name';
}
let cached: Station[] | null = null;
let pending: Promise<Station[]> | null = null;
const abortError = () => new DOMException('Search cancelled', 'AbortError');
const clean = (v: unknown) => typeof v === 'string' ? v.trim() : '';
const https = (v: unknown) => /^https:\/\//i.test(clean(v));
const tags = (s: Station) => (s.genreTags || '').split(',').map(v=>v.trim().toLowerCase()).filter(Boolean);
const normalize = (s: string) => s.normalize('NFKC').toLocaleLowerCase().replace(/ё/g,'е').replace(/\s+/g,' ').trim();

// A caller cancelling its search must not cancel another consumer's shared download.
function waitFor<T>(promise: Promise<T>, signal?: AbortSignal): Promise<T> {
  if (!signal) return promise;
  if (signal.aborted) return Promise.reject(abortError());
  return new Promise((resolve,reject)=>{
    const abort=()=>{cleanup();reject(abortError());};
    const cleanup=()=>signal.removeEventListener('abort',abort);
    signal.addEventListener('abort',abort,{once:true});
    promise.then(v=>{cleanup();signal.aborted?reject(abortError()):resolve(v);},e=>{cleanup();reject(e);});
  });
}

export function loadSavedCatalogue(signal?: AbortSignal): Promise<Station[]> {
  if (signal?.aborted) return Promise.reject(abortError());
  if (cached) return waitFor(Promise.resolve(cached),signal);
  if (!pending) {
    pending=(async()=>{
      const controller=new AbortController();
      const timer=setTimeout(()=>controller.abort(),6000);
      try {
        const response=await fetch('/catalogue-search.json',{headers:{Accept:'application/json'},signal:controller.signal});
        if (!response.ok) throw new Error('Saved catalogue unavailable');
        const value=await response.json();
        if (!value || value.version!==1 || !Array.isArray(value.stations) || value.stations.length>50000) throw new Error('Invalid saved catalogue');
        const seen=new Set<string>();
        const records: Station[]=[];
        for (const entry of value.stations) {
          if (!entry || !clean(entry.stationuuid) || !clean(entry.name) || !https(entry.url) || !/^(?:[A-Z]{2})?$/.test(clean(entry.country))) throw new Error('Invalid saved station');
          const id=clean(entry.stationuuid);
          if (seen.has(id)) throw new Error('Duplicate saved station');
          seen.add(id);
          const genreTags=clean(entry.genreTags);
          records.push({id,stationuuid:id,name:clean(entry.name),url:clean(entry.url),
            homepage:/^https?:\/\//i.test(clean(entry.homepage))?clean(entry.homepage):undefined,
            language:clean(entry.language)||undefined,genreTags,
            genre:genreTags.split(',').map(t=>t.trim()).filter(Boolean).slice(0,3).map(getTagRussianLabel).join(', '),
            country:clean(entry.country),countryName:clean(entry.countryName),favicon:https(entry.favicon)?clean(entry.favicon):'',
            bitrate:Number(entry.bitrate)||0,codec:clean(entry.codec)||'MP3',listeners:Number(entry.listeners)||0,votes:Number(entry.votes)||0});
        }
        cached=records;
        return records;
      } finally {clearTimeout(timer);}
    })().finally(()=>{pending=null;});
  }
  return waitFor(pending,signal);
}

export async function searchSavedCatalogue(options: SavedSearchOptions, signal?: AbortSignal) {
  const all=await loadSavedCatalogue(signal);
  if (signal?.aborted) throw abortError();
  const q=normalize(options.name||'');
  const alias=stationAlias(options.name||'');
  const nameNeedle=normalizedStationName(withoutFrequency(q)||q);
  const cc=(options.countrycode||'').trim().toUpperCase();
  const tag=normalize(options.tag||'');
  const matches=all.filter(s=>{
    if (cc && s.country!==cc) return false;
    const rawTags=tags(s);
    // Exact raw tag or its localized label; never a substring such as rock -> hardrock.
    if (tag && !rawTags.some(t=>normalize(t)===tag||normalize(getTagRussianLabel(t))===tag)) return false;
    if (alias) return s.stationuuid===alias.stationuuid;
    if (!q) return true;
    const hay=normalize([s.name,s.genre,s.genreTags,s.country,s.countryName].join(' '));
    const name=normalizedStationName(withoutFrequency(s.name)||s.name);
    return hay.includes(q)||Boolean(nameNeedle&&name.includes(nameNeedle));
  });
  const order=options.order||'clickcount';
  matches.sort((a,b)=>{
    const exact=q?Number(normalize(b.name)===q)-Number(normalize(a.name)===q):0;
    const ranked=order==='name'?a.name.localeCompare(b.name):Number(order==='votes'?b.votes:order==='bitrate'?b.bitrate:b.listeners)-Number(order==='votes'?a.votes:order==='bitrate'?a.bitrate:a.listeners);
    return exact||ranked||a.id.localeCompare(b.id);
  });
  const offset=Math.max(0,Math.trunc(options.offset||0));
  const limit=Math.max(1,Math.min(200,Math.trunc(options.limit||60)));
  return {stations:matches.slice(offset,offset+limit),total:matches.length,hasMore:offset+limit<matches.length};
}

export async function savedCountryOptions(): Promise<CountryItem[]> {
  const all=await loadSavedCatalogue();
  return countryLinks.map(c=>({code:c.code.toUpperCase(),nameEn:c.labelEn,nameRu:c.label,
    stationCount:all.filter(s=>s.country===c.code.toUpperCase()).length,flag:getCountryFlag(c.code.toUpperCase())})).filter(c=>c.stationCount>0);
}
export async function savedGenreOptions(): Promise<GenreItem[]> {
  const all=await loadSavedCatalogue();
  const counts=new Map<string,number>();
  for (const s of all) for (const tag of new Set(tags(s))) if(tag.length<=32) counts.set(tag,(counts.get(tag)||0)+1);
  return [...counts].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0])).slice(0,300).map(([tag,count])=>({tag,nameRu:getTagRussianLabel(tag),count}));
}
