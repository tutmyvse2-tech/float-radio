// Pure country selection shared by SEO, static-page refresh and in-app country lists.
// UUID is identity; do not collapse unrelated broadcasters with the same name.
export function selectCountryCandidates(records, code, limit = Infinity) {
  const cc=String(code||'').toUpperCase();
  if(!/^[A-Z]{2}$/.test(cc))return [];
  const https=v=>typeof v==='string'&&/^https:\/\//i.test(v.trim());
  const sorted=records.filter(s=>s&&s.name&&s.stationuuid&&String(s.countrycode||s.country||'').toUpperCase()===cc&&(s.lastcheckok==null||Number(s.lastcheckok)!==0)&&[s.url_resolved,s.url].some(https))

    .sort((a,b)=>Number(b.clickcount??b.listeners??0)-Number(a.clickcount??a.listeners??0)||Number(b.votes||0)-Number(a.votes||0)||String(a.stationuuid).localeCompare(String(b.stationuuid)));
  const ids=new Set(),urls=new Set(),out=[];
  for(const s of sorted){const url=[s.url_resolved,s.url].find(https).trim();if(ids.has(s.stationuuid)||urls.has(url))continue;ids.add(s.stationuuid);urls.add(url);out.push(s);if(out.length>=limit)break;}
  return out;
}
export function countryPlayHref(uuid, code, lang='ru') {
  const p=new URLSearchParams({play:String(uuid),lang:lang==='en'?'en':'ru'});
  if(/^[A-Z]{2}$/i.test(String(code)))p.set('country',String(code).toUpperCase());
  return '/?'+p.toString();
}
