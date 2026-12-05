import { normalizeSuggestionWebsite } from '../../functions/_shared/suggestion-url.js';
export { normalizeSuggestionWebsite };
export type SuggestionField = 'name' | 'website' | 'country' | 'genre' | 'stream' | 'comment';
export type SuggestionIssue = { field: SuggestionField; code: 'name' | 'websiteRequired' | 'websiteUrl' | 'streamUrl' | 'tooLong' | 'invalidCharacters' };
// Do not use browser validationMessage: its language follows the browser, not the site.
export function suggestionIssue(kind: 'station' | 'genre', data: Record<string, string>): SuggestionIssue | null {
  if ((data.name || '').trim().length < 2) return { field: 'name', code: 'name' };
  const limits: Record<SuggestionField, number> = { name: 200, website: 1000, country: 100, genre: 100, stream: 1000, comment: 1000 };
  for (const field of Object.keys(limits) as SuggestionField[]) {
    const value = (data[field] || '').trim();
    if (value.length > limits[field]) return { field, code: 'tooLong' };
    if (/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(value)) return { field, code: 'invalidCharacters' };
  }
  if (kind === 'station' && !data.website) return { field: 'website', code: 'websiteRequired' };
  for (const field of ['website', 'stream'] as const) {
    if (!data[field]) continue;
    try {
      const candidate = field === 'website' ? normalizeSuggestionWebsite(data[field]) : data[field];
      if (!/^https?:\/\//i.test(candidate)) throw Error('url');
      const url = new URL(candidate);
      if (!['http:', 'https:'].includes(url.protocol) || (field === 'stream' && url.protocol !== 'https:') || url.username || url.password) throw Error('url');
    } catch { return { field, code: field === 'website' ? 'websiteUrl' : 'streamUrl' }; }
  }
  return null;
}
