import React, { useEffect, useState } from 'react';
export const CLOCK_STYLES = ['minimal', 'led', 'analog', 'flip', 'date'] as const;
export type ClockStyle = typeof CLOCK_STYLES[number];
export function clockStyle(value: unknown): ClockStyle { return CLOCK_STYLES.includes(value as ClockStyle) ? value as ClockStyle : 'minimal'; }
const segments = ['abcdef','bc','abdeg','abcdg','bcfg','acdfg','acdefg','abc','abcdefg','abcdfg'];
const bars: Record<string, [number,number,number,number]> = {a:[3,1,10,3],b:[13,4,3,9],c:[13,16,3,9],d:[3,26,10,3],e:[0,16,3,9],f:[0,4,3,9],g:[3,13,10,3]};
export const ClockFace: React.FC<{ now: Date; style: ClockStyle; isEn: boolean }> = ({ now, style, isEn }) => {
  const hh = String(now.getHours()).padStart(2,'0'), mm = String(now.getMinutes()).padStart(2,'0');
  const time = `${hh}:${mm}`;
  const label = now.toLocaleString(isEn ? 'en-GB' : 'ru-RU', { hour12: false });
  const digits = (hh+mm).split('');
  return <time data-clock-style={style} dateTime={now.toISOString()} title={label} aria-label={label} className="min-w-0 flex-1 h-8 flex items-center justify-center tabular-nums text-[var(--text)]">
    {style === 'minimal' && <span className="text-[19px] leading-none font-semibold tracking-tight">{time}</span>}
    {style === 'led' && <svg aria-hidden="true" viewBox="0 0 88 31" className="w-[88px] h-7 rounded bg-[#041218] text-[#14F1D9] p-0.5">
      {digits.map((d,i) => <g key={i} transform={`translate(${i*19+(i>1?10:0)},0)`}>{Object.entries(bars).map(([name,r]) => <rect key={name} x={r[0]} y={r[1]} width={r[2]} height={r[3]} rx="0.8" fill="currentColor" opacity={segments[Number(d)].includes(name)?1:0.09}/>)}</g>)}
      <circle cx="41" cy="10" r="1.5" fill="currentColor"/><circle cx="41" cy="21" r="1.5" fill="currentColor"/>
    </svg>}
    {style === 'analog' && <span className="flex items-center gap-1"><svg aria-hidden="true" viewBox="0 0 40 40" className="w-8 h-8 text-[var(--text)]">
      <circle cx="20" cy="20" r="18.5" fill="var(--surface)" stroke="var(--primary)" strokeWidth="1"/>
      {Array.from({length:12},(_,i)=><line key={i} x1="20" y1="3" x2="20" y2={i%3===0?6:4.5} stroke="currentColor" strokeWidth="1" transform={`rotate(${i*30} 20 20)`}/>)}
      <line x1="20" y1="20" x2="20" y2="11" stroke="currentColor" strokeWidth="2" strokeLinecap="round" transform={`rotate(${(now.getHours()%12)*30+now.getMinutes()/2} 20 20)`}/>
      <line x1="20" y1="20" x2="20" y2="6" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" transform={`rotate(${now.getMinutes()*6+now.getSeconds()/10} 20 20)`}/>
      <line x1="20" y1="23" x2="20" y2="5" stroke="var(--primary)" strokeWidth="0.7" transform={`rotate(${now.getSeconds()*6} 20 20)`}/>
      <circle cx="20" cy="20" r="1.7" fill="var(--primary)"/>
    </svg><span aria-hidden="true" className="text-[10px]">{time}</span></span>}
    {style === 'flip' && <span aria-hidden="true" className="flex items-center gap-0.5"><style>{'@keyframes fr-bubble-flip{from{transform:perspective(80px) rotateX(-65deg);opacity:.65}to{transform:perspective(80px) rotateX(0);opacity:1}}@media(prefers-reduced-motion:no-preference){.fr-bubble-flip-digit{animation:fr-bubble-flip .22s ease-out}}'}</style>{digits.map((d,i)=><React.Fragment key={i}>{i===2 && <span className="text-xs mx-0.5">:</span>}<span key={d} className="fr-bubble-flip-digit relative inline-flex w-[17px] h-[25px] rounded items-center justify-center bg-[var(--surface2)] border border-[var(--line)] font-mono text-[18px] shadow-sm"><span>{d}</span><span className="absolute left-0 right-0 top-1/2 border-t border-[var(--bg)]"/></span></React.Fragment>)}</span>}
    {style === 'date' && <span className="flex flex-col items-center leading-none"><span className="font-semibold text-[16px]">{time}</span><span className="text-[9px] text-[var(--dim)] mt-0.5">{now.toLocaleDateString(isEn?'en-GB':'ru-RU',{day:'numeric',month:'short'})}</span></span>}
  </time>;
};
/** The clock has no weather/geolocation/network dependency. */
export const BubbleClock: React.FC<{ style: ClockStyle; isEn: boolean }> = props => {
  const [now,setNow]=useState(()=>new Date());
  useEffect(()=>{ const timer=setInterval(()=>setNow(new Date()),1000); return ()=>clearInterval(timer); },[]);
  return <ClockFace {...props} now={now}/>;
};
