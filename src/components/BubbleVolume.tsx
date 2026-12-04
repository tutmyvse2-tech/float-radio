import React from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import { useRadio } from '../context/RadioContext';
import { useI18n } from '../i18n';

// Shared by the in-page bubble and the compact Document PiP player.
export const BubbleVolume: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  const { volume, muted, setVolume, toggleMute } = useRadio();
  const { t } = useI18n();
  const value = muted ? 0 : volume;
  const percent = Math.round(value * 100);
  return (
    <div
      data-bubble-volume
      className={`${compact ? 'my-0' : 'my-2'} flex items-center gap-2 w-44 max-w-full shrink-0 rounded-full border border-[var(--line)] bg-[var(--surface)]/45 backdrop-blur-[6px] px-2 py-1 text-[var(--text)]`}
      style={{ touchAction: 'auto' }}
      onPointerDown={e => e.stopPropagation()}
      onPointerUp={e => e.stopPropagation()}
      onClick={e => e.stopPropagation()}
      onContextMenu={e => e.stopPropagation()}
    >
      <button
        type="button"
        onClick={toggleMute}
        aria-label={muted ? t('Включить звук (M)') : t('Выключить звук (M)')}
        title={muted ? t('Включить звук (M)') : t('Выключить звук (M)')}
        className="h-7 w-7 shrink-0 flex items-center justify-center rounded-full hover:bg-[var(--surface2)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)]"
      >
        {muted || volume === 0 ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
      </button>
      <input
        type="range"
        min={0}
        max={1}
        step={0.01}
        value={value}
        onChange={e => setVolume(Number(e.currentTarget.value))}
        aria-label={t('Громкость')}
        aria-valuetext={`${percent}%`}
        className="min-w-0 flex-1 h-1.5 rounded-full appearance-none cursor-pointer accent-[var(--primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)]"
        style={{ background: `linear-gradient(to right, var(--primary) ${percent}%, var(--surface3) ${percent}%)` }}
      />
      <span aria-hidden="true" className="w-8 shrink-0 text-right text-[10px] tabular-nums text-[var(--dim)]">{percent}%</span>
    </div>
  );
};
