/** Optional MET Norway forecast through the same-origin gateway. */
export interface BubbleWeather { temperature: number; symbol: string; validAt: number; updatedAt: number; nextRefreshAt: number; }
export class BubbleWeatherError extends Error { constructor(public code: 'not_configured'|'unavailable'){super(code);} }
export function roundedLocation(latitude:number,longitude:number):{latitude:number;longitude:number}{
  if(!Number.isFinite(latitude)||!Number.isFinite(longitude)||Math.abs(latitude)>90||Math.abs(longitude)>180)throw Error('Invalid coordinates');
  return {latitude:Number(latitude.toFixed(2)),longitude:Number(longitude.toFixed(2))};
}
export async function fetchBubbleWeather(latitude:number,longitude:number,signal:AbortSignal):Promise<BubbleWeather>{
  const response=await fetch('/api/weather',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(roundedLocation(latitude,longitude)),signal,credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer'});
  const data=await response.json();
  if(!response.ok)throw new BubbleWeatherError(data?.error==='weather_cache_not_configured'?'not_configured':'unavailable');
  const w=data?.weather;
  if(data?.version!==3||!w||typeof w.temperature!=='number'||!Number.isFinite(w.temperature)||w.temperature< -100||w.temperature>70||typeof w.symbol!=='string'||!/^[a-z_]{1,64}$/.test(w.symbol)||
    ![w.validAt,w.updatedAt,w.nextRefreshAt].every(v=>typeof v==='number'&&Number.isFinite(v))||Math.abs(Date.now()-w.validAt)>5400000||Date.now()-w.updatedAt>172800000||w.updatedAt-Date.now()>600000)throw new BubbleWeatherError('unavailable');
  return {temperature:w.temperature,symbol:w.symbol,validAt:w.validAt,updatedAt:w.updatedAt,nextRefreshAt:w.nextRefreshAt};
}
export function weatherLabel(symbol:string,isEn:boolean):{icon:string;text:string}{
  const item=symbol.includes('thunder')?['⛈️','Гроза','Thunderstorm']:symbol.includes('snow')||symbol.includes('sleet')?['🌨️','Снег / мокрый снег','Snow / sleet']:symbol.includes('rain')?['🌧️','Дождь','Rain']:symbol.includes('fog')?['🌫️','Туман','Fog']:symbol.startsWith('clearsky')?[symbol.endsWith('_night')?'🌙':'☀️','Ясно','Clear']:symbol.startsWith('fair')||symbol.startsWith('partlycloudy')?['🌤️','Переменная облачность','Partly cloudy']:symbol.startsWith('cloudy')?['☁️','Облачно','Cloudy']:['🌡️','Прогноз','Forecast'];
  return {icon:item[0],text:item[isEn?2:1]};
}
