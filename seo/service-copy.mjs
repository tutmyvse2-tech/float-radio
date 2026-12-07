// FIX56: reviewed descriptions of existing functionality. No runtime/player changes.
// Local browser lists and authenticated cloud likes are different features.
export const SERVICE_COPY = {
  ru: {
    ads: 'Float Radio не добавляет рекламу в поток. В эфире самой станции реклама может присутствовать.',
    account: 'Слушать радио, сохранять избранное, историю и M3U-плейлисты в этом браузере можно без регистрации. Для лайков станций и треков нужен вход в аккаунт. Автоматическая синхронизация локальных списков между устройствами не предусмотрена.',
    playback: 'Нажмите «Слушать», чтобы открыть станцию в плеере. Если эфир не начался автоматически, нажмите Play. Запуск зависит от доступности потока, подключения и поддержки формата браузером.',
    pip: 'В поддерживаемых браузерах плеер можно открыть в отдельном окне Picture-in-Picture поверх других приложений. Если этот режим недоступен, используется обычное отдельное окно или пузырь внутри страницы; они не гарантируют отображение поверх других приложений.',
    source: 'Float Radio открывает прямые ссылки на публичные потоки радиостанций и не хранит аудиозаписи эфира. Права на содержание принадлежат соответствующим правообладателям. Наличие публичной ссылки не означает отсутствия ограничений на использование.',
    unavailable: 'Поток может быть временно недоступен, ограничен по региону или не поддерживаться браузером. На запуск также влияют подключение и правила автоматического воспроизведения. Попробуйте нажать Play или выбрать другую станцию.',
  },
  en: {
    ads: 'Float Radio does not insert ads into the stream. The station’s own broadcast may contain advertising.',
    account: 'You can listen and save favourites, history and M3U playlists in this browser without an account. Signing in is required for station and track likes. Local lists do not automatically sync between devices.',
    playback: 'Select “Listen” to open the station in the player. If playback does not begin automatically, press Play. Starting a stream depends on its availability, your connection and browser support for its format.',
    pip: 'In supported browsers, you can open the player in a separate Picture-in-Picture window above other apps. Otherwise, the fallback is a regular separate window or an in-page bubble; neither is guaranteed to stay above other apps.',
    source: 'Float Radio opens direct links to public station streams and does not store recordings of broadcasts. The respective rights holders retain rights to the content. A public URL does not mean that use is unrestricted.',
    unavailable: 'The stream may be temporarily offline, restricted by region or unsupported by your browser. Your connection and autoplay rules can also affect startup. Try pressing Play or choosing another station.',
  },
};
export function aboutFaq(lang) {
  const c = SERVICE_COPY[lang];
  const questions = lang === 'ru'
    ? ['Откуда берётся эфир?', 'Нужна ли регистрация?', 'Почему станция не играет?', 'Как добавить свою радиостанцию?']
    : ['Where does the broadcast come from?', 'Do I need an account?', 'Why does a station not play?', 'How do I add my own station?'];
  const add = lang === 'ru'
    ? 'В разделе «Свои» добавьте прямой HTTPS-адрес потока поддерживаемого формата или загрузите M3U-плейлист. Список сохраняется в этом браузере.'
    : 'In “Custom”, add a direct HTTPS stream URL in a supported format or upload an M3U playlist. The list is saved in this browser.';
  return questions.map((q, i) => ({ q, a: [c.source, c.account, c.unavailable, add][i] }));
}
export const faqSchema = entries => ({
  '@context': 'https://schema.org', '@type': 'FAQPage',
  mainEntity: entries.map(({ q, a }) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })),
});
