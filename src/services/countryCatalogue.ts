import type {Station} from '../types';
import {searchStations,fetchStationByUuid,isHttpsUrl} from './radioApi';
import {searchSavedCatalogue,loadSavedCatalogue} from './catalogueFallback';
import {selectCountryCandidates} from '../utils/countrySelection.mjs';
export const countryCandidates=(rows:Station[],cc:string,limit=Infinity):Station[]=>selectCountryCandidates(rows,cc,limit);
export async function loadCountryBatch(cc:string,offset=0,signal?:AbortSignal,saved=false){
 if(!/^[A-Z]{2}$/i.test(cc))throw new Error('Invalid country');
 if(signal?.aborted)throw new DOMException('Cancelled','AbortError');
 if(!saved)try{
  const rows=await searchStations({countrycode:cc.toUpperCase(),order:'clickcount',offset,limit:60,signal});
  if(signal?.aborted)throw new DOMException('Cancelled','AbortError');
  if(rows.length||offset>0)return {stations:countryCandidates(rows,cc),offset:offset+rows.length,hasMore:rows.length>=60,source:'live' as const};
 }catch(e){if(signal?.aborted)throw e;}
 const result=await searchSavedCatalogue({countrycode:cc,offset:saved?offset:0,limit:60,order:'clickcount'},signal);
 return {stations:countryCandidates(result.stations,cc),offset:(saved?offset:0)+result.stations.length,hasMore:result.hasMore,source:'saved' as const};
}
export async function resolveCountryStation(uuid:string,cc:string,signal?:AbortSignal):Promise<Station|null>{
 if(!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(uuid)||!/^[A-Z]{2}$/i.test(cc))return null;
 let station:Station|null=null;
 try{station=await fetchStationByUuid(uuid);}catch{/* exact saved UUID below */}
 if(signal?.aborted)return null;
 if(station?.stationuuid!==uuid||String(station?.country||'').toUpperCase()!==cc.toUpperCase()||!isHttpsUrl(station?.url))station=null;
 if(!station)try{station=(await loadSavedCatalogue(signal)).find(s=>s.stationuuid===uuid)||null;}catch{return null;}
 return station?.stationuuid===uuid&&station.country.toUpperCase()===cc.toUpperCase()&&isHttpsUrl(station.url)?station:null;
}
