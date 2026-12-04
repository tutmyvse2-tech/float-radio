/** Optional Bubble weather. The API key is only available to the server gateway. */
export interface BubbleWeather {
  temperature: number;
  code: number;
  isDay: boolean;
  observedAt: number;
}
export class BubbleWeatherError extends Error {
  constructor(public code: 'not_configured' | 'unavailable') { super(code); }
}
export function roundedLocation(latitude: number, longitude: number): { latitude: number; longitude: number } {
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude) || Math.abs(latitude) > 90 || Math.abs(longitude) > 180) throw new Error('Invalid coordinates');
  return { latitude: Number(latitude.toFixed(2)), longitude: Number(longitude.toFixed(2)) };
}
export async function fetchBubbleWeather(latitude: number, longitude: number, signal: AbortSignal): Promise<BubbleWeather> {
  const response = await fetch('/api/weather', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(roundedLocation(latitude, longitude)),
    signal, credentials: 'omit', cache: 'no-store', referrerPolicy: 'no-referrer',
  });
  const data = await response.json();
  if (!response.ok) throw new BubbleWeatherError(data?.error === 'weather_not_configured' ? 'not_configured' : 'unavailable');
  const w = data?.weather;
  if (data?.version !== 1 || !w || typeof w.temperature !== 'number' || !Number.isFinite(w.temperature) || w.temperature < -100 || w.temperature > 70 ||
      !Number.isInteger(w.code) || w.code < 1000 || w.code > 1300 || typeof w.isDay !== 'boolean' ||
      typeof w.observedAt !== 'number' || !Number.isFinite(w.observedAt) || Date.now() - w.observedAt > 10800000 || w.observedAt - Date.now() > 600000) throw new BubbleWeatherError('unavailable');
  return { temperature: w.temperature, code: w.code, isDay: w.isDay, observedAt: w.observedAt };
}
export function weatherLabel(code: number, isDay: boolean, isEn: boolean): { icon: string; text: string } {
  const item = code === 1000 ? [isDay ? '☀️' : '🌙', 'Ясно', 'Clear'] :
    code === 1003 ? [isDay ? '🌤️' : '☁️', 'Переменная облачность', 'Partly cloudy'] :
    [1006,1009].includes(code) ? ['☁️', 'Облачно', 'Cloudy'] :
    [1030,1135,1147].includes(code) ? ['🌫️', 'Туман', 'Fog'] :
    [1087,1273,1276,1279,1282].includes(code) ? ['⛈️', 'Гроза', 'Thunderstorm'] :
    [1066,1069,1072,1114,1117,1168,1171,1198,1201,1204,1207,1210,1213,1216,1219,1222,1225,1237,1249,1252,1255,1258,1261,1264].includes(code) ? ['🌨️', 'Снег / ледяные осадки', 'Snow / wintry precipitation'] :
    [1063,1150,1153,1180,1183,1186,1189,1192,1195,1240,1243,1246].includes(code) ? ['🌧️', 'Дождь / морось', 'Rain / drizzle'] : ['🌡️', 'Погода', 'Weather'];
  return { icon: item[0], text: item[isEn ? 2 : 1] };
}
