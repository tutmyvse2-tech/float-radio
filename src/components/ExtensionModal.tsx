/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { X, Download, Puzzle, Check, Copy, Radio } from 'lucide-react';

interface ExtensionModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const ExtensionModal: React.FC<ExtensionModalProps> = ({ isOpen, onClose }) => {
  const [copiedUrl, setCopiedUrl] = useState<'chrome' | 'edge' | null>(null);

  if (!isOpen) return null;

  const copyAddress = (target: 'chrome' | 'edge') => {
    const value = target === 'chrome' ? 'chrome://extensions' : 'edge://extensions';
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(value).catch(() => {});
    }
    setCopiedUrl(target);
    setTimeout(() => setCopiedUrl(null), 1800);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-fade-in"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-3xl bg-[var(--surface)] border border-[var(--line)] shadow-[0_24px_60px_rgba(2,6,18,0.65)] overflow-hidden text-[var(--text)]"
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[var(--line)] bg-[var(--surface2)]/40">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-[var(--primary-soft)] border border-[var(--primary-line)] text-[var(--primary)] flex items-center justify-center shrink-0">
              <Puzzle className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-extrabold tracking-tight">
                Расширение для Chrome и Edge
              </h2>
              <p className="text-xs text-[var(--dim)]">
                Плавающий пузырь поверх любых сайтов и вкладок
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full flex items-center justify-center text-[var(--dim)] hover:text-[var(--text)] hover:bg-[var(--surface2)] transition-colors cursor-pointer"
            aria-label="Закрыть"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 space-y-5">
          <div className="rounded-2xl bg-[var(--surface2)]/60 border border-[var(--line)] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-xl bg-[var(--primary)]/15 text-[var(--primary)] flex items-center justify-center shrink-0 mt-0.5">
                <Radio className="w-4 h-4" />
              </div>
              <div>
                <div className="text-sm font-bold">Float Radio Extension (MV3)</div>
                <div className="text-xs text-[var(--dim)] leading-relaxed">
                  Фоновое радио через Offscreen Audio, поиск станций, ICY-треки и пузырь на каждом сайте.
                </div>
              </div>
            </div>
            <a
              href="/float-radio-extension.zip"
              download="float-radio-extension.zip"
              className="h-10 px-4 rounded-xl bg-[var(--primary)] text-[var(--primary-ink)] font-bold text-xs flex items-center justify-center gap-2 shrink-0 hover:brightness-110 active:scale-95 transition-all shadow-[0_0_20px_var(--primary-glow)]"
            >
              <Download className="w-4 h-4 stroke-[2.5]" />
              <span>Скачать .zip</span>
            </a>
          </div>

          <div className="space-y-3">
            <div className="text-xs font-bold uppercase tracking-wider text-[var(--dim)]">
              Как установить за 3 шага
            </div>

            <ol className="space-y-2.5 text-xs leading-relaxed">
              <li className="flex gap-3 p-3 rounded-2xl bg-[var(--surface2)]/40 border border-[var(--line)]">
                <span className="w-5 h-5 rounded-full bg-[var(--primary-soft)] text-[var(--primary)] font-bold flex items-center justify-center shrink-0 text-[11px]">
                  1
                </span>
                <div>
                  Скачайте и <strong className="text-[var(--text)]">распакуйте архив</strong>{' '}
                  <code className="px-1.5 py-0.5 rounded bg-[var(--surface2)] text-[var(--primary)] font-mono text-[11px]">
                    float-radio-extension.zip
                  </code>{' '}
                  в отдельную папку на компьютере.
                </div>
              </li>

              <li className="flex gap-3 p-3 rounded-2xl bg-[var(--surface2)]/40 border border-[var(--line)]">
                <span className="w-5 h-5 rounded-full bg-[var(--primary-soft)] text-[var(--primary)] font-bold flex items-center justify-center shrink-0 text-[11px]">
                  2
                </span>
                <div className="flex-1 min-w-0">
                  <div>
                    Откройте страницу расширений и включите{' '}
                    <strong className="text-[var(--text)]">«Режим разработчика»</strong>:
                  </div>
                  <div className="flex flex-wrap items-center gap-2 mt-2">
                    <button
                      type="button"
                      onClick={() => copyAddress('chrome')}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[var(--surface)] border border-[var(--line)] hover:border-[var(--primary-line)] font-mono text-[11px] text-[var(--text)] cursor-pointer transition-colors"
                    >
                      <span>chrome://extensions</span>
                      {copiedUrl === 'chrome' ? (
                        <Check className="w-3 h-3 text-[var(--primary)]" />
                      ) : (
                        <Copy className="w-3 h-3 text-[var(--dim)]" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => copyAddress('edge')}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[var(--surface)] border border-[var(--line)] hover:border-[var(--primary-line)] font-mono text-[11px] text-[var(--text)] cursor-pointer transition-colors"
                    >
                      <span>edge://extensions</span>
                      {copiedUrl === 'edge' ? (
                        <Check className="w-3 h-3 text-[var(--primary)]" />
                      ) : (
                        <Copy className="w-3 h-3 text-[var(--dim)]" />
                      )}
                    </button>
                  </div>
                </div>
              </li>

              <li className="flex gap-3 p-3 rounded-2xl bg-[var(--surface2)]/40 border border-[var(--line)]">
                <span className="w-5 h-5 rounded-full bg-[var(--primary-soft)] text-[var(--primary)] font-bold flex items-center justify-center shrink-0 text-[11px]">
                  3
                </span>
                <div>
                  Нажмите <strong className="text-[var(--text)]">«Загрузить распакованное расширение»</strong>{' '}
                  и выберите распакованную папку. После этого плавающий пузырь появится на всех сайтах!
                </div>
              </li>
            </ol>
          </div>
        </div>
      </div>
    </div>
  );
};
