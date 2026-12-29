/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * i18n Float Radio — ядро.
 *
 * Как работает: интерфейс написан по-русски, русские строки остаются в JSX.
 * Английский включается параметром в адресе — ?lang=en — и подменяется
 * на лету через словарь RU → EN. Русская версия не меняется ни на пиксель.
 *
 * Перевод устойчив к шаблонным строкам: шаблон ищется по маске с {0}, {1}…
 * Поэтому `Слушать ${st.name}` переводится как `Listen to {0}` без правки кода.
 */

export type Lang = 'ru' | 'en';

/* ─────────────────────────── словарь RU → EN ─────────────────────────── */

const EN: Record<string, string> = {
  '{0} стилей': '{0} styles',
  "Бесплатное интернет-радио с плавающим окном поверх других программ. Тысячи станций мира, без регистрации и рекламы в эфире.": "Free internet radio in a floating player above other apps. Thousands of stations worldwide, with no sign-up or ads added by Float Radio.",
  "Каталог станций — открытые данные": "Station catalogue — open data from",
  "Сайт не хранит и не транслирует аудио: права принадлежат радиостанциям.": "This site does not store or retransmit audio; rights belong to the radio stations.",
  "Избранный жанр (фильтр выключен): {0}": "Favourite genre (filter off): {0}",
  "Избранные жанры": "Favourite genres",

  /* ── App / заголовки разделов ── */
  'Избранное': 'Favourites',
  'Избранные радиостанции': 'Favourite stations',
  'История': 'History',
  'Недавно прослушанные': 'Recently played',
  'Пользовательские потоки': 'Custom streams',
  'Популярный мировой эфир': 'Popular worldwide',
  'Список M3U': 'M3U list',
  'Жанр: {0}': 'Genre: {0}',
  'Станции: {0}': 'Stations: {0}',
  'Результаты поиска "{0}"': 'Results for "{0}"',

  /* ── эквалайзер ── */
  'LED-спектр с пиками': 'LED spectrum with peaks',
  'Аврора': 'Aurora',
  'Волны': 'Waves',
  'Матрица': 'Matrix',
  'Океанические волны': 'Ocean waves',
  'Переливающиеся полярные лучи и завесы': 'Shimmering polar rays and curtains',
  'Плавные многослойные неоновые ленты': 'Smooth layered neon ribbons',
  'Северная Аврора': 'Northern Aurora',
  'Сегментные полосы с пиковыми метками': 'Segment bars with peak markers',
  'Сетка светящихся микроиндикаторов': 'Grid of glowing micro-indicators',
  'Симметричные левый и правый каналы': 'Symmetrical left and right channels',
  'Стерео VU-шкалы': 'Stereo VU meters',
  'Точечная матрица': 'Dot matrix',
  'Осциллограф': 'Oscilloscope',
  'Светящаяся осциллограмма на сетке прибора': 'Glowing waveform trace over an instrument grid',
  'Аналог': 'Analogue',
  'Две стрелочные аналоговые шкалы VU': 'Dual needle analogue VU meters',
  'Созвездие': 'Constellation',
  'Подвижная сеть светящихся точек и связей': 'Drifting network of luminous nodes and edges',

  /* ── плеер ── */
  'В избранное': 'Add to favourites',
  'Вид эквалайзера': 'Equalizer style',
  'Включить звук (M)': 'Unmute (M)',
  'Выключить звук (M)': 'Mute (M)',
  'Громкость': 'Volume',
  'Добавить в избранное': 'Add to favourites',
  'Звук': 'Sound',
  'Играть': 'Play',
  'Играть (Пробел)': 'Play (Space)',
  'Пауза': 'Pause',
  'Пауза (Пробел)': 'Pause (Space)',
  'Повторить подключение': 'Reconnect',
  'Повторить попытку подключения': 'Try reconnecting again',
  'Подключение к потоку...': 'Connecting to stream...',
  'Прямой эфир': 'Live',
  'Предыдущая станция': 'Previous station',
  'Предыдущая станция (←)': 'Previous station (←)',
  'Предыдущая станция (⏮)': 'Previous station (⏮)',
  'Предыдущая станция: {0}': 'Previous station: {0}',
  'Предыдущая: {0}': 'Previous: {0}',
  'Следующая станция': 'Next station',
  'Следующая станция (→)': 'Next station (→)',
  'Следующая станция (⏮)': 'Next station (⏮)',
  'Следующая станция: {0}': 'Next station: {0}',
  'Следующая: {0}': 'Next: {0}',
  'Развернуть панель плеера': 'Expand the player panel',
  'Свернуть панель плеера': 'Collapse the player panel',
  'Развернуть полный плеер': 'Expand the full player',
  'Развернуть полный плеер (ПКМ по пузырю)': 'Expand the full player (right-click the bubble)',
  'Скрыть панель': 'Hide panel',
  'Нажмите, чтобы развернуть плеер': 'Click to expand the player',
  'Вернуть плеер обратно в основное окно': 'Return the player to the main window',
  'В окно': 'Pop out',
  'В окно PiP': 'Picture-in-Picture',
  'В окно браузера': 'Pop out into a browser window',
  'Обратно в окно': 'Back into the window',
  'Вынести плеер в системное плавающее окно (Document PiP)': 'Detach the player into a floating system window (Document PiP)',
  'Вынести плеер в системное окно поверх других приложений': 'Detach the player into a window above other apps',
  'Плеер свёрнут в плавающий пузырь (ПКМ по пузырю разворачивает)': 'Player minimised to a floating bubble (right-click the bubble to expand)',
  'Свернуть плеер в плавающий пузырь на странице (ПКМ по пузырю разворачивает)': 'Minimise the player into a floating bubble (right-click the bubble to expand)',
  'Плеер свёрнут в плавающий пузырь': 'Player minimised to a floating bubble',
  'Пузырь живёт на странице. Чтобы он висел поверх других окон — ПКМ по пузырю → «В окно»':
    'The bubble lives on the page. To keep it on top of other windows — right-click the bubble → “Pop out”.',
  'Вынести пузырь в отдельное окно поверх других приложений':
    'Pop the bubble out into a window that stays on top of other apps',
  'Ошибка потока — нажмите повтор': 'Stream error — click to retry',
  'Лайк': 'Like',
  'Нравится': 'Liked',
  'Лайк песне': 'Like this track',
  'Лайк радиостанции': 'Like this station',
  'Поставить лайк радиостанции': 'Like this station',
  'Убрать лайк радиостанции': 'Remove the station like',
  'Поставить лайк и сохранить в базу данных': 'Like and save to the database',
  'Убрать лайк из базы данных': 'Remove the like from the database',
  'Поставить лайк радиостанции (учитывается отдельно от песен)': 'Like this station (counted separately from tracks)',
  'Лайк станции «{0}» сохранён в базу': 'Station «{0}» liked',
  'Лайк станции «{0}» убран': 'Station «{0}» unliked',
  'Лайк треку «{0}» сохранён в базу': 'Track «{0}» liked',
  'Лайк треку «{0}» убран': 'Track «{0}» unliked',
  'Поставить лайк песне «{0}»': 'Like the track «{0}»',
  'Убрать лайк песне «{0}»': 'Remove the like from «{0}»',
  'Войти через Google и поставить лайк радиостанции': 'Sign in with Google and like this station',
  'Войти через Google и поставить лайк треку': 'Sign in with Google and like this track',
  'Войти через Google и поставить лайк песне «{0}»': 'Sign in with Google and like «{0}»',
  'Не удалось сохранить лайк станции в базу данных': 'Could not save the station like',
  'Не удалось сохранить лайк трека в базу данных': 'Could not save the track like',
  'Превышен суточный лимит базы данных (сбросится завтра)': 'Daily database limit reached (resets tomorrow)',
  'Выберите радиостанцию': 'Choose a radio station',
  'Нажмите воспроизведение, чтобы услышать прямой эфир': 'Press play to hear the live stream',
  'Ожидание названия трека из потока...': 'Waiting for the track title...',
  'Подбор похожих живых потоков...': 'Finding similar live streams...',
  'Обновить список очереди': 'Refresh the queue',
  'Обновить список похожих': 'Refresh similar stations',
  'Обновить список похожих станций': 'Refresh similar stations',
  'Список станций пуст': 'The station list is empty',
  'Список «Очередь» обновлён ({0})': 'Queue refreshed ({0})',
  'Список «Похожие» обновлён ({0})': 'Similar stations refreshed ({0})',
  'Скопировать URL потока': 'Copy the stream URL',
  'Скопировать название трека': 'Copy the track title',
  'Ссылка на поток скопирована': 'Stream link copied',
  'Скопировано': 'Copied',
  'Скопировано: {0}': 'Copied: {0}',
  'Аккаунт': 'Account',
  'Выйти ({0})': 'Sign out ({0})',
  'Таймер': 'Timer',
  'Таймер сна': 'Sleep timer',
  '{0} мин': '{0} min',
  'Выкл': 'Off',
  'Поток': 'Stream',
  'К каталогу станций': 'Back to the station catalogue',
  'Выбор вида эквалайзера': 'Choose an equalizer style',
  'Предыдущие стили эквалайзера': 'Previous equalizer styles',
  'Следующие стили эквалайзера': 'Next equalizer styles',
  'Прокрутить стили эквалайзера влево': 'Scroll equalizer styles left',
  'Прокрутить стили эквалайзера вправо': 'Scroll equalizer styles right',
  'Выбор фоновой картинки по настроению': 'Pick a background by mood',
  'Предыдущие фоны': 'Previous backgrounds',
  'Следующие фоны': 'Next backgrounds',
  'Прокрутить фоны влево': 'Scroll backgrounds left',
  'Прокрутить фоны вправо': 'Scroll backgrounds right',
  'Фон плеера: {0} — {1}': 'Player background: {0} — {1}',
  'Эквалайзер: {0} (нажмите для выбора вида)': 'Equalizer: {0} (click to change)',

  /* ── шапка ── */
  'Float Radio — На главную': 'Float Radio — back to home',
  'Главная страница и каталог станций': 'Home page and station catalogue',
  'Адрес сайта скопирован для закладки': 'Site address copied for bookmarking',
  'Адрес скопирован': 'Address copied',
  'В избранном пока нет станций для экспорта': 'No favourite stations to export yet',
  'Добавить в закладки': 'Add to bookmarks',
  'Добавить сайт в закладки ({0})': 'Bookmark this site ({0})',
  'Добавлено в закладки': 'Bookmarked',
  'Каталог и боковая панель плеера вместе': 'Catalogue and player sidebar together',
  'Меню M3U (очистить, экспорт)': 'M3U menu (clear, export)',
  'Нажмите {0}, чтобы добавить сайт в закладки браузера': 'Press {0} to bookmark this site',
  'Основные разделы': 'Main sections',
  'Отметить как добавленное': 'Mark as bookmarked',
  'Отметка закладки снята': 'Bookmark removed',
  'Отмечено! Используйте {0} или ★ в адресной строке браузера': 'Done! Use {0} or ★ in the address bar',
  'Плейлист скачан': 'Playlist downloaded',
  'Поделиться сайтом': 'Share this site',
  'Поделиться сайтом Float Radio': 'Share Float Radio',
  'Полноэкранный плеер': 'Fullscreen player',
  'Прямая ссылка на сайт': 'Direct link to the site',
  'Прямая ссылка на сайт скопирована': 'Direct link copied',
  'Пузырь': 'Bubble',
  'Развернуть': 'Expand',
  'Развернуть плеер из пузыря': 'Expand the player from the bubble',
  'Светлая тема': 'Light theme',
  'Тёмная тема': 'Dark theme',
  'Свой список M3U': 'Your M3U list',
  'Свой список M3U: нажать для выбора файла .m3u / .m3u8 (ПКМ: меню)': 'Your M3U list: click to pick a .m3u / .m3u8 file (right-click: menu)',
  'Скопировать адрес сайта': 'Copy the site address',
  'Скопировать прямую ссылку': 'Copy the direct link',

  /* ── свой поток ── */
  'Мой поток': 'My stream',
  'Свой поток': 'Custom stream',
  'Например: Моё любимое радио': 'For example: My favourite radio',
  'Рок, Джаз...': 'Rock, Jazz...',
  'Ссылка должна начинаться с https://': 'The link must start with https://',
  'Укажите ссылку на аудиопоток': 'Enter an audio stream URL',

  /* ── рекомендуемые станции ── */
  '{0} станций': '{0} stations',
  'Рекомендуемые станции': 'Recommended stations',
  'Показать проверенный список станций ({0})': 'Show the verified station list ({0})',
  'Скрыть список стиля': 'Hide this style',
  'Обновить станции стиля {0}': 'Refresh {0} stations',
  'Загрузить очередные 10 станций этого стиля': 'Load the next 10 stations of this style',
  'Обновить список из подгруженных станций на очередные 10': 'Cycle through another 10 loaded stations',
  'Список «{0}» обновлён ({1} станций)': '«{0}» refreshed ({1} stations)',
  'Переместить стиль {0} в конец списка': 'Move {0} to the end of the list',
  'Переместить данный стиль музыки в конец пула из 18 жанров': 'Move this music style to the end of the 18-genre pool',
  'Стиль «{0}» перемещён в конец списка': '«{0}» moved to the end of the list',
  'Включить стиль «{0}» (перетаскивайте ленту мышкой)': 'Play «{0}» (drag the ribbon with your mouse)',
  'Нажмите, чтобы поставить на паузу: {0}': 'Click to pause: {0}',
  'Официальный сайт станции': 'Official station website',
  'Официальный сайт {0}': 'Official website of {0}',
  'Слушать {0}': 'Listen to {0}',
  'Поток OK': 'Stream OK',
  'Поток подтверждён': 'Stream verified',
  'проверка {0}/{1}': 'checking {0}/{1}',
  '{0} — страница станции': '{0} — station page',
  'Удалить из избранного': 'Remove from favourites',

  /* ── жанры (подписи) ── */
  'Блюз': 'Blues', 'Джаз': 'Jazz', 'Инди': 'Indie', 'Классика': 'Classical',
  'Метал': 'Metal', 'Поп-хиты': 'Pop hits', 'Регги': 'Reggae', 'Ретро': 'Oldies',
  'Рок': 'Rock', 'Синтвейв': 'Synthwave', 'Техно': 'Techno', 'Фанк': 'Funk',
  'Хаус': 'House', 'Хип-хоп': 'Hip-hop', 'Чиллаут': 'Chillout',
  'Электроника': 'Electronic', 'Эмбиент': 'Ambient', 'Поп': 'Pop',
  'Кантри': 'Country', 'Латина': 'Latin', 'Соул': 'Soul',
  'Танцевальная': 'Dance', 'Транс': 'Trance',

  /* ── страны (подвал) ── */
  'Австралия': 'Australia', 'Австрия': 'Austria', 'Аргентина': 'Argentina',
  'Беларусь': 'Belarus', 'Бельгия': 'Belgium', 'Бразилия': 'Brazil',
  'Великобритания': 'United Kingdom', 'Германия': 'Germany', 'Греция': 'Greece',
  'Дания': 'Denmark', 'Индия': 'India', 'Испания': 'Spain', 'Италия': 'Italy',
  'Канада': 'Canada', 'Китай': 'China', 'Мексика': 'Mexico',
  'Нидерланды': 'Netherlands', 'Норвегия': 'Norway', 'Польша': 'Poland',
  'Португалия': 'Portugal', 'Россия': 'Russia', 'США': 'United States',
  'Турция': 'Türkiye', 'Украина': 'Ukraine', 'Франция': 'France',
  'Чехия': 'Czechia', 'Швейцария': 'Switzerland', 'Швеция': 'Sweden',

  /* ── пузырь ── */
  '{0} (Клик: пауза/старт, ПКМ: развернуть плеер)': '{0} (click: play/pause, right-click: expand)',
  '{0} (Клик: развернуть плеер)': '{0} (click: expand the player)',
  '{0} (Клик или ПКМ: развернуть)': '{0} (click or right-click: expand)',
  '{0} (Клик: {1}, ПКМ: развернуть)': '{0} (click: {1}, right-click: expand)',
  'пауза': 'pause',
  'старт': 'play',

  /* ── поиск и фильтры ── */
  'Все жанры': 'All genres',
  'Добавить в избранные жанры': 'Add to favourite genres',
  'Жанры каталога': 'Catalogue genres',
  'История (Длительное нажатие: очистить за день, неделю, месяц)': 'History (long press: clear day, week, month)',
  'Остальные жанры': 'More genres',
  'Очистить поиск': 'Clear the search',
  'Поиск жанра...': 'Search genres...',
  'Поиск станций, жанров или треков...': 'Search stations, genres or tracks...',
  'Поиск страны...': 'Search countries...',
  'Сбросить жанр': 'Reset genre',
  'Сбросить страну': 'Reset country',
  'Удалить из избранных жанров': 'Remove from favourite genres',
  'Фильтр по жанру: {0}': 'Genre filter: {0}',

  /* ── список станций ── */
  '{0} — проверка не подтвердила доступность потока': '{0} — the stream check could not confirm availability',
  'Воспроизвести: {0}': 'Play: {0}',
  'Нажмите, чтобы возобновить: {0}': 'Click to resume: {0}',
  'Нажмите, чтобы остановить: {0}': 'Click to stop: {0}',
  'Обновить список станций': 'Refresh the station list',
  'Пауза {0}': 'Pause {0}',
  'Пауза: {0}': 'Pause: {0}',
  'Проверка не подтвердила доступность потока': 'The stream check could not confirm availability',
  'Проверка потока вещания...': 'Checking the stream...',
  'Проверка потоков': 'Checking streams',
  'Слушать: {0}': 'Listen: {0}',
  'станции': 'stations', 'станций': 'stations', 'станция': 'station',

  /* ── уведомления (RadioContext) ── */
  'В файле не найдено HTTPS-станций': 'No HTTPS stations found in the file',
  'Вся история очищена': 'The whole history was cleared',
  'Вход выполнен: {0}': 'Signed in: {0}',
  'Аккаунт Google': 'Google account',
  'Вход отменён': 'Sign-in cancelled',
  'Вы вышли из аккаунта': 'Signed out',
  'Добавлено в избранное': 'Added to favourites',
  'Удалено из избранного': 'Removed from favourites',
  'Импортировано станций: {0} ({1})': 'Stations imported: {0} ({1})',
  // отдаём готовую английскую форму: иначе внутренний вызов pluralStations
  // подставит русское «станций» внутрь английской фразы
  'Импортировано станций: {0}': 'Stations imported: {0}',
  'История за день очищена': 'Today\'s history cleared',
  'История за неделю очищена': 'This week\'s history cleared',
  'История за месяц очищена': 'This month\'s history cleared',
  'Не удалось возобновить {0}': 'Could not resume {0}',
  'Не удалось возобновить поток': 'Could not resume the stream',
  'Не удалось войти через Google': 'Google sign-in failed',
  'Не удалось подключиться к {0}': 'Could not connect to {0}',
  'Ошибка при выходе из аккаунта': 'Sign-out failed',
  'Плеер выключится через {0} мин': 'The player will stop in {0} min',
  'Поток недоступен: {0}': 'Stream unavailable: {0}',
  'Станция': 'Station',
  'Список M3U очищен': 'M3U list cleared',
  'Станция "{0}" добавлена': 'Station "{0}" added',
  'Станция удалена': 'Station removed',
  'Таймер сна выключен': 'Sleep timer off',
  'Таймер сна: воспроизведение остановлено': 'Sleep timer: playback stopped',

  /* ── фоны плеера ── */
  'Фон плеера': 'Player background',
  'Бирюзовый свет и глубина': 'Turquoise light and depth',
  'Глубокий океан': 'Deep ocean',
  'Закатный бриз': 'Sunset breeze',
  'Ночной чилл': 'Night chill',
  'Обложка станции': 'Station cover',
  'Огни гавани и дождь': 'Harbour lights and rain',
  'Под цвет логотипа': 'Match the logo',
  'Световые волны студии': 'Studio light waves',
  'Северное сияние и фьорд': 'Northern lights and fjord',
  'Сияние': 'Glow',
  'Тёплый закат у океана': 'Warm sunset over the ocean',
  'Энергия волны': 'Wave energy',


  'Выбрать вид эквалайзера': 'Choose an equalizer style',
  'В избранном': 'In favourites',
  'Следующая станция (⏭)': 'Next station (⏭)',
  'Свернуть плеер в плавающий пузырь на странице': 'Minimise the player into a floating bubble',
  'Расширение для браузера': 'Browser extension',
  'Скачать расширение Chrome / Edge (пузырь поверх всех сайтов)': 'Download the Chrome / Edge extension (bubble on any site)',


  /* ── вкладки и навигация шапки ── */
  'Главная': 'Home',
  'Плеер': 'Player',
  'Вместе': 'Together',
  'Каталог': 'Catalogue',
  'Станции': 'Stations',
  'Загрузить .m3u / .m3u8...': 'Load .m3u / .m3u8...',
  'Добавить свою станцию...': 'Add your own station...',
  'Очистить': 'Clear',
  'Экспорт': 'Export',
  'Поделиться': 'Share',
  'В закладки': 'Bookmark',


  /* ── остальной интерфейс ── */
  'Все': 'All',
  'Все страны': 'All countries',
  'Остальные страны': 'More countries',
  'Ещё': 'More',
  'Жанр': 'Genre',
  'Жанры': 'Genres',
  'Страны': 'Countries',
  'Поиск': 'Search',
  'Похожие': 'Similar',
  'Очередь': 'Queue',
  'Свои': 'Mine',
  'Свои M3U-плейлисты': 'Your M3U playlists',
  'Плейлисты и потоки': 'Playlists and streams',
  'Обновить': 'Refresh',
  'Обновить список': 'Refresh the list',
  'Отмена': 'Cancel',
  'Копировать': 'Copy',
  'Скопировать ссылку': 'Copy the link',
  'Смотреть все': 'See all',
  'Загрузить ещё станции': 'Load more stations',
  'Станции не найдены': 'No stations found',
  'Сейчас в эфире': 'Now playing',
  'Свернуть в пузырь': 'Minimise to bubble',
  'Вернуть плеер сюда': 'Bring the player back here',
  'Плеер в отдельном окне': 'Player in a separate window',
  'Плавающее окно поверх всех приложений и вкладок браузера. Вы можете закрыть его или вернуть плеер на страницу.': 'A floating window above all apps and browser tabs. You can close it or bring the player back to the page.',
  'Системное меню…': 'System menu…',
  'Студия эфира': 'On-air studio',
  'Твоя музыка. Всегда с тобой.': 'Your music. Always with you.',
  'Слушай радио фоном во время работы или учёбы — плавающий плеер под рукой.': 'Listen to radio in the background while you work or study, with a floating player close at hand.',
  'Фон': 'Background',
  'Карта сайта': 'Sitemap',
  'Контакты': 'Contacts',
  'О проекте': 'About',
  'Расширение': 'Extension',
  'Экспорт избранного (.m3u8)': 'Export favourites (.m3u8)',
  'Очистить всю историю': 'Clear the whole history',
  'Очистка истории': 'Clear history',
  'Выберите период для удаления': 'Choose the period to delete',
  'За день (последние 24 часа)': 'Last day (24 hours)',
  'За неделю (последние 7 дней)': 'Last week (7 days)',
  'За месяц (последние 30 дней)': 'Last month (30 days)',
  '24 ч': '24 h',
  '7 дн': '7 d',
  '30 дн': '30 d',
  'Добавить и включить': 'Add and play',
  'Добавить свою радиостанцию': 'Add your own station',
  'Название радиостанции *': 'Station name *',
  'Ссылка на поток (URL) *': 'Stream URL *',
  'Ссылка на логотип (необязательно)': 'Logo URL (optional)',
  'Код страны (ISO)': 'Country code (ISO)',
  'Проверка потоков и загрузка станций...': 'Checking streams and loading stations...',
  'проверка потока...': 'checking the stream...',
  'Плейлист автоматически распарсится и добавится в ваш список радиостанций': 'The playlist is parsed automatically and added to your station list',
  'Отпустите .m3u / .m3u8 файл': 'Drop the .m3u / .m3u8 file',
  'Попробуйте изменить запрос, выбрать другой жанр или страну, либо переключите вкладку источника.': 'Try a different query, genre or country, or switch the source tab.',
  '★ Избранные жанры': '★ Favourite genres',
  '★ Избранные страны': '★ Favourite countries',
  'в адресной строке браузера, чтобы сохранить Float Radio в закладки.': 'in your browser address bar to bookmark Float Radio.',
  'БУФЕРИЗАЦИЯ': 'BUFFERING',
  'ПАУЗА': 'PAUSED',
  'ОШИБКА ПОТОКА': 'STREAM ERROR',
  'Вся': 'Whole',
  ', а не': ', not',
  'Нажмите': 'Press',
  'ВКонтакте': 'VK',
  'Яндекс': 'Yandex',

  /* ── прочее ── */
  'Произошла непредвиденная ошибка': 'Something went wrong',
  'Закрыть': 'Close',
  'Радиоэфир': 'On air',
  'M3U Плейлист': 'M3U playlist',
  'Каталог радиостанций временно недоступен': 'The station catalogue is temporarily unavailable',
  'Радиостанция': 'Radio station',
  'кбит/с': 'kbps',

  /* ── подписи жанров станций (builtinStations + теги каталога) ── */
  'Мировая': 'World', 'Спейс-музыка': 'Space music', 'Шпионский джаз': 'Spy jazz',
  'Хакер': 'Hacker', 'Мелодик': 'Melodic', 'Фьюжн': 'Fusion', 'Боп': 'Bop',
  'Свинг': 'Swing', 'Гараж': 'Garage', 'Пост-панк': 'Post-punk', 'Грув': 'Groove',
  'Даб': 'Dub', 'Ретровейв': 'Retrowave', 'Симфоническая': 'Symphonic',
  'Классический рок': 'Classic rock', 'Инди-рок': 'Indie rock', 'Чилл-хоп': 'Chillhop',
  'Битс': 'Beats', 'Дрон': 'Drone', 'Спейс': 'Space', 'Пост-рок': 'Post-rock',
};

