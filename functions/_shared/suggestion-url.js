// Shared by the browser and API: accept a website without making the visitor type a scheme.
// No DNS lookup, HTTP request, or stream probing is performed.
export function normalizeSuggestionWebsite(raw) {
  const value=raw.trim();if(!value)return '';
  if(/[\s\\\u0000-\u001f\u007f]/u.test(value))throw Error('website');
  const explicit=/^https?:\/\//i.test(value);
  if(!explicit){
    // Do not reinterpret javascript:, ftp://, credentials or malformed schemes as website names.
    const authority=value.split(/[/?#]/,1)[0];
    if(!/^[^:\s@\\]+(?::\d{1,5})?$/.test(authority))throw Error('website');
  }
  const normalized=explicit?value:'https://'+value;
  const url=new URL(normalized);
  if(!['http:','https:'].includes(url.protocol)||!url.hostname||url.username||url.password||(!explicit&&!url.hostname.includes('.'))||normalized.length>1000)throw Error('website');
  return normalized;
}
