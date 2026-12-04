import React, { useEffect, useRef, useState } from 'react';
import { fetchBubbleWeather, weatherLabel, BubbleWeatherError, type BubbleWeather } from '../services/bubbleWeather';

const KEY = 'float_radio_bubble_clock_weather_v2';
const REFRESH_MS = 15 * 60 * 1000;
type Status = 'idle' | 'locating' | 'loading' | 'ready' | 'permission' | 'denied' | 'unavailable' | 'not_configured' | 'error';

/** Only mounted inside the detached Bubble. No location is persisted or watched. */
export const BubbleClockWeather: React.FC<{ isEn: boolean }> = ({ isEn }) => {
  const [enabled, setEnabled] = useState(() => {
    try { return localStorage.getItem(KEY) === 'true'; } catch { return false; }
  });
  const [now, setNow] = useState(() => new Date());
  const [weather, setWeather] = useState<BubbleWeather | null>(null);
  const [status, setStatus] = useState<Status>('idle');
  const [retry, setRetry] = useState(0);
  const [noticeOpen, setNoticeOpen] = useState(false);
  const [noticeForEnable, setNoticeForEnable] = useState(false);
  const explicitRequest = useRef(false);
  const noticeTrigger = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!enabled) return;
    setNow(new Date());
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, [enabled]);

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
        refreshTimer = setInterval(() => { void load(latitude, longitude); }, REFRESH_MS);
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
    ? 'Weather uses browser location permission. Coordinates rounded to 2 decimals are sent via this site and Cloudflare to WeatherAPI.com. Cloudflare caches the weather for 15 minutes; no coordinates are saved in browser storage.'
    : 'Погода запрашивает разрешение на геолокацию. Координаты с округлением до 2 знаков передаются через сайт и Cloudflare в WeatherAPI.com. Кэш погоды на Cloudflare — 15 минут; в браузере координаты не сохраняются.';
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
        <h3 id="bubble-weather-notice" className="text-xs font-bold mb-2">{isEn ? 'Clock & weather' : 'Часы и погода'}</h3>
        <div className="max-h-[130px] overflow-y-auto text-[11px] leading-4 space-y-2 select-text" tabIndex={0}>
          <p>{disclosure}</p>
          <p>{isEn ? 'Weather is for general information only. Conditions and forecasts are probabilistic and may be inaccurate for your location or time. Do not rely on this data alone for personal safety, aviation, marine navigation, emergencies or other safety-critical decisions. Consult official meteorological services and relevant authorities whenever accuracy is critical.' : 'Погода предоставляется только для общей справки. Условия и прогнозы вероятностны и могут быть неточны для вашего места и времени. Не используйте эти данные как единственное основание решений о личной безопасности, авиации, морской навигации, чрезвычайных ситуациях и других критических действиях. Когда точность важна, обращайтесь к официальным метеослужбам и компетентным органам.'}</p>
        </div>
        <div className="mt-2 flex gap-2 text-[11px]">
          <button type="button" autoFocus onClick={closeNotice} className={`${buttonClass} border border-[var(--line)] px-3 py-2`}>{isEn ? 'Close' : 'Закрыть'}</button>
          {noticeForEnable && <button type="button" data-weather-confirm onClick={() => { setNoticeOpen(false); changeEnabled(true); }} className={`${buttonClass} border border-[var(--primary)] px-3 py-2`}>{isEn ? 'Enable' : 'Включить'}</button>}
        </div>
      </section>
    </div>
  );
  if (!enabled) return (<>
    <div data-bubble-info className="h-8 w-full max-w-[260px] shrink-0 flex items-center justify-center">
      <button type="button" aria-pressed={false} onClick={e => { noticeTrigger.current = e.currentTarget; setNoticeForEnable(true); setNoticeOpen(true); }} title={disclosure}
        className={`${buttonClass} px-3 py-0.5 flex flex-col items-center text-[10px] leading-[13px] text-[var(--dim)] border border-[var(--line)] bg-[var(--surface)]/90`}>
        <span><span aria-hidden="true">◷ ☁ </span>{isEn ? 'Clock & weather' : 'Часы и погода'}</span>
        <span className="text-[8px] leading-[10px]">{isEn ? 'Location → WeatherAPI.com' : 'Геолокация → WeatherAPI.com'}</span>
      </button>
    </div>{notice}
  </>);

  const label = weather ? weatherLabel(weather.code, weather.isDay, isEn) : null;
  const stateText = status === 'locating' ? (isEn ? 'Locating…' : 'Геолокация…') :
    status === 'loading' ? (isEn ? 'Weather…' : 'Погода…') :
    status === 'denied' ? (isEn ? 'Location blocked' : 'Гео запрещена') :
    status === 'permission' || status === 'idle' ? (isEn ? 'Allow location' : 'Разрешить гео') :
    status === 'not_configured' ? (isEn ? 'Weather not set up' : 'Погода не настроена') :
    status === 'unavailable' ? (isEn ? 'No location' : 'Нет геоданных') : (isEn ? 'No weather' : 'Нет погоды');
  const loading = status === 'loading' || status === 'locating';
  const temperature = weather ? `${Math.round(weather.temperature)}°C` : '';
  const weatherTitle = weather && label
    ? `${label.text}, ${temperature}. ${isEn ? 'Data time' : 'Время данных'}: ${new Date(weather.observedAt).toLocaleTimeString(isEn ? 'en-GB' : 'ru-RU', { hour: '2-digit', minute: '2-digit' })}. ${isEn ? 'Click to update location and weather. Informational only; not for safety decisions.' : 'Нажмите для обновления. Справочная погода; не для решений о безопасности.'}`
    : status === 'not_configured' ? (isEn ? 'The site owner must set the server WEATHERAPI_KEY secret and redeploy.' : 'Владельцу сайта нужно задать серверный секрет WEATHERAPI_KEY и выполнить новое развёртывание.')
    : `${stateText}. ${disclosure} ${isEn ? 'If blocked, allow location for float-radio.com in browser settings and retry.' : 'Если доступ запрещён, разрешите геолокацию для float-radio.com в браузере и повторите.'}`;
  return (<>
    <div data-bubble-info className="h-8 w-full max-w-[260px] shrink-0 flex items-center gap-2 px-2 rounded-full border border-[var(--line)] bg-[var(--surface)]/95 text-[var(--text)]"
      onContextMenu={e => e.stopPropagation()}>
      <time dateTime={now.toISOString()} title={now.toLocaleString(isEn ? 'en-GB' : 'ru-RU')} className="shrink-0 text-[15px] font-semibold tabular-nums leading-none">
        {now.toLocaleTimeString(isEn ? 'en-GB' : 'ru-RU', { hour: '2-digit', minute: '2-digit', hour12: false })}
      </time>
      <div className="min-w-0 flex-1 flex flex-col items-center justify-center leading-none">
        <button type="button" onClick={requestAgain} disabled={loading} title={weatherTitle} aria-label={weatherTitle}
          className={`${buttonClass} max-w-full truncate px-1 text-[11px] leading-[14px] disabled:opacity-60`}>
          {weather && label && !loading ? <><span aria-hidden="true">{label.icon} </span>{temperature}</> : stateText}
        </button>
        <span className="flex items-center gap-1"><a href="https://www.weatherapi.com/" target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer"
          className="text-[8px] leading-[10px] text-[var(--dim)] underline" title="Weather data by WeatherAPI.com">WeatherAPI.com</a><button type="button" aria-label={isEn ? 'Weather information and terms' : 'Погода: информация и условия'} title={isEn ? 'Information and terms' : 'Информация и условия'} className="text-[10px] leading-[10px]" onClick={e => { noticeTrigger.current = e.currentTarget; setNoticeForEnable(false); setNoticeOpen(true); }}>ⓘ</button></span>
      </div>
      <button type="button" onClick={() => changeEnabled(false)} aria-pressed={true}
        aria-label={isEn ? 'Hide clock and weather' : 'Скрыть часы и погоду'} title={isEn ? 'Hide clock and weather' : 'Скрыть часы и погоду'}
        className={`${buttonClass} w-6 h-6 shrink-0 text-[var(--dim)] flex items-center justify-center text-sm`}>×</button>
    </div>{notice}
  </>);
};
