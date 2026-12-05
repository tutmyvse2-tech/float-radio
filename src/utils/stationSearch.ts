/** Conservative variants: never invent a station or automatically play a match. */
export const normalizedStationName = (name: string) => name.normalize('NFKC').toLocaleLowerCase().replace(/(\d),(?=\d)/g,'$1.').replace(/[^\p{L}\p{N}]/gu,'');
export function withoutFrequency(name: string): string {
  return name.replace(/\b(?:f\.?m\.?|a\.?m\.?)\s*\d+(?:[.,]\d+)?\b/gi,' ').replace(/(?<!\d)\d+(?:[.,]\d+)?\s*(?:f\.?m\.?|a\.?m\.?)\b/gi,' ').replace(/\b\d+[.,]\d+\b/g,' ').replace(/\s+/g,' ').trim();
}
export function stationSearchVariants(name: string): string[] {
  const clean=name.normalize('NFKC').replace(/(\d),(?=\d)/g,'$1.').replace(/[-–—_]+/g,' ').replace(/\s+/g,' ').trim();
  const short=withoutFrequency(clean)||clean;
  const token=short.split(/\s+/).filter(t=>t.length>=4&&!/^(radio|радио|fm|am)$/i.test(t)).sort((a,b)=>b.length-a.length)[0];
  return [...new Set([name.trim(),clean,short,...(token?[token]:[])])].filter(Boolean).slice(0,4);
}
