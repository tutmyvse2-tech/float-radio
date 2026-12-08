// FIX64: a deterministic, lazy same-origin fallback, not a fresh upstream crawl.
import fs from 'node:fs';
import {loadStationCatalog} from './station-catalog.mjs';
const cache=JSON.parse(fs.readFileSync('seo/stations.json','utf8'));
const countries=JSON.parse(fs.readFileSync('src/data/countryLinks.json','utf8'));
const labels=new Map(countries.map(c=>[c.code.toUpperCase(),c.label]));
const text=value=>typeof value==='string'?value.trim():'';
const https=value=>/^https:\/\//i.test(value);
const stations=loadStationCatalog().map(s=>{
 const cc=text(s.countrycode).toUpperCase();
 const url=[text(s.url_resolved),text(s.url)].find(https);
 return {id:s.stationuuid,stationuuid:s.stationuuid,name:text(s.name),url,
  homepage:/^https?:\/\//i.test(text(s.homepage))?text(s.homepage):undefined,
  language:text(s.language)||undefined,genre:'',genreTags:text(s.tags),country:cc,
  countryName:labels.get(cc)||text(s.country),favicon:https(text(s.favicon))?text(s.favicon):'',
  bitrate:Number(s.bitrate)||0,codec:text(s.codec)||'MP3',listeners:Number(s.clickcount)||0,votes:Number(s.votes)||0};
}).filter(s=>s.url&&s.name).sort((a,b)=>a.id.localeCompare(b.id));
fs.mkdirSync('public',{recursive:true});
fs.writeFileSync('public/catalogue-search.json',JSON.stringify({version:1,sourceUpdatedAt:cache.updatedAt||null,stations}));
console.log(`Saved search catalogue: ${stations.length} existing records; no upstream requests, metadata or cache timestamp changes.`);
