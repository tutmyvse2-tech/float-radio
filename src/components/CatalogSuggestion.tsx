import React, { useEffect, useRef, useState } from 'react';
import { useI18n } from '../i18n';

// No collection endpoint has been approved. Export a real local draft instead
// of displaying a fake successful submission or transmitting visitor data.
export function CatalogSuggestion({ kind, initialName, onClose }: { kind: 'station' | 'genre'; initialName: string; onClose: () => void }) {
  const { isEn } = useI18n();
  const dialog = useRef<HTMLDialogElement>(null);
  const [saved, setSaved] = useState(false);
  useEffect(() => { dialog.current?.showModal(); return () => dialog.current?.close(); }, []);
  return <dialog ref={dialog} onCancel={onClose} onClick={e => { if (e.target === e.currentTarget) onClose(); }} className="w-[min(92vw,480px)] max-h-[90dvh] overflow-y-auto rounded-2xl p-5 border border-[var(--line)] bg-[var(--surface)] text-[var(--text)] shadow-2xl backdrop:bg-black/70" aria-labelledby="suggestion-title">
    <form className="flex flex-col gap-3" onSubmit={e => {
      e.preventDefault();
      const data = new FormData(e.currentTarget);
      const draft = { type: kind, name: String(data.get('name') || '').trim(), country: String(data.get('country') || '').trim(), website: String(data.get('website') || '').trim(), genre: String(data.get('genre') || '').trim(), stream: String(data.get('stream') || '').trim() };
      const blob = new Blob([JSON.stringify(draft, null, 2)], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob), link = document.createElement('a');
      link.href = url; link.download = `float-radio-${kind}-suggestion.json`; document.body.append(link); link.click(); link.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000); setSaved(true);
    }}>
      <div className="flex justify-between items-start gap-3"><h2 id="suggestion-title" className="text-lg font-bold">{kind === 'station' ? (isEn ? 'Suggest a station' : 'Предложить станцию') : (isEn ? 'Suggest a genre' : 'Предложить жанр')}</h2><button type="button" onClick={onClose} aria-label={isEn ? 'Close' : 'Закрыть'} className="px-2">×</button></div>
      <p className="text-sm text-[var(--dim)]">{isEn ? 'Online submission is not connected yet. Save a draft file on your device; nothing is sent or automatically added to the public catalogue.' : 'Онлайн-отправка пока не подключена. Сохраните файл заявки на своём устройстве; данные никуда не отправляются и не добавляются в общий каталог автоматически.'}</p>
      <label>{isEn ? 'Name' : 'Название'}<input name="name" required maxLength={200} defaultValue={initialName} className="w-full rounded-lg p-2 bg-[var(--surface2)]" /></label>
      <label>{isEn ? 'Official website or catalogue page (optional)' : 'Официальный сайт или страница каталога (необязательно)'}<input name="website" type="url" pattern="https?://.*" maxLength={1000} className="w-full rounded-lg p-2 bg-[var(--surface2)]" /></label>
      {kind === 'station' && <><label>{isEn ? 'Country (optional)' : 'Страна (необязательно)'}<input name="country" maxLength={100} className="w-full rounded-lg p-2 bg-[var(--surface2)]" /></label><label>{isEn ? 'Genre (optional)' : 'Жанр (необязательно)'}<input name="genre" maxLength={100} className="w-full rounded-lg p-2 bg-[var(--surface2)]" /></label><label>{isEn ? 'Direct HTTPS stream (optional)' : 'Прямой HTTPS-поток (необязательно)'}<input name="stream" type="url" pattern="https://.*" maxLength={1000} className="w-full rounded-lg p-2 bg-[var(--surface2)]" /></label></>}
      <button type="submit" className="rounded-lg px-4 py-2 bg-[var(--primary)] text-[var(--primary-ink)] font-bold">{isEn ? 'Download suggestion draft' : 'Скачать файл заявки'}</button>
      {saved && <p role="status">{isEn ? 'The draft file was prepared for download. It was not submitted to the site.' : 'Файл заявки подготовлен для скачивания. На сайт заявка не отправлена.'}</p>}
    </form>
  </dialog>;
}
