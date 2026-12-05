import type { SuggestionField } from './suggestionValidation';

export function suggestionResponseError(status: number, body: unknown, isEn: boolean): { message: string; field?: SuggestionField } {
  const text = (ru: string, en: string) => isEn ? en : ru;
  const details = body && typeof body === 'object' ? body as Record<string, unknown> : {};
  const known = ['invalid_fields', 'form_rejected', 'invalid_json', 'invalid_request', 'request_too_large', 'invalid', 'not_configured', 'storage_unavailable', 'unavailable', 'origin_or_type', 'rate_limited'];
  const code = typeof details.error === 'string' && known.includes(details.error) ? details.error : `http_${status}`;
  const suffix = text(' Код: ', ' Code: ') + code;
  if (status === 400 && code === 'invalid_fields') {
    const messages: Record<SuggestionField, string> = {
      name: text('Проверьте название: от 2 до 200 символов.', 'Check the name: use 2 to 200 characters.'),
      website: text('Проверьте адрес сайта, например www.example.com, без пробелов, логина и пароля.', 'Check the website address, for example www.example.com, without spaces, a username or a password.'),
      stream: text('Проверьте адрес потока: нужен полный HTTPS-адрес. Если поток неизвестен, оставьте поле пустым.', 'Check the stream URL: use a full HTTPS URL. If you do not know the stream, leave this field empty.'),
      country: text('Проверьте поле страны: не более 100 символов, без управляющих символов.', 'Check the country field: no more than 100 characters and no control characters.'),
      genre: text('Проверьте поле жанра: не более 100 символов, без управляющих символов.', 'Check the genre field: no more than 100 characters and no control characters.'),
      comment: text('Проверьте комментарий: не более 1000 символов, без недопустимых управляющих символов.', 'Check the comment: no more than 1000 characters and no invalid control characters.'),
    };
    if (typeof details.field === 'string' && Object.hasOwn(messages, details.field)) {
      const field = details.field as SuggestionField;
      return { field, message: messages[field] + suffix };
    }
  }
  if (status === 429) return { message: text('Слишком много заявок. Попробуйте через час.', 'Too many suggestions. Please try again in an hour.') + suffix };
  if (status === 400 && code === 'form_rejected') return { message: text('Не удалось проверить форму. Поля остались на месте. Обновите страницу и повторите отправку, предварительно скопировав введённый текст.', 'The form could not be verified. Your entries remain in place. Copy your text before refreshing the page and trying again.') + suffix };
  if (status === 400 && code === 'request_too_large') return { message: text('Объём заявки слишком большой. Сократите введённый текст и попробуйте снова.', 'The suggestion is too large. Shorten the text and try again.') + suffix };
  if (status === 400) return { message: text('Сервер отклонил данные формы. Поля остались на месте. Скопируйте текст, обновите страницу и попробуйте снова.', 'The server rejected the form data. Your entries remain in place. Copy your text, refresh the page and try again.') + suffix };
  if (status === 403) return { message: text('Сервер не разрешил отправку. Поля остались на месте. Попробуйте открыть форму заново на float-radio.com.', 'The server did not allow this submission. Your entries remain in place. Try reopening the form on float-radio.com.') + suffix };
  if (status === 503 && code === 'not_configured') return { message: text('Приём заявок пока не настроен на сервере. Данные остались в форме; сообщите владельцу код ошибки.', 'Suggestions are not configured on the server yet. Your entries remain in the form; report the error code to the owner.') + suffix };
  return { message: text('Приём заявок временно недоступен. Данные остались в форме — попробуйте позже.', 'Suggestions are temporarily unavailable. Your entries remain in the form; please retry later.') + suffix };
}
