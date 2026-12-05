import React, { useState } from 'react';
import { BubbleClock, CLOCK_STYLES, clockStyle, type ClockStyle } from './BubbleClock';

// Compact player deliberately mounts no weather component or location effects.
export function BubbleClockOnly({ isEn }: { isEn: boolean }) {
  const [enabled, setEnabled] = useState(() => { try { return (localStorage.getItem('float_radio_bubble_clock_v1') ?? localStorage.getItem('float_radio_bubble_clock_weather_v2')) === 'true'; } catch { return false; } });
  const [style, setStyle] = useState<ClockStyle>(() => { try { return clockStyle(localStorage.getItem('float_radio_bubble_clock_style_v1')); } catch { return 'minimal'; } });
  const save = (key: string, value: string) => { try { localStorage.setItem(key, value); } catch {} };
  const names = isEn ? ['Minimal', 'LED', 'Analog', 'Flip', 'Time & date'] : ['Минимализм', 'LED', 'Аналоговые', 'Flip', 'Время и дата'];
  return <div data-compact-clock className="h-9 w-[200px] max-w-full shrink-0 flex items-center gap-1 rounded-xl border border-[var(--line)] bg-[var(--surface)]/45 px-1">
    {enabled ? <><BubbleClock style={style} isEn={isEn} /><select aria-label={isEn ? 'Clock style' : 'Стиль часов'} value={style} className="w-5 text-[10px] rounded bg-[var(--surface2)]" onChange={e => { const next = clockStyle(e.target.value); setStyle(next); save('float_radio_bubble_clock_style_v1', next); }}>{CLOCK_STYLES.map((id, i) => <option key={id} value={id}>{i + 1} · {names[i]}</option>)}</select><button aria-label={isEn ? 'Hide clock' : 'Скрыть часы'} onClick={() => { setEnabled(false); save('float_radio_bubble_clock_v1', 'false'); }} className="px-1">×</button></> : <button className="w-full text-xs" onClick={() => { setEnabled(true); save('float_radio_bubble_clock_v1', 'true'); }}>{isEn ? 'Show clock' : 'Показать часы'}</button>}
  </div>;
}
