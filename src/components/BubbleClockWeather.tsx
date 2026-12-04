import React, { useEffect, useRef, useState } from 'react';
import { BubbleClock, CLOCK_STYLES, clockStyle, type ClockStyle } from './BubbleClock';
import { fetchBubbleWeather, weatherLabel, BubbleWeatherError, type BubbleWeather } from '../services/bubbleWeather';

const KEY = 'float_radio_bubble_weather_met_v1';
const CLOCK_KEY = 'float_radio_bubble_clock_v1';
const STYLE_KEY = 'float_radio_bubble_clock_style_v1';
function save(key: string, value: string) { try { localStorage.setItem(key,value); } catch {} }
const REFRESH_MS = 15 * 60 * 1000;
type Status = 'idle' | 'locating' | 'loading' | 'ready' | 'permission' | 'denied' | 'unavailable' | 'not_configured' | 'error';

/** Only mounted inside the detached Bubble. No location is persisted or watched. */
export const BubbleClockWeather: React.FC<{ isEn: boolean }> = ({ isEn }) => {
  const [enabled, setEnabled] = useState(() => {
    try { return localStorage.getItem(KEY) === 'true'; } catch { return false; }
  });
  const [clockEnabled,setClockEnabled] = useState(()=>{try{return (localStorage.getItem(CLOCK_KEY) ?? localStorage.getItem('float_radio_bubble_clock_weather_v2')) === 'true';}catch{return false;}});
  const [style,setStyle] = useState<ClockStyle>(()=>{try{return clockStyle(localStorage.getItem(STYLE_KEY));}catch{return 'minimal';}});
  const [weather, setWeather] = useState<BubbleWeather | null>(null);
  const [status, setStatus] = useState<Status>('idle');
  const [retry, setRetry] = useState(0);
  const [noticeOpen, setNoticeOpen] = useState(false);
  const [noticeForEnable, setNoticeForEnable] = useState(false);
  const explicitRequest = useRef(false);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const noticeTrigger = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!enabled) { setWeather(null); setStatus('idle'); return; }
    let active = true;
    let controller: AbortController | null = null;
    let requestTimer: ReturnType<typeof setTimeout> | undefined;
    let refreshTimer: ReturnType<typeof setInterval> | undefined;
    let locationTimer: ReturnType<typeof setTimeout> | undefined;
    let locationFinished = false;
    setWeather(null);
    const explicit = explicitRequest.current;
    explicitRequest.current = false;

    const load = async (latitude: number, longitude: number) => {
      if (!active) return;
      controller?.abort();
      const request = new AbortController();
      controller = request;
      setStatus('loading');
      const timeout = setTimeout(() => request.abort(), 10000);
      requestTimer = timeout;
      try {
        const next = await fetchBubbleWeather(latitude, longitude, request.signal);
        if (active && controller === request && !request.signal.aborted) { setWeather(next); setStatus('ready'); }
      } catch (error) {
        // Do not continue presenting an old temperature as current after a failure.
        if (active && controller === request) { setWeather(null); setStatus(error instanceof BubbleWeatherError && error.code === 'not_configured' ? 'not_configured' : 'error'); }
      } finally { clearTimeout(timeout); }
    };
    const locate = () => {
      if (!active) return;
      if (!navigator.geolocation) { setStatus('unavailable'); return; }
      setStatus('locating');
      locationTimer = setTimeout(() => {
        if (active && !locationFinished) { locationFinished = true; setStatus('unavailable'); }
      }, 12000);
      navigator.geolocation.getCurrentPosition(position => {
        if (!active || locationFinished) return;
        locationFinished = true;
        clearTimeout(locationTimer);
        // Keep rounded coordinates in this effect only, not storage, analytics, or a watchPosition.
        const latitude = Number(position.coords.latitude.toFixed(2));
        const longitude = Number(position.coords.longitude.toFixed(2));
        void load(latitude, longitude);
        refreshTimer = setInterval(() => { if (!panelRef.current?.ownerDocument.hidden) void load(latitude, longitude); }, REFRESH_MS);
      }, error => {
        if (!active || locationFinished) return;
        locationFinished = true;
        clearTimeout(locationTimer);
        setStatus(error.code === 1 ? 'denied' : 'unavailable');
      }, { enableHighAccuracy: false, maximumAge: 600000, timeout: 10000 });
    };
    const start = async () => {
      // A saved display preference is not permission to re-prompt on every reopen.
      if (!explicit) {
        try {
          const permission = await navigator.permissions?.query({ name: 'geolocation' });
          if (!active) return;
          if (permission?.state !== 'granted') { setStatus(permission?.state === 'denied' ? 'denied' : 'permission'); return; }
        } catch { if (active) setStatus('permission'); return; }
      }
      try { locate(); } catch { if (active) setStatus('unavailable'); }
    };
    void start();
    return () => {
      active = false;
      controller?.abort();
      clearTimeout(requestTimer); clearTimeout(locationTimer); clearInterval(refreshTimer);
    };
  }, [enabled, retry]);

  const changeEnabled = (value: boolean) => {
    explicitRequest.current = value;
    try { localStorage.setItem(KEY, String(value)); } catch { /* This page still works without storage. */ }
    setEnabled(value);
  };
  const requestAgain = () => { explicitRequest.current = true; setRetry(n => n + 1); };
  const disclosure = isEn
    ? 'Weather alone needs browser location permission. Rounded coordinates are sent via this site and Cloudflare to MET Norway. Shared server caching is at least 3 hours, or longer when required by Expires. Coordinates are not saved in browser storage. The clock does not request location.'
    : 'Только погода запрашивает геолокацию. Округлённые координаты передаются через сайт и Cloudflare в MET Norway. Общий серверный кэш — минимум 3 часа или дольше по Expires. В браузере координаты не сохраняются. Часам геолокация не нужна.';
  const buttonClass = 'rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)] hover:bg-[var(--surface2)]';
  const closeNotice = () => { setNoticeOpen(false); noticeTrigger.current?.focus(); };
  const notice = noticeOpen && (
    <div className="fixed inset-0 z-50 p-2 grid place-items-center bg-black/70" onContextMenu={e => e.stopPropagation()}>
      <section role="dialog" aria-modal="true" aria-labelledby="bubble-weather-notice" onKeyDown={e => {
        if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closeNotice(); }
        if (e.key === 'Tab') {
          const nodes = Array.from(e.currentTarget.querySelectorAll<HTMLElement>('button:not([disabled]),[tabindex="0"]'));
          const first = nodes[0], last = nodes[nodes.length - 1];
          if (e.shiftKey && e.target === first) { e.preventDefault(); last?.focus(); }
          else if (!e.shiftKey && e.target === last) { e.preventDefault(); first?.focus(); }
        }
      }} className="w-full max-w-sm max-h-full overflow-auto rounded-xl border border-[var(--line)] bg-[var(--surface)] p-3 shadow-xl text-[var(--text)]">
        <h3 id="bubble-weather-notice" className="text-xs font-bold mb-2">{isEn ? 'Weather and location' : 'Погода и геолокация'}</h3>
        <div className="max-h-[130px] overflow-y-auto text-[11px] leading-4 space-y-2 select-text" tabIndex={0}>
          <p>{disclosure}</p>
          <p>Data from <a href="https://api.met.no/" target="_blank" rel="noopener noreferrer" className="underline">MET Norway</a> · <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener noreferrer" className="underline">CC BY 4.0</a>. {isEn ? 'Nearest forecast hour selected; temperature rounded for display.' : 'Выбран ближайший час прогноза; температура округлена для показа.'}</p>
          <p>{isEn ? 'MET Norway provides a forecast, not an on-site weather observation. Weather is for general information only. Conditions and forecasts are probabilistic and may be inaccurate for your location or time. Do not rely on this data alone for personal safety, aviation, marine navigation, emergencies or other safety-critical decisions. Consult official meteorological services and relevant authorities whenever accuracy is critical.' : 'MET Norway предоставляет прогноз, не измерение погоды в вашей точке. Погода предоставляется только для общей справки. Условия и прогнозы вероятностны и могут быть неточны для вашего места и времени. Не используйте эти данные как единственное основание решений о личной безопасности, авиации, морской навигации, чрезвычайных ситуациях и других критических действиях. Когда точность важна, обращайтесь к официальным метеослужбам и компетентным органам.'}</p>
        </div>
        <div className="mt-2 flex gap-2 text-[11px]">
          <button type="button" autoFocus onClick={closeNotice} className={`${buttonClass} border border-[var(--line)] px-3 py-2`}>{isEn ? 'Close' : 'Закрыть'}</button>
          {noticeForEnable && <button type="button" data-weather-confirm onClick={() => { setNoticeOpen(false); changeEnabled(true); }} className={`${buttonClass} border border-[var(--primary)] px-3 py-2`}>{isEn ? 'Enable' : 'Включить'}</button>}
        </div>
      </section>
    </div>
  );
  const label = weather ? weatherLabel(weather.symbol, isEn) : null;
  const stateText = status === 'locating' ? (isEn ? 'Locating…' : 'Геолокация…') :
    status === 'loading' ? (isEn ? 'Weather…' : 'Погода…') :
    status === 'denied' ? (isEn ? 'Location blocked' : 'Гео запрещена') :
    status === 'permission' || status === 'idle' ? (isEn ? 'Allow location' : 'Разрешить гео') :
    status === 'not_configured' ? (isEn ? 'Set up cache' : 'Настройте кэш') :
    status === 'unavailable' ? (isEn ? 'No location' : 'Нет геоданных') : (isEn ? 'No weather' : 'Нет погоды');
  const loading = status === 'loading' || status === 'locating';
  const temperature = weather ? `${Math.round(weather.temperature)}°C` : '';
  const weatherTitle = weather && label
    ? `${label.text}, ${temperature}. ${isEn ? 'Forecast for' : 'Прогноз на'} ${new Date(weather.validAt).toLocaleTimeString(isEn?'en-GB':'ru-RU',{hour:'2-digit',minute:'2-digit'})}. ${isEn ? 'Model updated' : 'Модель обновлена'}: ${new Date(weather.updatedAt).toLocaleString(isEn?'en-GB':'ru-RU')}. ${isEn ? 'Click to refresh location; source forecast is cached at least 3 hours.' : 'Нажмите для обновления точки; исходный прогноз кэшируется минимум на 3 часа.'}`
    : status === 'not_configured' ? (isEn ? 'The site owner must bind Cloudflare KV as WEATHER_CACHE and redeploy.' : 'Владельцу сайта нужно подключить Cloudflare KV как WEATHER_CACHE и опубликовать новый деплой.')
    : `${stateText}. ${disclosure} ${isEn ? 'If blocked, allow location in browser settings and retry.' : 'Если доступ запрещён, разрешите геолокацию в браузере и повторите.'}`;
  const names = isEn ? ['Minimal','LED','Analog','Flip','Time & date'] : ['Минимализм','LED','Аналоговые','Flip','Время и дата'];
  return (<>
    <div ref={panelRef} data-bubble-info className="h-9 w-full max-w-[260px] shrink-0 flex items-center gap-1" onContextMenu={e=>e.stopPropagation()}>
      <div data-clock-slot className="h-9 min-w-0 flex-[1.2] flex items-center gap-0.5 px-1 rounded-xl border border-[var(--line)] bg-[var(--surface)]/45 backdrop-blur-[6px]">
        {clockEnabled ? <>
          <BubbleClock style={style} isEn={isEn}/>
          <select aria-label={isEn?'Clock style':'Стиль часов'} title={isEn?'Choose one of 5 clock styles':'Выбрать один из 5 стилей часов'} value={style}
            onChange={e=>{const next=clockStyle(e.target.value);setStyle(next);save(STYLE_KEY,next);}}
            className="w-[18px] shrink-0 text-[10px] bg-[var(--surface2)] text-[var(--text)] rounded focus-visible:outline focus-visible:outline-[var(--primary)]">
            {CLOCK_STYLES.map((id,i)=><option key={id} value={id}>{i+1} · {names[i]}</option>)}
          </select>
          <button type="button" aria-label={isEn?'Hide clock':'Скрыть часы'} title={isEn?'Hide clock':'Скрыть часы'} className={`${buttonClass} w-4 h-6 shrink-0 text-xs`} onClick={()=>{setClockEnabled(false);save(CLOCK_KEY,'false');}}>×</button>
        </> : <button type="button" aria-pressed={false} aria-label={isEn?'Show clock':'Показать часы'} className={`${buttonClass} w-full h-7 text-[11px]`} onClick={()=>{setClockEnabled(true);save(CLOCK_KEY,'true');}}>◷ {isEn?'Clock':'Часы'}</button>}
      </div>
      <div data-weather-slot className="h-9 min-w-0 flex-1 flex items-center gap-0.5 px-1 rounded-xl border border-[var(--line)] bg-[var(--surface)]/45 backdrop-blur-[6px]">
        {!enabled ? <button type="button" data-enable-weather aria-pressed={false} title={disclosure} className={`${buttonClass} w-full h-7 text-[11px] leading-none`} onClick={e=>{noticeTrigger.current=e.currentTarget;setNoticeForEnable(true);setNoticeOpen(true);}}>☁ {isEn?'Weather':'Погода'}</button> : <>
          <div className="min-w-0 flex-1 flex flex-col items-center justify-center leading-none">
            <button type="button" disabled={loading} onClick={requestAgain} title={weatherTitle} aria-label={weatherTitle} className={`${buttonClass} w-full truncate px-0.5 text-[11px] leading-[15px] disabled:opacity-60`}>
              {weather&&label&&!loading?<><span aria-hidden="true">{label.icon} </span>{temperature}</>:stateText}
            </button>
            <span className="flex items-center gap-1"><a href="https://api.met.no/" target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer" className="text-[8px] leading-[10px] underline text-[var(--dim)]" title="Data from MET Norway · CC BY 4.0">MET Norway</a><button type="button" aria-label={isEn?'Weather information and terms':'Погода: информация и условия'} className="text-[10px] leading-[10px]" onClick={e=>{noticeTrigger.current=e.currentTarget;setNoticeForEnable(false);setNoticeOpen(true);}}>ⓘ</button></span>
          </div>
          <button type="button" aria-pressed={true} aria-label={isEn?'Hide weather':'Скрыть погоду'} title={isEn?'Hide weather':'Скрыть погоду'} className={`${buttonClass} w-4 h-6 shrink-0 text-xs`} onClick={()=>changeEnabled(false)}>×</button>
        </>}
      </div>
    </div>{notice}
  </>);
};