/**
 * Тот же словарь для тех, кому нужен прямой доступ:
 * src/utils/localize.ts переводит через него подписи жанров станций
 * (Мировая → World, Фьюжн → Fusion …), которых нет в TAG_RU.
 */
export const TRANSLATIONS: Record<string, string> = EN;

/* ───────────────────────── ядро ───────────────────────── */

const PATTERNS: { re: RegExp; out: string }[] = Object.entries(EN)
  .filter(([ru]) => ru.includes('{'))
  // длинные ключи первыми: «Предыдущая станция: {0}» раньше «Предыдущая: {0}»
  .sort((a, b) => b[0].length - a[0].length)
  .map(([ru, en]) => {
    const parts = ru.split(/\{\d+\}/g).map((p) => p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
    return { re: new RegExp('^' + parts.join('(.+?)') + '$', 'u'), out: en };
  });

const EXACT = new Map(Object.entries(EN).filter(([ru]) => !ru.includes('{')));

/** Перевести одну строку. Если перевода нет — вернуть исходную (safe fallback). */
export function translate(input: string): string {
  if (!input) return input;

  const hit = EXACT.get(input);
  if (hit) return hit;

  for (const { re, out } of PATTERNS) {
    const m = input.match(re);
    if (!m) continue;
    return out.replace(/\{(\d+)\}/g, (_, i) => m[Number(i) + 1] ?? '');
  }

  return input;
}

/** Склонение-агностик: «5 станций» / «5 stations». */
export function pluralStations(n: number, lang: Lang): string {
  if (lang === 'en') return `${n} ${n === 1 ? 'station' : 'stations'}`;
  const mod10 = n % 10;
  const mod100 = n % 100;
  const word =
    mod10 === 1 && mod100 !== 11 ? 'станция'
      : mod10 >= 2 && mod10 <= 4 && (mod100 < 10 || mod100 >= 20) ? 'станции'
        : 'станций';
  return `${n} ${word}`;
}

/* ───────────────────────── определение языка ───────────────────────── */

/**
 * Язык: явный ?lang= для совместимости, затем /en/ или русская главная /.
 * Никакого авторедиректа по стране или Accept-Language — Googlebot приходит
 * из США без Accept-Language, и редирект отрезал бы его от английской версии.
 * Подсказку для гостей показывает отдельный компонент LangNotice.
 */
export function detectLang(): Lang {
  if (typeof window === 'undefined') return 'ru';
  const fromQuery = new URLSearchParams(window.location.search).get('lang');
  if (fromQuery === 'en' || fromQuery === 'ru') {
    try { localStorage.setItem('fr_lang', fromQuery); } catch { /* приватный режим */ }
    return fromQuery;
  }
  // Canonical entry paths override an earlier stored UI preference.
  if (/^\/en(?:\/|$)/.test(window.location.pathname)) return 'en';
  return 'ru';
}

export const isEn = (): boolean => detectLang() === 'en';

/** Ссылка на тот же экран на другом языке (без перезагрузки, если есть навигация). */
export function langHref(lang: Lang): string {
  if (lang === 'en') return '/en/';
  return '/';
}

/** Keep live filters/hash when switching home language; never reload the document. */
export function languageLocation(lang: Lang, href: string): string {
  const url = new URL(href);
  if (url.pathname === '/' || /^\/en\/?$/.test(url.pathname)) {
    url.pathname = langHref(lang);
    url.searchParams.delete('lang');
  } else url.searchParams.set('lang', lang);
  return url.pathname + url.search + url.hash;
}
