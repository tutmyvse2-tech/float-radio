/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import React, { useEffect, useRef, useState } from 'react';
import type { PlayerMoodOption } from '../data/playerMoods';

/** Shared artwork/tint for the main player hero and detached Bubble.
 * The parent must be positioned and isolated so the negative decorative layer
 * stays above its background and below every control, including volume popovers.
 */
export const PlayerBackdrop: React.FC<{
  mood: PlayerMoodOption;
  stationImage?: string;
}> = ({ mood, stationImage }) => {
  const root = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') {setVisible(true);return;}
    const observer = new IntersectionObserver(entries => setVisible(entries.some(e => e.isIntersecting)), {threshold:0});
    if(root.current)observer.observe(root.current);
    return () => observer.disconnect();
  }, []);
  return <div ref={root} aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
    {visible && (mood.image ? (
      <img
        key={mood.image}
        src={mood.image}
        alt=""
        referrerPolicy="no-referrer"
        className="absolute inset-0 w-full h-full object-cover opacity-75 transition-opacity duration-500"
      />
    ) : stationImage ? (
      <img
        key={stationImage}
        src={stationImage}
        alt=""
        referrerPolicy="no-referrer"
        className="absolute inset-0 w-full h-full object-cover opacity-[0.14] blur-2xl scale-125"
        onError={e => { e.currentTarget.style.display = 'none'; }}
      />
    ) : null)}
    <div className={`absolute inset-0 bg-gradient-to-b ${mood.tintGradient}`} />
    {mood.image && <div className="absolute inset-0 bg-[var(--bg)]/25" />}
  </div>
};
