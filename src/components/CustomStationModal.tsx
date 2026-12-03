import { useI18n } from '../i18n';
/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { X, Plus, Radio } from 'lucide-react';
import { useRadio } from '../context/RadioContext';

interface CustomStationModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const CustomStationModal: React.FC<CustomStationModalProps> = ({ isOpen, onClose }) => {

  const { t, isEn, lang } = useI18n();
  const { addCustomStation, showToast } = useRadio();

  const [name, setName] = useState('');
  const [url, setUrl] = useState('');
  const [genre, setGenre] = useState('');
  const [country, setCountry] = useState('');
  const [favicon, setFavicon] = useState('');

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    const trimmedUrl = url.trim();
    if (!trimmedUrl) {
      showToast(t('Укажите ссылку на аудиопоток'));
      return;
    }

    if (!/^https:\/\//i.test(trimmedUrl)) {
      showToast(t('Ссылка должна начинаться с https://'));
      return;
    }

    const stationName = name.trim() || t('Мой поток');

    addCustomStation({
      name: stationName,
      url: trimmedUrl,
      genre: genre.trim() || t('Свой поток'),
      country: country.trim().toUpperCase() || '',
      countryName: '',
      favicon: favicon.trim() || '',
      bitrate: 128
    });

    setName('');
    setUrl('');
    setGenre('');
    setCountry('');
    setFavicon('');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in">
      <div className="w-full max-w-md rounded-2xl bg-[var(--surface)] border border-[var(--line)] shadow-[var(--shadow)] overflow-hidden flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--line)]">
          <div className="flex items-center gap-2">
            <Radio className="w-4 h-4 text-[var(--primary)]" />
            <h2 className="text-sm font-bold text-[var(--text)]">{t("Добавить свою радиостанцию")}</h2>
          </div>
          <button
            onClick={onClose}
            className="w-7 h-7 rounded-lg flex items-center justify-center text-[var(--dim)] hover:text-[var(--text)] hover:bg-[var(--surface2)] transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-5 flex flex-col gap-3.5 text-xs">
          <div>
            <label className="block text-[var(--dim)] font-medium mb-1">
              {t("Название радиостанции *")}
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={e => setName(e.target.value)}
              placeholder={t("Например: Моё любимое радио")}
              className="w-full h-9 px-3 rounded-xl bg-[var(--surface2)] border border-[var(--line)] text-sm text-[var(--text)] placeholder-[var(--dim)] focus:outline-none focus:border-[var(--primary)]"
            />
          </div>

          <div>
            <label className="block text-[var(--dim)] font-medium mb-1">
              {t("Ссылка на поток (URL) *")}
            </label>
            <input
              type="url"
              required
              value={url}
              onChange={e => setUrl(e.target.value)}
              placeholder="https://example.com/stream.mp3"
              className="w-full h-9 px-3 rounded-xl bg-[var(--surface2)] border border-[var(--line)] text-sm text-[var(--text)] placeholder-[var(--dim)] focus:outline-none focus:border-[var(--primary)]"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[var(--dim)] font-medium mb-1">
                {t("Жанр")}
              </label>
              <input
                type="text"
                value={genre}
                onChange={e => setGenre(e.target.value)}
                placeholder={t("Рок, Джаз...")}
                className="w-full h-9 px-3 rounded-xl bg-[var(--surface2)] border border-[var(--line)] text-sm text-[var(--text)] placeholder-[var(--dim)] focus:outline-none focus:border-[var(--primary)]"
              />
            </div>
            <div>
              <label className="block text-[var(--dim)] font-medium mb-1">
                {t("Код страны (ISO)")}
              </label>
              <input
                type="text"
                maxLength={2}
                value={country}
                onChange={e => setCountry(e.target.value.toUpperCase())}
                placeholder="RU, US, FR..."
                className="w-full h-9 px-3 rounded-xl bg-[var(--surface2)] border border-[var(--line)] text-sm text-[var(--text)] placeholder-[var(--dim)] focus:outline-none focus:border-[var(--primary)] uppercase"
              />
            </div>
          </div>

          <div>
            <label className="block text-[var(--dim)] font-medium mb-1">
              {t("Ссылка на логотип (необязательно)")}
            </label>
            <input
              type="url"
              value={favicon}
              onChange={e => setFavicon(e.target.value)}
              placeholder="https://example.com/logo.png"
              className="w-full h-9 px-3 rounded-xl bg-[var(--surface2)] border border-[var(--line)] text-sm text-[var(--text)] placeholder-[var(--dim)] focus:outline-none focus:border-[var(--primary)]"
            />
          </div>

          <div className="pt-2 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="h-9 px-4 rounded-xl bg-[var(--surface2)] hover:bg-[var(--surface3)] text-[var(--text)] font-semibold transition-colors"
            >
              {t("Отмена")}
            </button>
            <button
              type="submit"
              className="h-9 px-4 rounded-xl bg-[var(--primary)] hover:brightness-105 text-[var(--primary-ink)] font-semibold flex items-center gap-1.5 transition-all shadow-md shadow-[var(--primary-glow)]"
            >
              <Plus className="w-4 h-4 stroke-[2.5]" />
              <span>{t("Добавить и включить")}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
