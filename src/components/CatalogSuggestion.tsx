import React, { useEffect, useRef, useState } from 'react';
import { useI18n } from '../i18n';
import { suggestionResponseError } from '../utils/suggestionResponseError';
import { suggestionIssue, normalizeSuggestionWebsite, type SuggestionField } from '../utils/suggestionValidation';

export function CatalogSuggestion({ kind, initialName, onClose }: { kind: 'station' | 'genre'; initialName: string; onClose: () => void }) {
  const { isEn } = useI18n();
  const dialog = useRef<HTMLDialogElement>(null);
  const pending = useRef(false);
  const controller = useRef<AbortController | null>(null);
  const [invalidField, setInvalidField] = useState<SuggestionField | null>(null);
  const [busy, setBusy] = useState(false), [saved, setSaved] = useState(''), [error, setError] = useState('');
  useEffect(() => { dialog.current?.showModal(); return () => { controller.current?.abort(); dialog.current?.close(); }; }, []);
  useEffect(() => { setError(''); setInvalidField(null); }, [isEn]);
  const text = (ru: string, en: string) => isEn ? en : ru;
  return <dialog ref={dialog} onCancel={e => { if (pending.current) e.preventDefault(); else onClose(); }} className="w-[min(94vw,560px)] max-h-[90dvh] overflow-y-auto rounded-2xl p-5 border border-[var(--line)] bg-[var(--surface)] text-[var(--text)] shadow-2xl backdrop:bg-black/70" aria-labelledby="suggestion-title">
    <form noValidate lang={isEn ? 'en' : 'ru'} className="flex flex-col gap-3 [&_[aria-invalid=true]]:outline [&_[aria-invalid=true]]:outline-2 [&_[aria-invalid=true]]:outline-amber-400" onInput={() => { setInvalidField(null); setError(''); }} onSubmit={async e => {
      e.preventDefault(); if (pending.current) return;
      const form = e.currentTarget, fields = new FormData(form);
      const data = Object.fromEntries(['name','country','website','genre','stream','comment'].map(key => [key, String(fields.get(key) || '').trim()]));
      const issue = suggestionIssue(kind, data);
      if (issue) {
        const messages = {
          name: text('Введите название: не менее 2 символов.', 'Enter a name with at least 2 characters.'),
          websiteRequired: text('Укажите сайт или страницу станции, например www.example.com.', 'Enter a website or station page, for example www.example.com.'),
          websiteUrl: text('Проверьте адрес сайта, например www.example.com. Логин и пароль в ссылке не нужны.', 'Check the website address, for example www.example.com. Do not include a username or password.'),
          streamUrl: text('Введите полный адрес потока, начиная с https://, или оставьте поле пустым. Логин и пароль в ссылке недопустимы.', 'Enter a full stream URL starting with https://, or leave this field empty. Do not include a username or password.'),
          tooLong: text('Слишком длинное значение. Сократите текст в выделенном поле.', 'This entry is too long. Shorten the text in the highlighted field.'),
          invalidCharacters: text('Удалите недопустимые управляющие символы из выделенного поля.', 'Remove invalid control characters from the highlighted field.'),
        };
        setInvalidField(issue.field); setError(messages[issue.code]);
        (form.elements.namedItem(issue.field) as HTMLElement | null)?.focus();
        return;
      }
      data.website = normalizeSuggestionWebsite(data.website);
      setInvalidField(null);
      pending.current = true; setBusy(true); setError('');
      const abort = new AbortController(); controller.current = abort;
      const timer = setTimeout(() => abort.abort(), 20000);
      try {
        const response = await fetch('/api/suggestions', { method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'same-origin', body: JSON.stringify({ ...data, type: kind, _fr_guard: String(fields.get('_fr_guard') || '') }), signal: abort.signal });
        if (!response.ok) {
          let details: unknown; try { details = await response.json(); } catch { details = null; }
          const failure = suggestionResponseError(response.status, details, isEn);
          setError(failure.message);
          if (failure.field) {
            setInvalidField(failure.field);
            requestAnimationFrame(() => (form.elements.namedItem(failure.field!) as HTMLElement | null)?.focus());
          }
          return;
        }
        const result = await response.json();
        if (result.ok !== true || typeof result.id !== 'string' || !/^FR-[a-f0-9-]{36}$/.test(result.id)) throw Error('Invalid acknowledgement');
        setSaved(result.id);
      } catch {
        if (controller.current === abort) setError(text('Нет подтверждения сохранения. Поля сохранены в открытой форме. Сервер проверяет повторные заявки.', 'Saving could not be confirmed. Entries remain in this open form. The server checks for duplicate suggestions.'));
      } finally { clearTimeout(timer); pending.current = false; setBusy(false); }
    }}>
      <div className="flex justify-between items-start gap-3"><div><p className="text-xs text-[var(--primary)] mb-2">{text('В общий каталог · после проверки', 'Public catalogue · reviewed first')}</p><h2 id="suggestion-title" className="text-xl font-bold">{kind === 'station' ? text('Предложить радиостанцию', 'Suggest a radio station') : text('Предложить жанр', 'Suggest a genre')}</h2></div><button type="button" disabled={busy} onClick={onClose} aria-label={text('Закрыть', 'Close')} className="px-2 disabled:opacity-40">×</button></div>
      {saved ? <div role="status" className="py-5 space-y-4"><h3 className="text-lg font-bold">{text('Спасибо! Заявка принята на проверку', 'Thank you! Your suggestion is awaiting review')}</h3><p className="text-sm text-[var(--dim)]">{text('Сведения сохранены. Перед добавлением в каталог владелец проверит запись и доступность потока.', 'The details have been saved. The catalogue owner will review the entry and stream availability before adding it.')}</p><p className="text-xs break-all">{saved}</p><button type="button" className="rounded-xl px-4 py-2 bg-[var(--primary)] text-[var(--primary-ink)] font-bold" onClick={onClose}>{text('Вернуться к поиску', 'Back to search')}</button></div> : <>
        <p className="text-sm text-[var(--dim)]">{text('Достаточно названия и ссылки на сайт или страницу станции. Адрес потока знать необязательно. Регистрация и email не нужны.', 'A name and website or station-page link are enough. You do not need to know the stream URL. No account or email is required.')}</p>
        <fieldset disabled={busy} className="flex flex-col gap-3 disabled:opacity-60">
          <label>{text('Название *', 'Name *')}<input name="name" aria-invalid={invalidField === 'name'} aria-describedby={invalidField === 'name' ? 'suggestion-error' : undefined} required minLength={2} maxLength={200} defaultValue={initialName} className="w-full rounded-lg p-2 bg-[var(--surface2)]" /></label>
          <label>{kind === 'station' ? text('Официальный сайт или страница станции *', 'Official website or station page *') : text('Ссылка на описание жанра · необязательно', 'Genre reference link · optional')}<input name="website" aria-invalid={invalidField === 'website'} aria-describedby={invalidField === 'website' ? 'suggestion-error' : undefined} type="text" inputMode="url" autoCapitalize="none" spellCheck={false} required={kind === 'station'} maxLength={1000} placeholder="www.example.com" className="w-full rounded-lg p-2 bg-[var(--surface2)]" /></label>
          <p className="text-xs text-[var(--dim)] -mt-1">{text('Можно без http:// и https:// — добавим https:// автоматически.', 'You can omit http:// or https:// — we will add https:// automatically.')}</p>
          {kind === 'station' && <><div className="grid sm:grid-cols-2 gap-3"><label>{text('Страна · необязательно', 'Country · optional')}<input name="country" aria-invalid={invalidField === 'country'} aria-describedby={invalidField === 'country' ? 'suggestion-error' : undefined} maxLength={100} className="w-full rounded-lg p-2 bg-[var(--surface2)]" /></label><label>{text('Жанр · необязательно', 'Genre · optional')}<input name="genre" aria-invalid={invalidField === 'genre'} aria-describedby={invalidField === 'genre' ? 'suggestion-error' : undefined} maxLength={100} className="w-full rounded-lg p-2 bg-[var(--surface2)]" /></label></div><label>{text('Прямой HTTPS-поток · если знаете', 'Direct HTTPS stream · if known')}<input name="stream" aria-invalid={invalidField === 'stream'} aria-describedby={invalidField === 'stream' ? 'suggestion-error' : undefined} type="url" pattern="https://.*" maxLength={1000} placeholder="https://…/stream" className="w-full rounded-lg p-2 bg-[var(--surface2)]" /></label></>}
          <label>{text('Комментарий · необязательно', 'Comment · optional')}<textarea name="comment" aria-invalid={invalidField === 'comment'} aria-describedby={invalidField === 'comment' ? 'suggestion-error' : undefined} maxLength={1000} rows={3} className="w-full rounded-lg p-2 bg-[var(--surface2)]" /></label>
          <div hidden aria-hidden="true"><label>Leave this field empty<input name="_fr_guard" tabIndex={-1} autoComplete="off" data-1p-ignore="true" data-lpignore="true" data-form-type="other" /></label></div>
        </fieldset>
        <p className="text-xs text-[var(--dim)]">{text('Заявку увидит только владелец каталога. Не указывайте личные или конфиденциальные сведения. Добавление — после проверки.', 'Only the catalogue owner can view the suggestion. Do not include personal or confidential information. Entries are added only after review.')} <a className="underline" href={isEn ? '/en/privacy/' : '/privacy/'} target="_blank" rel="noopener noreferrer">{text('Приватность', 'Privacy')}</a></p>
        {error && <p id="suggestion-error" role="alert" className="text-sm rounded-lg border border-amber-400/40 p-3">{error}</p>}
        <button disabled={busy} type="submit" className="rounded-xl px-4 py-3 bg-[var(--primary)] text-[var(--primary-ink)] font-bold disabled:opacity-50">{busy ? text('Сохраняем…', 'Saving…') : text('Отправить на проверку', 'Submit for review')}</button>
      </>}
    </form>
  </dialog>;
}
