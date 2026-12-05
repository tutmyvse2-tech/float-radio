// Mock provider and KV only. No API keys or real weather requests.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { transform } from 'esbuild';
import { onRequest } from '../functions/api/weather.js';
const {code}=await transform(readFileSync('src/services/bubbleWeather.ts','utf8'),{loader:'ts',format:'esm'});
const {roundedLocation,fetchBubbleWeather,weatherLabel}=await import('data:text/javascript;base64,'+Buffer.from(code).toString('base64'));
assert.deepEqual(roundedLocation(53.912345,27.587654),{latitude:53.91,longitude:27.59});
for(const pair of [[91,0],[0,-181],[NaN,0],[0,Infinity]])assert.throws(()=>roundedLocation(...pair));
const w=()=>({temperature:4,symbol:'partlycloudy_day',validAt:Date.now(),updatedAt:Date.now(),nextRefreshAt:Date.now()+10800000});let seen;
globalThis.fetch=async(url,options)=>{seen={url,options};return {ok:true,json:async()=>({version:3,weather:w()})};};
await fetchBubbleWeather(53.912345,27.587654,new AbortController().signal);assert.equal(seen.url,'/api/weather');assert.equal(seen.options.method,'POST');assert.deepEqual(JSON.parse(seen.options.body),{latitude:53.91,longitude:27.59});assert.equal(seen.options.credentials,'omit');assert.equal(seen.options.referrerPolicy,'no-referrer');
for(const change of [x=>{x.temperature=null;},x=>{x.symbol='<script>';},x=>{x.validAt=1;},x=>{x.updatedAt=1;}]){let p=w();change(p);globalThis.fetch=async()=>({ok:true,json:async()=>({version:3,weather:p})});await assert.rejects(()=>fetchBubbleWeather(0,0,new AbortController().signal));}
globalThis.fetch=async()=>({ok:false,json:async()=>({error:'weather_cache_not_configured'})});await assert.rejects(()=>fetchBubbleWeather(0,0,new AbortController().signal),e=>e.code==='not_configured');
assert.equal(weatherLabel('clearsky_night',false).icon,'🌙');assert.equal(weatherLabel('snowshowers_day',false).text,'Снег / мокрый снег');assert.equal(weatherLabel('rain',true).text,'Rain');
console.log('PASS client POST, rounding, schema/error checks and MET symbols in RU/EN.');
const realNow=Date.now;let now=realNow();Date.now=()=>now;
try{
 const map=new Map(),puts=[];const kv={get:async key=>map.has(key)?JSON.parse(map.get(key)):null,put:async(key,value,options)=>{map.set(key,value);puts.push(options);}};
 const env={WEATHER_CACHE:kv};
 const req=(latitude=53.912345,longitude=27.587654,headers={})=>new Request('https://float-radio.com/api/weather',{method:'POST',headers:{'Content-Type':'application/json',Origin:'https://float-radio.com',...headers},body:JSON.stringify({latitude,longitude})});
 const forecast=()=>({properties:{meta:{updated_at:new Date(now).toISOString(),units:{air_temperature:'celsius'}},timeseries:Array.from({length:30},(_,i)=>({time:new Date(now+i*3600000).toISOString(),data:{instant:{details:{air_temperature:i}},next_1_hours:{summary:{symbol_code:'partlycloudy_day'}}}}))}});
 let calls=[];const modified=new Date(now).toUTCString();
 globalThis.fetch=async(url,options)=>{calls.push({url:String(url),options});return new Response(JSON.stringify(forecast()),{headers:{Expires:new Date(now+14400000).toUTCString(),'Last-Modified':modified}});};
 assert.equal((await onRequest({request:req(),env:{}})).status,503);assert.equal(calls.length,0);
 assert.equal((await onRequest({request:req(91,0),env})).status,400);assert.equal((await onRequest({request:req(0,0,{Origin:'https://evil.test'}),env})).status,403);assert.equal((await onRequest({request:new Request('https://float-radio.com/api/weather'),env})).status,405);
 let r=await onRequest({request:req(),env});assert.equal(r.status,200);assert(r.headers.get('Cache-Control').includes('no-store'));assert.equal(calls.length,1);
 const url=new URL(calls[0].url);assert.equal(url.origin,'https://api.met.no');assert.equal(url.pathname,'/weatherapi/locationforecast/2.0/compact');assert.equal(url.searchParams.get('lat'),'53.91');assert.equal(url.searchParams.get('lon'),'27.59');assert(calls[0].options.headers['User-Agent'].includes('FloatRadio/'));assert(calls[0].options.headers['User-Agent'].includes('https://float-radio.com/about/#contacts'));
 let record=JSON.parse(map.get('met-v1:53.91:27.59'));assert(record.notBefore>=now+14399000);assert(puts.at(-1).expirationTtl>=172800);
 now+=3600000;r=await onRequest({request:req(),env});const body=await r.json();assert.equal(body.weather.temperature,1);assert.equal(calls.length,1);console.log('PASS shared KV, real app/contact UA, rounded coordinates; cached hourly forecast advances without an upstream call.');
 now=record.notBefore+1000;
 globalThis.fetch=async(url,options)=>{calls.push({url:String(url),options});return new Response(null,{status:304,headers:{Expires:new Date(now+18000000).toUTCString()}});};
 r=await onRequest({request:req(),env});assert.equal(r.status,200);assert.equal(calls.length,2);assert.equal(calls[1].options.headers['If-Modified-Since'],modified);record=JSON.parse(map.get('met-v1:53.91:27.59'));assert(record.notBefore>=now+17999000);console.log('PASS Expires honored, Last-Modified retained and If-Modified-Since/304 revalidation.');
 globalThis.fetch=async(url,options)=>{calls.push({url:String(url),options});return new Response(JSON.stringify(forecast()),{headers:{Expires:new Date(now+60000).toUTCString()}});};
 await onRequest({request:req(2,3),env});record=JSON.parse(map.get('met-v1:2.00:3.00'));assert(record.notBefore>=now+10800000);console.log('PASS minimum 3-hour source cache even if upstream Expires is earlier.');
 let resolve;const before=calls.length;globalThis.fetch=(url,options)=>{calls.push({url:String(url),options});return new Promise(done=>{resolve=()=>done(new Response(JSON.stringify(forecast())));});};
 const a=onRequest({request:req(1.23,4.56),env}),b=onRequest({request:req(1.23,4.56),env});for(let i=0;i<30;i++)await Promise.resolve();assert.equal(calls.length,before+1);resolve();assert.equal((await a).status,200);assert.equal((await b).status,200);console.log('PASS in-isolate concurrent identical requests merge.');
 let fetched=false;globalThis.fetch=()=>{fetched=true;throw Error('should not run');};assert.equal((await onRequest({request:req(3,4),env:{WEATHER_CACHE:{get:async()=>{throw Error('cache down');},put:kv.put}}})).status,503);assert(!fetched);
 globalThis.fetch=async()=>new Response(JSON.stringify({properties:{}}));assert.equal((await onRequest({request:req(3,5),env})).status,503);
 console.log('PASS absent/broken cache fails closed; malformed model is not shown.');
}finally{Date.now=realNow;}
const radio=readFileSync('src/context/RadioContext.tsx','utf8');assert(radio.includes('playerWindowLayout(bubbleMode, window.screen)'));assert(radio.includes('width: layout.width'));assert(radio.includes('height: layout.height'));
for(const file of ['functions/api/weather.js','src/services/bubbleWeather.ts','src/components/BubbleClockWeather.tsx','seo/generate-privacy-pages.mjs'])assert(!/api\.weatherapi\.com|WEATHERAPI_KEY|open-meteo/i.test(readFileSync(file,'utf8')),file);
console.log('PASS compact window uses shared measured-layout policy; previous provider/key dependency removed.');
