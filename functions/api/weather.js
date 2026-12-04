/** MET Norway gateway. Requires the shared WEATHER_CACHE KV binding, not an API key. */
const MIN_INTERVAL = 3 * 3600000; // Conservative global rule, including Nordic locations.
const KEEP_SECONDS = 172800;
const USER_AGENT = 'FloatRadio/1.0 (https://float-radio.com/about/#contacts)';
const pending = new Map();
const headers = { 'Content-Type':'application/json; charset=utf-8', 'Cache-Control':'private, no-store', 'X-Content-Type-Options':'nosniff' };
function json(body,status=200){return new Response(JSON.stringify(body),{status,headers});}
function fail(error,status=503){return json({error},status);}
async function input(request){
  if(!request.body)throw Error('missing');
  const reader=request.body.getReader(),parts=[];let size=0;
  while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>256){await reader.cancel();throw Error('large');}parts.push(value);}
  const bytes=new Uint8Array(size);let offset=0;for(const p of parts){bytes.set(p,offset);offset+=p.byteLength;}
  return JSON.parse(new TextDecoder().decode(bytes));
}
function model(data){
  const p=data?.properties, updatedAt=Date.parse(p?.meta?.updated_at);
  if(p?.meta?.units?.air_temperature!=='celsius'||!Number.isFinite(updatedAt)||Date.now()-updatedAt>172800000||updatedAt-Date.now()>600000||!Array.isArray(p?.timeseries))throw Error('invalid model');
  const points=p.timeseries.slice(0,100).flatMap(t=>{
    const validAt=Date.parse(t.time),temperature=t.data?.instant?.details?.air_temperature;
    const symbol=t.data?.next_1_hours?.summary?.symbol_code||t.data?.next_6_hours?.summary?.symbol_code;
    return Number.isFinite(validAt)&&typeof temperature==='number'&&Number.isFinite(temperature)&&temperature>=-100&&temperature<=70&&typeof symbol==='string'&&/^[a-z_]{1,64}$/.test(symbol)?[{validAt,temperature,symbol}]:[];
  });
  if(!points.length)throw Error('no forecast');
  return {updatedAt,points};
}
function selected(record){
  if(!record?.forecast||!Array.isArray(record.forecast.points)||typeof record.forecast.updatedAt!=='number'||Date.now()-record.forecast.updatedAt>172800000)return null;
  const point=record.forecast.points.reduce((best,p)=>!best||Math.abs(p.validAt-Date.now())<Math.abs(best.validAt-Date.now())?p:best,null);
  if(!point||Math.abs(point.validAt-Date.now())>5400000)return null;
  return {...point,updatedAt:record.forecast.updatedAt,nextRefreshAt:record.notBefore};
}
function result(record){const weather=selected(record);return weather?json({version:3,weather}):fail('weather_unavailable');}
function nextTime(response){const expires=Date.parse(response.headers.get('Expires')||'');return Math.max(Date.now()+MIN_INTERVAL+Math.floor(Math.random()*300000),Number.isFinite(expires)?expires:0);}
export async function onRequest({request,env}){
  if(request.method!=='POST')return fail('method_not_allowed',405);
  const origin=request.headers.get('Origin');
  if((origin&&origin!==new URL(request.url).origin)||request.headers.get('Sec-Fetch-Site')==='cross-site')return fail('forbidden',403);
  if(request.headers.get('Content-Type')?.split(';')[0].trim().toLowerCase()!=='application/json')return fail('invalid_request',415);
  let lat,lon;try{const p=await input(request);if(typeof p.latitude!=='number'||typeof p.longitude!=='number'||!Number.isFinite(p.latitude)||!Number.isFinite(p.longitude)||Math.abs(p.latitude)>90||Math.abs(p.longitude)>180)throw Error('coordinates');lat=p.latitude.toFixed(2);lon=p.longitude.toFixed(2);}catch{return fail('invalid_request',400);}
  if(!env?.WEATHER_CACHE?.get||!env.WEATHER_CACHE.put)return fail('weather_cache_not_configured');
  const key=`met-v1:${lat}:${lon}`;
  if(pending.has(key))return (await pending.get(key)).clone();
  if(pending.size>=4)return fail('weather_busy',429);
  const task=(async()=>{
    let record;
    try{record=await env.WEATHER_CACHE.get(key,'json');}catch{return fail('weather_cache_unavailable');}
    if(record&&typeof record.notBefore==='number'&&Date.now()<record.notBefore)return result(record);
    // KV is shared, but eventually consistent (not a globally atomic lock).
    // Publish a short lease before requesting; strict high-volume serialization requires a DO/gateway.
    try{await env.WEATHER_CACHE.put(key,JSON.stringify({...record,notBefore:Date.now()+60000}),{expirationTtl:KEEP_SECONDS});}catch{return fail('weather_cache_unavailable');}
    const url=new URL('https://api.met.no/weatherapi/locationforecast/2.0/compact');url.searchParams.set('lat',lat);url.searchParams.set('lon',lon);
    const h={Accept:'application/json','User-Agent':USER_AGENT};
    if(record?.lastModified&&Number.isFinite(Date.parse(record.lastModified)))h['If-Modified-Since']=record.lastModified;
    const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),8000);
    try{
      const response=await fetch(url,{headers:h,signal:controller.signal,redirect:'error'});
      let forecast;
      if(response.status===304&&record?.forecast)forecast=record.forecast;
      else if(response.status===200||response.status===203)forecast=model(await response.json());
      else return fail('weather_unavailable');
      const lm=response.headers.get('Last-Modified');
      const next={forecast,notBefore:nextTime(response),lastModified:lm&&Number.isFinite(Date.parse(lm))?lm:record?.lastModified||null};
      try{await env.WEATHER_CACHE.put(key,JSON.stringify(next),{expirationTtl:Math.max(KEEP_SECONDS,Math.ceil((next.notBefore-Date.now())/1000)+3600)});}catch{return fail('weather_cache_unavailable');}
      return result(next);
    }catch{return fail('weather_unavailable');}finally{clearTimeout(timer);}
  })();
  pending.set(key,task);try{return (await task).clone();}finally{pending.delete(key);}
}
