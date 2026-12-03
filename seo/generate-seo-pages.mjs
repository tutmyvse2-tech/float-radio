// Генератор SEO-страниц для float-radio.com по утверждённому эталонному шаблону:
// - 24 жанра: public/genre/{slug}/index.html
// - 50 стран из sitemap: public/country/{code}/index.html
// - Топ-100 станций по голосам (только HTTPS): public/station/{slug}-{id8}/index.html
// Запуск: node seo/generate-seo-pages.mjs
import {
  readFileSync,
  writeFileSync,
  mkdirSync,
  copyFileSync,
  existsSync,
  rmSync,
  readdirSync,
} from "node:fs";
import path from "node:path";

const SITE = "https://float-radio.com";
const DEFAULT_HERO = "/seo-assets/hero-radio.jpg";
const API_MIRRORS = [
  "https://de1.api.radio-browser.info/json",
  "https://de2.api.radio-browser.info/json",
  "https://all.api.radio-browser.info/json",
];
const UA = { "User-Agent": "FloatRadio-SEO/1.0 (contact: admin@float-radio.com)" };
const CACHE_PATH = "seo/stations.json";
const GROOVE_SALAD_UUID = "960cf833-0601-11e8-ae97-52543be04c81";

const texts = JSON.parse(readFileSync("seo/texts.json", "utf8"));

// Копируем все нужные изображения жанров и hero из src/assets/images в public/seo-assets/
const ASSET_COPIES = {
  "hero-radio.jpg": "src/assets/images/hero_radio_listener_1795785327290.jpg",
  "card-rock.jpg": "src/assets/images/card_rock_vibes_1795785327885.jpg",
  "card-pop.jpg": "src/assets/images/card_pop_hits_1795788237347.jpg",
  "card-jazz.jpg": "src/assets/images/card_jazz_lounge_1795785330353.jpg",
  "card-electronic.jpg": "src/assets/images/card_electronic_dreams_1795785330282.jpg",
  "card-house.jpg": "src/assets/images/card_deep_house_1795788237105.jpg",
  "card-techno.jpg": "src/assets/images/card_techno_pulse_1795788236467.jpg",
  "card-lofi.jpg": "src/assets/images/card_lofi_beats_1795788235248.jpg",
  "card-chillout.jpg": "src/assets/images/card_chill_zone_1795785329864.jpg",
  "card-ambient.jpg": "src/assets/images/card_ambient_space_1795788236110.jpg",
  "card-classical.jpg": "src/assets/images/card_classic_symphony_1795788237693.jpg",
  "card-blues.jpg": "src/assets/images/card_midnight_blues_1795788238093.jpg",
  "card-funk.jpg": "src/assets/images/card_funk_groove_1795788238938.jpg",
  "card-reggae.jpg": "src/assets/images/card_reggae_sun_1795788238380.jpg",
  "card-hip-hop.jpg": "src/assets/images/card_hiphop_flow_1795788239770.jpg",
  "card-indie.jpg": "src/assets/images/card_indie_waves_1795788307523.jpg",
  "card-metal.jpg": "src/assets/images/card_heavy_metal_1795788241024.jpg",
  "card-synthwave.jpg": "src/assets/images/card_neon_synthwave_1795788234288.jpg",
  "card-oldies.jpg": "src/assets/images/card_retro_gold_1795788240120.jpg",
  "card-dance.jpg": "src/assets/images/mood_aurora_vivid_1795991944793.jpg",
  "card-trance.jpg": "src/assets/images/mood_ocean_luminous_1795991944387.jpg",
  "card-drum-and-bass.jpg": "src/assets/images/mood_sonic_wave_bright_1795991946117.jpg",
  "card-soul.jpg": "src/assets/images/mood_night_chill_bright_1795991945269.jpg",
  "card-country.jpg": "src/assets/images/mood_sunset_glow_1795991946893.jpg",
  "card-latin.jpg": "src/assets/images/mood_sunset_glow_1795991946893.jpg",
};

mkdirSync("public/seo-assets", { recursive: true });
for (const [destName, srcPath] of Object.entries(ASSET_COPIES)) {
  if (existsSync(srcPath)) {
    copyFileSync(srcPath, path.join("public/seo-assets", destName));
  }
}

const TAG_RU = {
  "rock": "Рок",
  "classic rock": "Классический рок",
  "alternative rock": "Альт-рок",
  "alternative": "Альтернатива",
  "indie rock": "Инди-рок",
  "indie": "Инди",
  "pop": "Поп",
  "jazz": "Джаз",
  "smooth jazz": "Смус-джаз",
  "smoothjazz": "Смус-джаз",
  "swing": "Свинг",
  "big band": "Биг-бэнд",
  "instrumental": "Инструментал",
  "electronic": "Электроника",
  "electronica": "Электроника",
  "electro": "Электро",
  "dance": "Танцевальная",
  "house": "Хаус",
  "deep house": "Дип-хаус",
  "tech house": "Тек-хаус",
  "techno": "Техно",
  "minimal": "Минимал",
  "trance": "Транс",
  "psytrance": "Псайтранс",
  "chillout": "Чилаут",
  "chill": "Чилл",
  "ambient": "Эмбиент",
  "downtempo": "Даунтемпо",
  "lounge": "Лаунж",
  "lofi": "Lo-Fi",
  "lo-fi": "Lo-Fi",
  "groove": "Грув",
  "sleep": "Для сна",
  "oldies": "Ретро",
  "60s": "60-е",
  "70s": "70-е",
  "80s": "80-е",
  "90s": "90-е",
  "news": "Новости",
  "talk": "Разговорное",
  "culture": "Культура",
  "classical": "Классика",
  "symphony": "Симфония",
  "opera": "Опера",
  "blues": "Блюз",
  "soul": "Соул",
  "rnb": "R&B",
  "funk": "Фанк",
  "disco": "Диско",
  "reggae": "Регги",
  "dub": "Даб",
  "hip-hop": "Хип-хоп",
  "hiphop": "Хип-хоп",
  "rap": "Рэп",
  "metal": "Метал",
  "heavy metal": "Хеви-метал",
  "hard rock": "Хард-рок",
  "synthwave": "Синтвейв",
  "retrowave": "Ретровейв",
  "drum and bass": "Драм-н-бейс",
  "dnb": "DnB",
  "jungle": "Джангл",
  "country": "Кантри",
  "americana": "Американа",
  "folk": "Фолк",
  "latin": "Латина",
  "salsa": "Сальса",
  "bachata": "Бачата",
  "easy listening": "Лёгкая музыка",
  "hits": "Хиты",
  "variety": "Разное",
  "space": "Спейс",
  "psybient": "Псайбиент",
};

const GENRE_META = {
  "rock": {
    img: "/seo-assets/card-rock.jpg",
    apiTags: ["rock", "classic rock"],
    exactTags: ["rock", "classic rock", "hard rock", "alternative rock", "indie rock", "punk rock", "progressive rock", "soft rock"],
    subtitle: "Классический рок, альтернатива, хард-рок и живые гитарные сеты в круглосуточном эфире.",
    relatedGenres: ["metal", "indie", "blues"],
    relatedCountries: ["us", "gb", "de"],
  },
  "pop": {
    img: "/seo-assets/card-pop.jpg",
    apiTags: ["pop", "top 40"],
    exactTags: ["pop", "europop", "synthpop", "dance pop", "adult contemporary", "top 40", "hits"],
    subtitle: "Мировые чарты, новинки поп-сцены, европейский мейнстрим и проверенные радиохиты.",
    relatedGenres: ["dance", "electronic", "oldies"],
    relatedCountries: ["us", "gb", "fr"],
  },
  "jazz": {
    img: "/seo-assets/card-jazz.jpg",
    apiTags: ["jazz", "smooth jazz"],
    exactTags: ["jazz", "smooth jazz", "smoothjazz", "vocal jazz", "acid jazz", "swing", "bebop"],
    subtitle: "Свинг, смус-джаз, бибоп, босса-нова и живые импровизации из США, Швейцарии и Франции в прямом эфире.",
    relatedGenres: ["blues", "soul", "chillout"],
    relatedCountries: ["ch", "us", "fr"],
  },
  "electronic": {
    img: "/seo-assets/card-electronic.jpg",
    apiTags: ["electronic", "electronica"],
    exactTags: ["electronic", "electronica", "electro", "idm", "edm", "breakbeat", "downtempo"],
    subtitle: "IDM, брейкбит, электро и авторские сеты независимых электронных радиостанций мира.",
    relatedGenres: ["house", "techno", "synthwave"],
    relatedCountries: ["de", "fr", "nl"],
  },
  "house": {
    img: "/seo-assets/card-house.jpg",
    apiTags: ["house", "deep house"],
    exactTags: ["house", "deep house", "tech house", "progressive house", "electro house", "soulful house", "funky house"],
    subtitle: "Дип-хаус, тек-хаус, соулфул-хаус и нон-стоп клубные диджейские сеты без пауз.",
    relatedGenres: ["techno", "electronic", "dance"],
    relatedCountries: ["de", "gb", "nl"],
  },
  "techno": {
    img: "/seo-assets/card-techno.jpg",
    apiTags: ["techno", "minimal"],
    exactTags: ["techno", "minimal techno", "detroit techno", "industrial techno", "melodic techno", "acid techno", "minimal"],
    subtitle: "Берлинское и детройтское техно, минимал и гипнотические рейв-потоки высокого битрейта.",
    relatedGenres: ["house", "trance", "electronic"],
    relatedCountries: ["de", "nl", "be"],
  },
  "lofi": {
    img: "/seo-assets/card-lofi.jpg",
    apiTags: ["lofi", "lo-fi"],
    exactTags: ["lofi", "lo-fi", "lofi hiphop", "lofi hip-hop", "chillhop", "study", "beats"],
    subtitle: "Тёплый виниловый треск, чиллхоп и мягкие инструментальные биты для учёбы, кодинга и отдыха.",
    relatedGenres: ["chillout", "ambient", "hip-hop"],
    relatedCountries: ["us", "fr", "de"],
  },
  "chillout": {
    img: "/seo-assets/card-chillout.jpg",
    apiTags: ["chillout", "chill", "lounge"],
    exactTags: ["chillout", "chill", "chill out", "lounge", "downtempo", "easy listening"],
    subtitle: "Спокойный лаунж, даунтемпо и мелодичный чилаут без лишнего шума и суеты.",
    relatedGenres: ["ambient", "lofi", "jazz"],
    relatedCountries: ["us", "de", "ch"],
  },
  "ambient": {
    img: "/seo-assets/card-ambient.jpg",
    apiTags: ["ambient", "space"],
    exactTags: ["ambient", "dark ambient", "space", "drone", "psybient", "sleep", "meditation", "new age"],
    subtitle: "Космические звуковые ландшафты, дрон, спейс-эмбиент и атмосферные полотна для фокуса и сна.",
    relatedGenres: ["chillout", "lofi", "classical"],
    relatedCountries: ["us", "de", "gb"],
  },
  "classical": {
    img: "/seo-assets/card-classical.jpg",
    apiTags: ["classical", "symphony"],
    exactTags: ["classical", "classical music", "symphony", "opera", "baroque", "chamber", "piano"],
    subtitle: "Симфонические оркестры, камерная классика, опера и барокко в чистом студийном звучании.",
    relatedGenres: ["jazz", "ambient", "oldies"],
    relatedCountries: ["ch", "at", "de"],
  },
  "blues": {
    img: "/seo-assets/card-blues.jpg",
    apiTags: ["blues"],
    exactTags: ["blues", "electric blues", "chicago blues", "delta blues", "blues rock", "rhythm and blues"],
    subtitle: "Чикагский блюз, гитарная классика, соул-блюз и редкие записи легенд жанра.",
    relatedGenres: ["jazz", "rock", "soul"],
    relatedCountries: ["us", "gb", "ca"],
  },
  "funk": {
    img: "/seo-assets/card-funk.jpg",
    apiTags: ["funk"],
    exactTags: ["funk", "funky", "nu-funk", "p-funk", "boogie", "disco funk"],
    subtitle: "Живой грув, духовые секции, слэп-бас и классика танцевального фанка 70-х и наших дней.",
    relatedGenres: ["soul", "jazz", "hip-hop"],
    relatedCountries: ["us", "fr", "gb"],
  },
  "reggae": {
    img: "/seo-assets/card-reggae.jpg",
    apiTags: ["reggae", "dub"],
    exactTags: ["reggae", "roots reggae", "dub", "dancehall", "ska", "lovers rock"],
    subtitle: "Рутс-регги, гипнотический даб, ска и солнечные карибские ритмы круглый год.",
    relatedGenres: ["funk", "soul", "latin"],
    relatedCountries: ["gb", "fr", "us"],
  },
  "hip-hop": {
    img: "/seo-assets/card-hip-hop.jpg",
    apiTags: ["hip-hop", "hiphop", "rap"],
    exactTags: ["hip-hop", "hiphop", "hip hop", "rap", "old school rap", "boom bap", "trap"],
    subtitle: "Олдскул бум-бэп, фристайлы, свежий западный и европейский рэп и урбан-миксы.",
    relatedGenres: ["lofi", "soul", "funk"],
    relatedCountries: ["us", "fr", "gb"],
  },
  "indie": {
    img: "/seo-assets/card-indie.jpg",
    apiTags: ["indie", "indie rock"],
    exactTags: ["indie", "indie rock", "indie pop", "alternative", "shoegaze", "post-punk", "college radio"],
    subtitle: "Независимые студенческие и авторские радиостанции с гитарным инди, дрим-попом и новинками.",
    relatedGenres: ["rock", "electronic", "lofi"],
    relatedCountries: ["us", "gb", "fr"],
  },
  "metal": {
    img: "/seo-assets/card-metal.jpg",
    apiTags: ["metal", "heavy metal"],
    exactTags: ["metal", "heavy metal", "thrash metal", "death metal", "black metal", "power metal", "symphonic metal", "progressive metal"],
    subtitle: "Хеви-метал, трэш, пауэр, дум и экстремальная тяжёлая сцена без компромиссов.",
    relatedGenres: ["rock", "indie", "punk".replace("punk", "synthwave")],
    relatedCountries: ["de", "se", "us"],
  },
  "synthwave": {
    img: "/seo-assets/card-synthwave.jpg",
    apiTags: ["synthwave", "retrowave"],
    exactTags: ["synthwave", "retrowave", "outrun", "darksynth", "chillwave", "vaporwave", "80s"],
    subtitle: "Неоновые синтезаторы 80-х, аутран, дарксинт и саундтреки ночного киберпанка.",
    relatedGenres: ["electronic", "oldies", "techno"],
    relatedCountries: ["fi".replace("fi", "us"), "se", "de"],
  },
  "oldies": {
    img: "/seo-assets/card-oldies.jpg",
    apiTags: ["oldies", "80s", "70s"],
    exactTags: ["oldies", "50s", "60s", "70s", "80s", "classic hits", "golden oldies", "retro"],
    subtitle: "Золотые хиты 60-х, 70-х и 80-х, диско, соул и классика поп-музыки прошлых десятилетий.",
    relatedGenres: ["pop", "rock", "soul"],
    relatedCountries: ["us", "gb", "de"],
  },
  "dance": {
    img: "/seo-assets/card-dance.jpg",
    apiTags: ["dance", "eurodance"],
    exactTags: ["dance", "eurodance", "edm", "club", "club dance", "dance pop"],
    subtitle: "Танцевальные чарты, евродэнс, клубные ремиксы и энергичные сеты для вечеринки и тренировок.",
    relatedGenres: ["house", "trance", "pop"],
    relatedCountries: ["de", "nl", "ro"],
  },
  "trance": {
    img: "/seo-assets/card-trance.jpg",
    apiTags: ["trance", "psytrance"],
    exactTags: ["trance", "uplifting trance", "progressive trance", "psytrance", "vocal trance", "goa"],
    subtitle: "Аплифтинг-транс, прогрессив, вокал-транс и многочасовые диджейские радиошоу.",
    relatedGenres: ["techno", "dance", "house"],
    relatedCountries: ["nl", "de", "gb"],
  },
  "drum and bass": {
    img: "/seo-assets/card-drum-and-bass.jpg",
    apiTags: ["drum and bass", "dnb"],
    exactTags: ["drum and bass", "drum & bass", "dnb", "liquid funk", "jungle", "neurofunk", "bass"],
    subtitle: "Ликвид-фанк, джангл, нейрофанк и скоростные ломаные ритмы 170+ BPM в прямом эфире.",
    relatedGenres: ["electronic", "techno", "dub".replace("dub", "house")],
    relatedCountries: ["gb", "nl", "ru"],
  },
  "soul": {
    img: "/seo-assets/card-soul.jpg",
    apiTags: ["soul", "rnb"],
    exactTags: ["soul", "neo soul", "motown", "rnb", "r&b", "classic soul", "northern soul"],
    subtitle: "Мотаун, нео-соул, тёплый R&B и душевные вокальные партии от классиков и новых голосов.",
    relatedGenres: ["funk", "jazz", "blues"],
    relatedCountries: ["us", "gb", "fr"],
  },
  "country": {
    img: "/seo-assets/card-country.jpg",
    apiTags: ["country", "americana"],
    exactTags: ["country", "classic country", "americana", "bluegrass", "folk", "alt-country"],
    subtitle: "Классическое и современное кантри, американа, блюграсс и акустические баллады из Нэшвилла и Техаса.",
    relatedGenres: ["blues", "rock", "oldies"],
    relatedCountries: ["us", "ca", "au"],
  },
  "latin": {
    img: "/seo-assets/card-latin.jpg",
    apiTags: ["latin", "salsa"],
    exactTags: ["latin", "salsa", "bachata", "reggaeton", "latin pop", "merengue", "cumbia", "bossa nova"],
    subtitle: "Сальса, бачата, кумбия, реггетон и зажигательные мелодии Латинской Америки и Испании.",
    relatedGenres: ["reggae", "pop", "dance"],
    relatedCountries: ["es", "mx", "co"],
  },
};

const GENRE_SLUGS = Object.keys(GENRE_META);

const CURATED_BY_GENRE = {
  rock: [
    {
      stationuuid: "399ca326-0f67-4015-a51b-d7ba2bd4ebbe",
      name: "KEXP 90.3 FM Seattle",
      url_resolved: "https://kexp-mp3-128.streamguys1.com/kexp128.mp3",
      homepage: "https://www.kexp.org/",
      language: "english",
      favicon: "",
      tags: "indie,alternative,rock,live",
      countrycode: "US",
      bitrate: 128,
      codec: "MP3",
    },
    {
      stationuuid: "b1e41584-2913-4d7e-bc12-3f2446d44a4a",
      name: "FIP Rock",
      url_resolved: "https://icecast.radiofrance.fr/fiprock-midfi.mp3",
      homepage: "https://www.radiofrance.fr/fip/radio-rock",
      language: "french",
      favicon: "https://www.radiofrance.fr/sites/default/files/styles/square_600/public/2022-03/fip-carre.png",
      tags: "rock,post-punk,alternative",
      countrycode: "FR",
      bitrate: 128,
      codec: "MP3",
    },
  ],
  pop: [
    {
      stationuuid: "519d7472-7d51-41d4-8aad-09a8ac03fb89",
      name: "Radio Swiss Pop",
      url_resolved: "https://stream.srg-ssr.ch/m/rsp/mp3_128",
      homepage: "https://www.radioswisspop.ch/en",
      language: "",
      favicon: "https://www.radioswisspop.ch/static/img/meta/rsp_social_share_1200x630.png",
      tags: "pop,hits,easy listening",
      countrycode: "CH",
      bitrate: 128,
      codec: "MP3",
    },
  ],
  jazz: [
    {
      stationuuid: "62448837-cbcd-11e8-a54a-52543be04c81",
      name: "Radio Swiss Jazz",
      url_resolved: "https://stream.srg-ssr.ch/m/rsj/mp3_128",
      homepage: "http://www.swissjazz.ch/",
      language: "",
      favicon: "https://www.radioswissjazz.ch/static/img/meta/rsj_social_share_1200x630.png",
      tags: "jazz,swing,blues,soul",
      countrycode: "CH",
      bitrate: 128,
      codec: "MP3",
    },
    {
      stationuuid: "e1048fc7-d40e-4e3c-a72c-962fc31d7b7e",
      name: "FIP Jazz",
      url_resolved: "https://icecast.radiofrance.fr/fipjazz-midfi.mp3",
      homepage: "https://www.radiofrance.fr/fip/radio-jazz",
      language: "french",
      favicon: "https://www.radiofrance.fr/sites/default/files/styles/square_600/public/2022-03/fip-carre.png",
      tags: "jazz,fusion,bebop",
      countrycode: "FR",
      bitrate: 128,
      codec: "MP3",
    },
    {
      stationuuid: "0eb3dbcf-05f7-480e-83f4-7718102a4820",
      name: "SmoothJazz.com Global",
      url_resolved: "https://smoothjazz.cdnstream1.com/2585_128.mp3",
      homepage: "https://www.smoothjazz.com/",
      language: "english",
      favicon: "https://www.smoothjazz.com/sites/default/files/theme/sj-circle-logo.png",
      tags: "smooth jazz,jazz",
      countrycode: "US",
      bitrate: 128,
      codec: "MP3",
    },
    {
      stationuuid: "960c7c81-0601-11e8-ae97-52543be04c81",
      name: "SomaFM Secret Agent",
      url_resolved: "https://ice5.somafm.com/secretagent-128-mp3",
      homepage: "https://somafm.com/secretagent/",
      language: "english",
      favicon: "https://somafm.com/img3/secretagent-400.jpg",
      tags: "jazz,lounge,downtempo",
      countrycode: "US",
      bitrate: 128,
      codec: "MP3",
    },
  ],
  electronic: [
    {
      stationuuid: "d2a69af8-4acb-4ca2-b0df-beec312e0135",
      name: "FIP Electro",
      url_resolved: "https://icecast.radiofrance.fr/fipelectro-midfi.mp3",
      homepage: "https://www.radiofrance.fr/fip/radio-electro",
      language: "french",
      favicon: "https://www.radiofrance.fr/sites/default/files/styles/square_600/public/2022-03/fip-carre.png",
      tags: "electronic,house,techno,idm",
      countrycode: "FR",
      bitrate: 128,
      codec: "MP3",
    },
    {
      stationuuid: "5b59ea80-6ce9-11e8-b15b-52543be04c81",
      name: "SomaFM DEF CON Radio",
      url_resolved: "https://ice5.somafm.com/defcon-128-mp3",
      homepage: "https://somafm.com/defcon/",
      language: "english",
      favicon: "https://somafm.com/img3/defcon-400.png",
      tags: "electronic,idm",
      countrycode: "US",
      bitrate: 128,
      codec: "MP3",
    },
  ],
  chillout: [
    {
      stationuuid: GROOVE_SALAD_UUID,
      name: "SomaFM Groove Salad",
      url_resolved: "https://ice5.somafm.com/groovesalad-128-mp3",
      homepage: "https://somafm.com/groovesalad/",
      language: "english",
      favicon: "https://somafm.com/img3/groovesalad-400.jpg",
      tags: "chillout,ambient,downtempo",
      countrycode: "US",
      bitrate: 128,
      codec: "MP3",
    },
    {
      stationuuid: "6d264e68-5179-4e0f-ad2e-fca103afba28",
      name: "Radio Paradise Mellow Mix",
      url_resolved: "https://stream.radioparadise.com/mellow-320",
      homepage: "https://radioparadise.com/",
      language: "english",
      favicon: "https://radioparadise.com/graphics/rp_logo_300.png",
      tags: "chillout,ambient,easy listening",
      countrycode: "US",
      bitrate: 320,
      codec: "MP3",
    },
  ],
  ambient: [
    {
      stationuuid: "960e3746-0601-11e8-ae97-52543be04c81",
      name: "SomaFM Drone Zone",
      url_resolved: "https://ice5.somafm.com/dronezone-128-mp3",
      homepage: "https://somafm.com/dronezone/",
      language: "english",
      favicon: "https://somafm.com/img3/dronezone-400.jpg",
      tags: "ambient,space",
      countrycode: "US",
      bitrate: 128,
      codec: "MP3",
    },
    {
      stationuuid: "5886456b-6ed3-40c8-a2c4-4167793d225b",
      name: "Ambient Sleeping Pill",
      url_resolved: "https://radio.stereoscenic.com/asp-h",
      homepage: "https://ambientsleepingpill.com/",
      language: "english",
      favicon: "",
      tags: "ambient,sleep,downtempo",
      countrycode: "US",
      bitrate: 256,
      codec: "MP3",
    },
    {
      stationuuid: GROOVE_SALAD_UUID,
      name: "SomaFM Groove Salad",
      url_resolved: "https://ice5.somafm.com/groovesalad-128-mp3",
      homepage: "https://somafm.com/groovesalad/",
      language: "english",
      favicon: "https://somafm.com/img3/groovesalad-400.jpg",
      tags: "ambient,chillout,downtempo",
      countrycode: "US",
      bitrate: 128,
      codec: "MP3",
    },
  ],
  classical: [
    {
      stationuuid: "eea19a83-97f4-4601-a943-ea12a379840c",
      name: "Radio Swiss Classic",
      url_resolved: "https://stream.srg-ssr.ch/m/rsc_de/mp3_128",
      homepage: "https://www.radioswissclassic.ch/de",
      language: "",
      favicon: "https://www.radioswissclassic.ch/static/img/meta/rsc_social_share_1200x630.png",
      tags: "classical,symphony,opera",
      countrycode: "CH",
      bitrate: 128,
      codec: "MP3",
    },
  ],
  funk: [
    {
      stationuuid: "10bf9244-527b-4086-b2cc-87e5b20ae360",
      name: "FIP Groove",
      url_resolved: "https://icecast.radiofrance.fr/fipgroove-midfi.mp3",
      homepage: "https://www.radiofrance.fr/fip/radio-groove",
      language: "french",
      favicon: "https://www.radiofrance.fr/sites/default/files/styles/square_600/public/2022-03/fip-carre.png",
      tags: "funk,soul,groove",
      countrycode: "FR",
      bitrate: 128,
      codec: "MP3",
    },
  ],
  soul: [
    {
      stationuuid: "10bf9244-527b-4086-b2cc-87e5b20ae360",
      name: "FIP Groove",
      url_resolved: "https://icecast.radiofrance.fr/fipgroove-midfi.mp3",
      homepage: "https://www.radiofrance.fr/fip/radio-groove",
      language: "french",
      favicon: "https://www.radiofrance.fr/sites/default/files/styles/square_600/public/2022-03/fip-carre.png",
      tags: "soul,funk,groove",
      countrycode: "FR",
      bitrate: 128,
      codec: "MP3",
    },
  ],
  reggae: [
    {
      stationuuid: "25bddd56-c877-4dec-b21d-921cd871f612",
      name: "FIP Reggae",
      url_resolved: "https://icecast.radiofrance.fr/fipreggae-midfi.mp3",
      homepage: "https://www.radiofrance.fr/fip/radio-reggae",
      language: "french",
      favicon: "https://www.radiofrance.fr/sites/default/files/styles/square_600/public/2022-03/fip-carre.png",
      tags: "reggae,dub",
      countrycode: "FR",
      bitrate: 128,
      codec: "MP3",
    },
  ],
  indie: [
    {
      stationuuid: "399ca326-0f67-4015-a51b-d7ba2bd4ebbe",
      name: "KEXP 90.3 FM Seattle",
      url_resolved: "https://kexp-mp3-128.streamguys1.com/kexp128.mp3",
      homepage: "https://www.kexp.org/",
      language: "english",
      favicon: "",
      tags: "indie,alternative,rock",
      countrycode: "US",
      bitrate: 128,
      codec: "MP3",
    },
    {
      stationuuid: "96394224-0601-11e8-ae97-52543be04c81",
      name: "SomaFM Indie Pop Rocks!",
      url_resolved: "https://ice5.somafm.com/indiepop-128-mp3",
      homepage: "https://somafm.com/indiepop/",
      language: "english",
      favicon: "https://somafm.com/img/indiepop120.png",
      tags: "indie rock,alternative",
      countrycode: "US",
      bitrate: 128,
      codec: "MP3",
    },
  ],
  synthwave: [
    {
      stationuuid: "e50b0b40-c0a2-4953-bf77-689890f60ce1",
      name: "Nightride FM Synthwave",
      url_resolved: "https://stream.nightride.fm/nightride.mp3",
      homepage: "https://nightride.fm/?station=nightride",
      language: "english",
      favicon: "https://nightride.fm/assets/img/logo.png",
      tags: "synthwave,retrowave,darksynth",
      countrycode: "US",
      bitrate: 128,
      codec: "MP3",
    },
  ],
};

// Соседи для стран (только из топ-50 стран sitemap, чтобы не было битых ссылок)
const COUNTRY_NEIGHBORS = {
  us: ["ca", "gb", "mx"],
  de: ["ch", "at", "fr"],
  fr: ["be", "ch", "gb"],
  ru: ["ua", "lv", "de"],
  gb: ["ie", "us", "fr"],
  es: ["pt", "fr", "mx"],
  it: ["fr", "ch", "at"],
  ch: ["de", "fr", "it"],
  at: ["de", "ch", "cz"],
  nl: ["be", "de", "gb"],
  be: ["nl", "fr", "de"],
  pl: ["de", "cz", "ua"],
  cz: ["pl", "de", "at"],
  ua: ["pl", "ro", "ru"],
  br: ["ar", "pt", "co"],
  ar: ["cl", "br", "pe"],
  mx: ["us", "co", "es"],
  ca: ["us", "gb", "fr"],
  au: ["nz", "gb", "us"],
  nz: ["au", "gb", "us"],
  se: ["no", "dk", "de"],
  no: ["se", "dk", "gb"],
  dk: ["se", "no", "de"],
};

const COUNTRY_TOP_GENRES = {
  de: ["electronic", "rock", "classical"],
  fr: ["jazz", "electronic", "pop"],
  us: ["rock", "jazz", "hip-hop"],
  gb: ["indie", "drum and bass", "rock"],
  ru: ["pop", "rock", "dance"],
  ch: ["jazz", "classical", "pop"],
  nl: ["trance", "house", "dance"],
  br: ["latin", "pop", "chillout"],
  es: ["latin", "pop", "dance"],
  mx: ["latin", "rock", "pop"],
  at: ["classical", "pop", "rock"],
};

const esc = (s) =>
  String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

const escJson = (obj) =>
  JSON.stringify(obj).replace(/</g, "\\u003c").replace(/>/g, "\\u003e");

const slugify = (s) =>
  String(s)
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 60) || "station";

const stationSlugFor = (s) => `${slugify(s.name)}-${s.stationuuid.slice(0, 8)}`;

const isHttps = (u) => typeof u === "string" && /^https:\/\//i.test(u.trim());

const isValidHttpUrl = (u) => {
  if (typeof u !== "string") return false;
  const trimmed = u.trim();
  if (!/^https?:\/\/[^\s/$.?#].[^\s]*$/i.test(trimmed)) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
};

const formatHostname = (u) => {
  try {
    return new URL(u).hostname.replace(/^www\./i, "");
  } catch {
    return u;
  }
};

const LANG_RU = {
  english: "Английский",
  german: "Немецкий",
  french: "Французский",
  spanish: "Испанский",
  russian: "Русский",
  italian: "Итальянский",
  portuguese: "Португальский",
  dutch: "Нидерландский",
  polish: "Польский",
  ukrainian: "Украинский",
  czech: "Чешский",
  swedish: "Шведский",
  norwegian: "Норвежский",
  danish: "Датский",
  finnish: "Финский",
  japanese: "Японский",
  korean: "Корейский",
  chinese: "Китайский",
  turkish: "Турецкий",
  arabic: "Арабский",
  greek: "Греческий",
  romanian: "Румынский",
  hungarian: "Венгерский",
  bulgarian: "Болгарский",
  serbian: "Сербский",
  croatian: "Хорватский",
  slovak: "Словацкий",
  catalan: "Каталанский",
  multilingual: "Мультиязычный",
};

function formatLanguageRu(langStr) {
  const raw = String(langStr || "").trim();
  if (!raw) return "";
  const parts = raw
    .split(",")
    .map((p) => p.trim().toLowerCase())
    .filter(Boolean)
    .map((p) => LANG_RU[p] || (p.charAt(0).toUpperCase() + p.slice(1)));
  return [...new Set(parts)].join(", ");
}

function getFlag(cc) {
  if (!cc || cc.length !== 2 || !/^[A-Za-z]{2}$/.test(cc)) return "📻";
  const u = cc.toUpperCase();
  return String.fromCodePoint(0x1f1e6 + u.charCodeAt(0) - 65, 0x1f1e6 + u.charCodeAt(1) - 65);
}

// Флаги — SVG-картинки из public/flags/. Эмодзи-флаги на Windows и части
// Android не рендерятся и превращаются в текст «de», поэтому не используются.
function flagImg(cc, size = 20) {
  if (!cc || cc.length !== 2 || !/^[A-Za-z]{2}$/.test(cc)) return "";
  return `<img class="flag-ico" src="/flags/${cc.toLowerCase()}.png" alt="" width="${size}" height="${size}" loading="lazy" />`;
}

function translateTags(tagsStr, maxItems = 2) {
  const list = String(tagsStr || "")
    .split(",")
    .map((t) => t.trim().toLowerCase())
    .filter(Boolean);
  const out = [];
  for (const t of list) {
    if (/^\d{4}$/.test(t) || t === "hd" || t === "walm" || t === "srg ssr" || t === "public service") continue;
    const label = TAG_RU[t] || (t.length <= 18 && /^[a-z0-9\s&-]+$/i.test(t) ? t.charAt(0).toUpperCase() + t.slice(1) : "");
    if (label && !out.includes(label)) out.push(label);
    if (out.length >= maxItems) break;
  }
  return out;
}

function normalizeStationKey(name) {
  return String(name || "")
    .toLowerCase()
    .replace(/\([^)]*\)/g, "")
    .replace(/\b(opus|aac|mp3|flac|hd|hq|128k|192k|256k|320k|64k|32k|midfi|hifi)\b/gi, "")
    .replace(/[^a-zа-я0-9]+/gi, " ")
    .trim();
}

function cleanStationTitle(name) {
  const raw = String(name || "Радиостанция").trim();
  const dashIdx = raw.indexOf(" - ");
  if (raw.length > 56 && dashIdx > 8 && dashIdx < 48) {
    return raw.slice(0, dashIdx).trim();
  }
  return raw;
}

function isSpamStation(s, allowedKeywords = []) {
  const nameLower = String(s.name || "").toLowerCase();
  const rawTags = String(s.tags || "").toLowerCase();
  const tagsArr = rawTags.split(",").map((t) => t.trim()).filter(Boolean);

  if (tagsArr.length > 26) return true;
  const bannedWords = ["christmas", "xmas", "holiday", "advent", "noël", "weihnacht", "anime"];
  for (const w of bannedWords) {
    if (!allowedKeywords.includes(w) && (nameLower.includes(w) || tagsArr.some((t) => t.includes(w)))) {
      return true;
    }
  }
  return false;
}

function hasExactTag(s, targetTags) {
  const tagsArr = String(s.tags || "")
    .toLowerCase()
    .split(",")
    .map((t) => t.trim())
    .filter(Boolean);
  return tagsArr.some((t) => targetTags.includes(t));
}

function dedupeStations(list, limit = 10) {
  const out = [];
  const seenKeys = new Set();
  const seenUuids = new Set();
  for (const s of list) {
    if (!s || !isHttps(s.url_resolved) || seenUuids.has(s.stationuuid)) continue;
    const key = normalizeStationKey(s.name);
    if (key && seenKeys.has(key)) continue;
    seenUuids.add(s.stationuuid);
    if (key) seenKeys.add(key);
    out.push(s);
    if (out.length >= limit) break;
  }
  return out;
}

async function apiGet(endpoint, timeoutMs = 6000) {
  let lastErr;
  for (const base of API_MIRRORS) {
    try {
      const res = await fetch(base + endpoint, {
        headers: UA,
        signal: AbortSignal.timeout(timeoutMs),
      });
      if (res.ok) return await res.json();
      lastErr = new Error(`${base}${endpoint}: ${res.status}`);
    } catch (err) {
      lastErr = err;
    }
  }
  throw lastErr || new Error(`Failed ${endpoint}`);
}

async function runPool(items, concurrency, fn) {
  const results = new Array(items.length);
  let idx = 0;
  async function worker() {
    while (true) {
      const current = idx++;
      if (current >= items.length) break;
      results[current] = await fn(items[current], current);
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, items.length) }, () => worker()));
  return results;
}

const SHARED_CSS = `
  :root {
    --bg: #050B18;
    --surface: #0A152B;
    --surface2: #10203F;
    --card-hover: #14284E;
    --line: rgba(148, 163, 184, 0.16);
    --text: #F1F5F9;
    --dim: #94A3B8;
    --primary: #00E5CC;
    --primary-ink: #041218;
    --primary-soft: rgba(0, 229, 204, 0.12);
    --primary-line: rgba(0, 229, 204, 0.36);
    --primary-glow: rgba(0, 229, 204, 0.28);
  }
  * { box-sizing: border-box; }
  html, body {
    margin: 0;
    padding: 0;
    background: var(--bg);
    color: var(--text);
    font-family: "Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif;
    line-height: 1.6;
    -webkit-font-smoothing: antialiased;
  }
  a { color: var(--primary); text-decoration: none; }
  a:hover { text-decoration: underline; }
  .ocean-bg {
    min-height: 100vh;
    display: flex;
    flex-direction: column;
    background:
      radial-gradient(circle at 12% 0%, rgba(0, 229, 204, 0.08), transparent 42%),
      radial-gradient(circle at 88% 12%, rgba(56, 189, 248, 0.08), transparent 44%),
      var(--bg);
  }
  .wrap { max-width: 1080px; margin: 0 auto; padding: 0 20px; width: 100%; }

  header.topbar {
    position: sticky;
    top: 0;
    z-index: 30;
    border-bottom: 1px solid var(--line);
    background: rgba(5, 11, 24, 0.88);
    backdrop-filter: blur(14px);
  }
/* переключатель языка RU|EN */
.head-right{display:inline-flex;align-items:center;gap:10px}
.lang{display:inline-flex;align-items:center;justify-content:center;font-size:13px;font-weight:700;color:#94A3B8;text-decoration:none;border:1px solid rgba(148,163,184,.22);border-radius:999px;padding:7px 13px;line-height:1}
.lang:hover{color:#14F1D9;border-color:rgba(20,241,217,.5)}
  .topbar-inner {
    height: 62px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 14px;
  }
  .brand {
    display: inline-flex;
    align-items: center;
    gap: 10px;
    font-size: 19px;
    font-weight: 800;
    letter-spacing: -0.02em;
    color: #FFFFFF;
    text-decoration: none;
  }
  .brand:hover { text-decoration: none; }
  .brand-mark {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex: none;
  }
  .brand-mark img { width:44px; height:44px; display:block; object-fit:contain; }
  .brand-accent { color: var(--primary); }
  .btn-open {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    padding: 9px 18px;
    border-radius: 999px;
    background: var(--primary);
    color: var(--primary-ink);
    font-weight: 800;
    font-size: 13px;
    text-decoration: none;
    box-shadow: 0 0 22px var(--primary-glow);
    transition: transform 0.15s ease, filter 0.15s ease;
    white-space: nowrap;
  }
  .btn-open:hover { text-decoration: none; filter: brightness(1.08); transform: translateY(-1px); }

  main { flex: 1; padding: 22px 0 54px; }

  .breadcrumbs {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px;
    font-size: 13px;
    color: var(--dim);
    margin-bottom: 18px;
  }
  .breadcrumbs a { color: var(--dim); transition: color 0.15s; }
  .breadcrumbs a:hover { color: var(--primary); text-decoration: none; }
  .breadcrumbs .sep { opacity: 0.45; }
  .breadcrumbs .cur { color: var(--text); font-weight: 600; }

  .hero-card {
    position: relative;
    overflow: hidden;
    border-radius: 22px;
    border: 1px solid var(--line);
    background: #061024;
    padding: 30px 28px;
    margin-bottom: 26px;
    box-shadow: 0 24px 54px rgba(0, 0, 0, 0.45);
    min-height: 230px;
    display: flex;
    align-items: center;
  }
  .flag-ico {
    display: inline-block;
    vertical-align: -0.18em;
    border-radius: 50%;
    object-fit: cover;
    flex: none;
  }

  .hero-art {
    position: absolute;
    right: 0;
    top: 0;
    width: 62%;
    height: 100%;
    object-fit: cover;
    object-position: center;
    opacity: 0.72;
    pointer-events: none;
  }
  .hero-mask {
    position: absolute;
    inset: 0;
    background:
      linear-gradient(90deg, #050C1B 0%, rgba(6, 16, 36, 0.94) 44%, rgba(6, 16, 36, 0.55) 78%, rgba(6, 16, 36, 0.25) 100%),
      linear-gradient(180deg, rgba(5, 11, 24, 0.25) 0%, transparent 45%, rgba(5, 11, 24, 0.72) 100%);
    pointer-events: none;
  }
  .hero-content {
    position: relative;
    z-index: 2;
    max-width: 650px;
  }
  .eyebrow {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 4px 12px;
    border-radius: 999px;
    background: var(--primary-soft);
    border: 1px solid var(--primary-line);
    color: var(--primary);
    font-size: 12px;
    font-weight: 700;
    margin-bottom: 12px;
    backdrop-filter: blur(8px);
  }
  h1 {
    margin: 0 0 10px;
    font-size: clamp(28px, 4.2vw, 40px);
    line-height: 1.15;
    font-weight: 800;
    letter-spacing: -0.025em;
    color: #FFFFFF;
  }
  .subtitle {
    margin: 0;
    color: #CBD5E1;
    font-size: 15.5px;
    line-height: 1.55;
  }
  .hero-badges {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    margin-top: 16px;
  }
  .hero-badge {
    padding: 5px 11px;
    border-radius: 999px;
    background: rgba(16, 32, 63, 0.85);
    border: 1px solid rgba(255, 255, 255, 0.12);
    font-size: 12px;
    font-weight: 600;
    color: #E2E8F0;
  }
  .hero-actions {
    margin-top: 20px;
    display: flex;
    flex-wrap: wrap;
    gap: 10px;
    align-items: center;
  }
  .btn-play-hero {
    display: inline-flex;
    align-items: center;
    gap: 9px;
    padding: 12px 24px;
    border-radius: 999px;
    background: var(--primary);
    color: var(--primary-ink);
    font-weight: 800;
    font-size: 15px;
    text-decoration: none;
    box-shadow: 0 0 28px var(--primary-glow);
    transition: transform 0.15s ease, filter 0.15s ease;
  }
  .btn-play-hero:hover { text-decoration: none; filter: brightness(1.08); transform: translateY(-1px); }
  .btn-secondary {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 10px 16px;
    border-radius: 999px;
    background: rgba(16, 32, 63, 0.88);
    border: 1px solid var(--line);
    color: var(--text);
    font-size: 13px;
    font-weight: 600;
    text-decoration: none;
  }
  .btn-secondary:hover { border-color: var(--primary-line); color: var(--primary); text-decoration: none; }

  .section-head {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 12px;
    margin-bottom: 16px;
  }
  h2 {
    margin: 0;
    font-size: 21px;
    font-weight: 800;
    letter-spacing: -0.015em;
    color: #FFFFFF;
  }
  .section-hint {
    font-size: 12.5px;
    color: var(--dim);
    font-weight: 600;
  }
  .cards-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(295px, 1fr));
    gap: 14px;
    margin-bottom: 26px;
  }
  .st-card {
    background: var(--surface);
    border: 1px solid var(--line);
    border-radius: 18px;
    padding: 16px;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    gap: 14px;
    transition: transform 0.16s ease, border-color 0.16s ease, background 0.16s ease;
  }
  .st-card:hover {
    border-color: var(--primary-line);
    background: #0D1B36;
    transform: translateY(-2px);
  }
  .st-top {
    display: flex;
    align-items: center;
    gap: 12px;
    min-width: 0;
  }
  .st-logo-wrap {
    width: 52px;
    height: 52px;
    border-radius: 13px;
    background: var(--surface2);
    border: 1px solid var(--line);
    overflow: hidden;
    flex-shrink: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    position: relative;
  }
  .st-logo {
    width: 100%;
    height: 100%;
    object-fit: cover;
    display: block;
  }
  .st-fallback {
    width: 100%;
    height: 100%;
    display: flex;
    align-items: center;
    justify-content: center;
    font-weight: 800;
    font-size: 16px;
    color: var(--primary);
    background: linear-gradient(135deg, rgba(0, 229, 204, 0.16), rgba(56, 189, 248, 0.14));
  }
  .st-title-col {
    min-width: 0;
    flex: 1;
  }
  .st-title-row {
    display: flex;
    align-items: flex-start;
    gap: 6px;
    min-width: 0;
  }
  .st-title {
    margin: 0;
    flex: 1;
    min-width: 0;
    font-size: 15.5px;
    font-weight: 700;
    line-height: 1.3;
    color: #FFFFFF;
    display: -webkit-box;
    -webkit-line-clamp: 2;
    -webkit-box-orient: vertical;
    overflow: hidden;
  }
  .st-title a { color: #FFFFFF; }
  .st-title a:hover { color: var(--primary); text-decoration: none; }
  .st-ext-link {
    flex-shrink: 0;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 24px;
    height: 24px;
    border-radius: 7px;
    color: var(--dim);
    border: 1px solid transparent;
    transition: color 0.15s ease, border-color 0.15s ease, background 0.15s ease;
    margin-top: -1px;
  }
  .st-ext-link:hover {
    color: var(--primary);
    background: var(--primary-soft);
    border-color: var(--primary-line);
    text-decoration: none;
  }
  .st-country {
    margin-top: 3px;
    font-size: 12.5px;
    color: var(--dim);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .st-tags {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px;
  }
  .tag-pill {
    padding: 3px 9px;
    border-radius: 999px;
    background: var(--surface2);
    border: 1px solid var(--line);
    font-size: 11.5px;
    font-weight: 600;
    color: #CBD5E1;
  }
  .tag-bitrate {
    margin-left: auto;
    padding: 3px 9px;
    border-radius: 999px;
    background: var(--primary-soft);
    border: 1px solid var(--primary-line);
    font-size: 11.5px;
    font-weight: 700;
    color: var(--primary);
    font-variant-numeric: tabular-nums;
  }
  .btn-card-play {
    width: 100%;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    padding: 10px 14px;
    border-radius: 12px;
    background: var(--primary);
    color: var(--primary-ink);
    font-weight: 800;
    font-size: 13.5px;
    text-decoration: none;
    transition: filter 0.15s ease;
  }
  .btn-card-play:hover { text-decoration: none; filter: brightness(1.08); }

  section.block {
    background: var(--surface);
    border: 1px solid var(--line);
    border-radius: 20px;
    padding: 24px 26px;
    margin-bottom: 22px;
  }
  section.block h2 { margin-bottom: 14px; }
  .prose p {
    margin: 0 0 13px;
    color: #CBD5E1;
    font-size: 15.5px;
    line-height: 1.75;
  }
  .prose p:last-child { margin-bottom: 0; }

  .specs-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
    gap: 10px;
  }
  .spec-item {
    background: var(--surface2);
    border: 1px solid var(--line);
    border-radius: 13px;
    padding: 12px 14px;
  }
  .spec-label {
    font-size: 11.5px;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.05em;
    color: var(--dim);
    margin-bottom: 4px;
  }
  .spec-val {
    font-size: 14px;
    font-weight: 600;
    color: #FFFFFF;
    word-break: break-word;
  }
  .spec-val a { color: var(--primary); }

  .contacts-inner {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 14px;
  }
  .btn-site {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    padding: 11px 20px;
    border-radius: 12px;
    background: var(--primary-soft);
    border: 1px solid var(--primary-line);
    color: var(--primary);
    font-weight: 700;
    font-size: 14px;
    text-decoration: none;
    transition: background 0.15s ease, transform 0.15s ease;
  }
  .btn-site:hover {
    background: rgba(0, 229, 204, 0.2);
    transform: translateY(-1px);
    text-decoration: none;
  }
  .site-host {
    font-size: 13.5px;
    color: var(--dim);
    font-weight: 500;
  }
  .contact-row {
    font-size: 14px;
    color: #E2E8F0;
    background: var(--surface2);
    border: 1px solid var(--line);
    border-radius: 11px;
    padding: 9px 14px;
  }
  .contact-label {
    color: var(--dim);
    margin-right: 6px;
    font-weight: 600;
  }

  .faq-list { display: grid; gap: 10px; }
  .faq-item {
    border: 1px solid var(--line);
    border-radius: 14px;
    background: var(--surface2);
    padding: 15px 18px;
  }
  .faq-q { margin: 0 0 6px; font-size: 15px; font-weight: 700; color: #FFFFFF; }
  .faq-a { margin: 0; font-size: 14px; color: #CBD5E1; line-height: 1.62; }

  .genre-cards-3 {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(210px, 1fr));
    gap: 12px;
    margin-bottom: 18px;
  }
  .g-card {
    position: relative;
    overflow: hidden;
    border-radius: 16px;
    border: 1px solid var(--line);
    min-height: 92px;
    padding: 16px;
    display: flex;
    flex-direction: column;
    justify-content: flex-end;
    background: var(--surface2);
    text-decoration: none;
    transition: border-color 0.15s ease, transform 0.15s ease;
  }
  .g-card:hover { border-color: var(--primary-line); transform: translateY(-2px); text-decoration: none; }
  .g-card img {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    object-fit: cover;
    opacity: 0.42;
  }
  .g-card-mask {
    position: absolute;
    inset: 0;
    background: linear-gradient(180deg, rgba(5, 11, 24, 0.25) 0%, rgba(5, 11, 24, 0.92) 100%);
  }
  .g-card-body { position: relative; z-index: 2; }
  .g-card-title { font-size: 15.5px; font-weight: 800; color: #FFFFFF; display: block; }
  .g-card-sub { font-size: 12px; color: var(--primary); font-weight: 600; }

  .links-sub {
    font-size: 12px;
    text-transform: uppercase;
    letter-spacing: 0.06em;
    color: var(--dim);
    font-weight: 700;
    margin: 0 0 10px;
  }
  .links-row { display: flex; flex-wrap: wrap; gap: 10px; }
  .country-link {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    padding: 9px 15px;
    border-radius: 12px;
    background: var(--surface2);
    border: 1px solid var(--line);
    color: var(--text);
    font-size: 13.5px;
    font-weight: 600;
    text-decoration: none;
  }
  .country-link:hover { border-color: var(--primary-line); color: var(--primary); text-decoration: none; }

  footer { border-top: 1px solid var(--line); padding: 22px 0; font-size: 13px; color: var(--dim); }
  .footer-inner { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 12px; }

  @media (max-width: 640px) {
    .hero-card { padding: 22px 18px; min-height: 200px; }
    .hero-art { width: 100%; opacity: 0.38; }
    .hero-mask { background: linear-gradient(180deg, rgba(5, 11, 24, 0.78) 0%, rgba(5, 11, 24, 0.94) 100%); }
    section.block { padding: 18px 16px; }
    .cards-grid { grid-template-columns: 1fr; }
    .section-head { flex-direction: column; align-items: flex-start; gap: 4px; }
  }
`;

const METRIKA_HEAD = `
    <!-- Yandex.Metrika counter -->
    <script type="text/javascript">
        (function(m,e,t,r,i,k,a){
            m[i]=m[i]||function(){(m[i].a=m[i].a||[]).push(arguments)};
            m[i].l=1*new Date();
            for (var j = 0; j < document.scripts.length; j++) {if (document.scripts[j].src === r) { return; }}
            k=e.createElement(t),a=e.getElementsByTagName(t)[0],k.async=1,k.src=r,a.parentNode.insertBefore(k,a)
        })(window, document,'script','https://mc.yandex.ru/metrika/tag.js?id=114808337', 'ym');
        ym(114808337, 'init', {ssr:true, webvisor:true, clickmap:true, ecommerce:"dataLayer", referrer: document.referrer, url: location.href, accurateTrackBounce:true, trackLinks:true});
    </script>
    <!-- /Yandex.Metrika counter -->`;

const METRIKA_BODY = `<noscript><div><img src="https://mc.yandex.ru/watch/114808337" style="position:absolute; left:-9999px;" alt="" /></div></noscript>`;

function renderStationCardsGrid(stations) {
  return `<div class="cards-grid">
    ${stations
      .map((s) => {
        const displayTitle = cleanStationTitle(s.name);
        const cc = (s.countrycode || "").toLowerCase();
        const countryRu = texts.countries[cc]?.nameRu || s.country || "Мир";
        const tags = translateTags(s.tags);
        const bitrateLabel =
          Number(s.bitrate) > 0
            ? `${s.bitrate} kbps · ${(s.codec || "MP3").toUpperCase()}`
            : `${(s.codec || "MP3").toUpperCase()} · HTTPS`;
        const initials =
          displayTitle
            .replace(/[^A-Za-zА-Яа-я0-9]/g, "")
            .slice(0, 2)
            .toUpperCase() || "FM";
        const fav = isHttps(s.favicon) ? s.favicon.trim() : "";
        const logoHtml = fav
          ? `<img class="st-logo" src="${esc(fav)}" alt="${esc(displayTitle)}" loading="lazy" referrerpolicy="no-referrer" onerror="this.style.display='none';this.nextElementSibling.style.display='flex';" /><div class="st-fallback" style="display:none">${esc(initials)}</div>`
          : `<div class="st-fallback">${esc(initials)}</div>`;
        const pagePath = `/station/${stationSlugFor(s)}/`;
        const homepageUrl = isValidHttpUrl(s.homepage) ? s.homepage.trim() : "";
        const extIconHtml = homepageUrl
          ? `<a class="st-ext-link" href="${esc(homepageUrl)}" target="_blank" rel="noopener" title="Официальный сайт станции" aria-label="Официальный сайт ${esc(displayTitle)}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" width="14" height="14" aria-hidden="true"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></svg></a>`
          : "";

        return `<article class="st-card">
          <div>
            <div class="st-top">
              <div class="st-logo-wrap">${logoHtml}</div>
              <div class="st-title-col">
                <div class="st-title-row">
                  <h3 class="st-title"><a href="${esc(pagePath)}">${esc(displayTitle)}</a></h3>
                  ${extIconHtml}
                </div>
                <div class="st-country">${flagImg(cc, 18)} ${esc(countryRu)}</div>
              </div>
            </div>
            <div class="st-tags" style="margin-top:12px;">
              ${tags.map((t) => `<span class="tag-pill">${esc(t)}</span>`).join("")}
              <span class="tag-bitrate">${esc(bitrateLabel)}</span>
            </div>
          </div>
          <a class="btn-card-play" href="/?play=${encodeURIComponent(s.stationuuid)}">▶ Слушать</a>
        </article>`;
      })
      .join("\n    ")}
  </div>`;
}

function renderGenreCards3(genreSlugs) {
  return `<div class="genre-cards-3">
    ${genreSlugs
      .map((slug) => {
        const gInfo = texts.genres[slug];
        const meta = GENRE_META[slug];
        if (!gInfo || !meta) return "";
        return `<a class="g-card" href="/genre/${encodeURIComponent(slug)}/">
      <img src="${esc(meta.img)}" alt="${esc(gInfo.label)}" loading="lazy" />
      <div class="g-card-mask"></div>
      <div class="g-card-body">
        <span class="g-card-title">${esc(gInfo.label)}</span>
        <span class="g-card-sub">Слушать онлайн →</span>
      </div>
    </a>`;
      })
      .filter(Boolean)
      .join("\n    ")}
  </div>`;
}

function renderCountryLinksRow(countryCodes) {
  return `<div class="links-row">
        ${countryCodes
          .map((cc) => {
            const label = texts.countries[cc]?.nameRu || cc.toUpperCase();
            return `<a class="country-link" href="/country/${encodeURIComponent(cc)}/">${flagImg(cc)} ${esc(label)}</a>`;
          })
          .join("\n        ")}
      </div>`;
}

function renderFaqSection(faqItems) {
  return `<section class="block">
    <h2>Частые вопросы</h2>
    <div class="faq-list">
      ${faqItems
        .map(
          (f) => `<div class="faq-item">
        <h3 class="faq-q">${esc(f.q)}</h3>
        <p class="faq-a">${esc(f.a)}</p>
      </div>`
        )
        .join("\n      ")}
    </div>
  </section>`;
}

/* ── hreflang: карта русский URL ↔ английский URL (раздел /en/) ──
   Островок английских страниц ограничен: 6 стран + 8 жанров + главная.
   Для остальных страниц отдаём только hreflang="ru" и x-default,
   иначе Google получит пары с 404. */
const EN_COUNTRIES = ["us", "gb", "au", "ca", "nz", "ie"];
const EN_GENRES = ["jazz", "rock", "electronic", "lofi", "classical", "country", "indie", "oldies"];

function enUrlFor(canonical) {
  const p = String(canonical).replace(/^https:\/\/float-radio\.com/, "").replace(/\/$/, "");
  if (p === "") return "/en/";
  const m = p.match(/^\/(country|genre)\/([a-z-]+)$/);
  if (!m) return null;
  const list = m[1] === "country" ? EN_COUNTRIES : EN_GENRES;
  return list.includes(m[2]) ? `/en/${m[1]}/${m[2]}/` : null;
}

function hreflangBlock(canonical) {
  const self = String(canonical).replace(/\/$/, "") + "/";
  const en = enUrlFor(canonical);
  const lines = [`    <link rel="alternate" hreflang="ru" href="${esc(self)}" />`];
  if (en) {
    // Английский аналог существует: ru ↔ en, x-default ведёт на английскую версию.
    lines.push(`    <link rel="alternate" hreflang="en" href="${esc(SITE + en)}" />`);
    lines.push(`    <link rel="alternate" hreflang="x-default" href="${esc(SITE + en)}" />`);
  } else {
    // Английского аналога нет — не подставляем хаб, иначе Google получит
    // пару «немецкая страница ↔ английская главная» и проигнорирует разметку.
    lines.push(`    <link rel="alternate" hreflang="x-default" href="${esc(self)}" />`);
  }
  return lines.join("\n");
}

function langSwitchHtml(canonical) {
  const en = enUrlFor(canonical);
  // ?lang=ru фиксирует русский язык плеера, даже если гость раньше
  // переключался на английский — иначе кнопка ведёт «не туда, куда обещает».
  return `<div class="head-right"><a class="lang" href="${esc(en)}" hreflang="en" lang="en" title="Switch to English">EN</a><a class="btn-open" href="/?lang=ru">Открыть плеер</a></div>`;
}

function renderPage({ title, description, canonical, breadcrumbs, hero, mainHtml, jsonLdList, ogImage }) {
  const crumbsHtml = breadcrumbs
    .map((b, i) =>
      i === breadcrumbs.length - 1
        ? `<span class="cur">${esc(b.name)}</span>`
        : `<a href="${esc(b.path)}">${esc(b.name)}</a><span class="sep" aria-hidden="true">/</span>`
    )
    .join("\n          ");

  const jsonLdHtml = jsonLdList
    .map((obj) => `<script type="application/ld+json">${escJson(obj)}</script>`)
    .join("\n    ");

  return `<!doctype html>
<html lang="ru">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <meta name="theme-color" content="#050B18" />
    <title>${esc(title)}</title>
    <meta name="description" content="${esc(description)}" />
    <link rel="canonical" href="${esc(canonical)}" />
${hreflangBlock(canonical)}
    <meta property="og:type" content="website" />
    <meta property="og:locale" content="ru_RU" />
    <meta property="og:site_name" content="Float Radio" />
    <meta property="og:url" content="${esc(canonical)}" />
    <meta property="og:title" content="${esc(title)}" />
    <meta property="og:description" content="${esc(description)}" />
    <meta property="og:image" content="${esc(ogImage ? (ogImage.startsWith("http") ? ogImage : SITE + ogImage) : `${SITE}/og-image-v2.jpg`)}" />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="520" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="${esc(title)}" />
    <meta name="twitter:description" content="${esc(description)}" />
    <meta name="twitter:image" content="${esc(ogImage ? (ogImage.startsWith("http") ? ogImage : SITE + ogImage) : `${SITE}/og-image-v2.jpg`)}" />
    <!-- фиксируем язык плеера по адресу страницы, чтобы кнопка
         «Открыть плеер» открыла его на языке той страницы, откуда пришли -->
    <script>try{var m=location.pathname.indexOf("/en/")===0||location.pathname==="/en/"||location.pathname==="/en"?"en":"ru";localStorage.setItem("fr_lang",m)}catch(e){}</script>
    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
    <link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap" rel="stylesheet" />
    ${jsonLdHtml}
    <style>${SHARED_CSS}</style>${METRIKA_HEAD}
  </head>
  <body>
    ${METRIKA_BODY}
    <div class="ocean-bg">
      <header class="topbar">
        <div class="wrap topbar-inner">
          <a class="brand" href="/">
            <span class="brand-mark" aria-hidden="true">
              <img src="/logo-44.png" srcset="/logo-44@2x.png 2x, /logo-44@3x.png 3x" alt="" width="44" height="44" />
            </span>
            <span>Float <span class="brand-accent">Radio</span></span>
          </a>
          ${langSwitchHtml(canonical)}
        </div>
      </header>

      <main class="wrap">
        <nav class="breadcrumbs" aria-label="Хлебные крошки">
          ${crumbsHtml}
        </nav>

        <section class="hero-card">
          ${hero.image ? `<img class="hero-art" src="${esc(hero.image)}" alt="${esc(hero.h1)}" />` : ""}
          <div class="hero-mask"></div>
          <div class="hero-content">
            ${hero.eyebrow ? `<div class="eyebrow">${hero.eyebrow}</div>` : ""}
            <h1>${esc(hero.h1)}</h1>
            <p class="subtitle">${esc(hero.subtitle)}</p>
            ${hero.badges ? `<div class="hero-badges">${hero.badges.map((b) => `<span class="hero-badge">${esc(b)}</span>`).join("")}</div>` : ""}
            ${hero.actionsHtml || ""}
          </div>
        </section>

        ${mainHtml}
      </main>

      <footer>
        <div class="wrap footer-inner">
          <span>© Float Radio — Интернет-радио плавающим окном (HTTPS-потоки)</span>
          <span>
            <a href="/">Главная</a> ·
            <a href="/sitemap.xml">Карта сайта</a>
          </span>
        </div>
      </footer>
    </div>
  </body>
</html>
`;
}

function writeOut(relDir, html) {
  const dir = path.join("public", relDir);
  mkdirSync(dir, { recursive: true });
  writeFileSync(path.join(dir, "index.html"), html, "utf8");
}

const FORCE_COUNTRIES = [
  "by",
  "ec","uy","bo","hn","ke","do","fi","th","jp","lb","ng","dz",
  "py","ee","al","sk","md","lt","gt","tz","sv","zm","pa","ni",
  "my","ao","mw","ma","cy"
];

function getSitemapCountries() {
  let list = [];
  if (existsSync("public/sitemap.xml")) {
    const xml = readFileSync("public/sitemap.xml", "utf8");
    const matches = [...xml.matchAll(/\/country\/([a-z]{2})</g)].map((m) => m[1]);
    if (matches.length >= 20) list = [...new Set(matches)];
  }
  if (list.length === 0) {
    list = Object.keys(texts.countries);
  }
  for (const cc of FORCE_COUNTRIES) {
    if (!list.includes(cc)) list.push(cc);
  }
  return list;
}

function detectPrimaryGenre(station) {
  const rawTags = String(station.tags || "")
    .toLowerCase()
    .split(",")
    .map((t) => t.trim())
    .filter(Boolean);
  for (const slug of GENRE_SLUGS) {
    const cfg = GENRE_META[slug];
    if (rawTags.some((t) => cfg.exactTags.includes(t))) {
      return slug;
    }
  }
  for (const slug of GENRE_SLUGS) {
    if (rawTags.some((t) => t.includes(slug))) return slug;
  }
  return null;
}

function cleanCountryProseParagraphs(paragraphs) {
  return paragraphs.map((p) =>
    p.replace("В таблице ниже представлены самые популярные станции страны", "Выше собраны самые популярные станции страны")
  );
}

function buildStationProseAndFaq(station, primaryGenre, validCountries) {
  if (station.stationuuid === GROOVE_SALAD_UUID) {
    return {
      title: "SomaFM Groove Salad — слушать онлайн | Float Radio",
      description:
        "Слушайте SomaFM Groove Salad онлайн бесплатно в прямом эфире: эмбиент, даунтемпо и чилаут 128 кбит/с без рекламы в плавающем плеере Float Radio.",
      subtitle: "Легендарная калифорнийская волна эмбиента, даунтемпо и чилаута в прямом HTTPS-эфире.",
      prose: [
        "SomaFM Groove Salad — одна из самых знаменитых и любимых некоммерческих интернет-радиостанций мира, вещающая из Сан-Франциско с 2000 года. В её круглосуточном эфире органично сплетаются мягкие эмбиент-грувы, даунтемпо, атмосферный трип-хоп и утончённый чилаут без коммерческой рекламы и навязчивых голосовых вставок.",
        "Музыкальную программу вручную курирует основатель SomaFM Расти Ходж: каждый трек выверен по динамике, чтобы сохранять уютный и сбалансированный темп. Станция стала культовым саундтреком для программирования, дизайна, чтения, вечернего отдыха и спокойных ночных поездок по городу.",
        "На Float Radio поток SomaFM Groove Salad работает по защищённому протоколу HTTPS в стабильном качестве 128 кбит/с (MP3) с мгновенным отображением названия текущего трека и исполнителя. Нажмите кнопку «Слушать онлайн» выше, чтобы запустить эфир в плеере или закрепить его в компактном плавающем окне поверх любых открытых приложений и вкладок.",
      ],
      faq: [
        {
          q: "Какая музыка играет на SomaFM Groove Salad?",
          a: "В ротации звучит гармоничный микс из даунтемпо, эмбиента, мягкого электро-грува и чилаута, идеально подходящий для концентрации и релаксации.",
        },
        {
          q: "Есть ли реклама на SomaFM Groove Salad?",
          a: "Нет, это независимая слушательская радиостанция без коммерческих рекламных блоков — в эфире звучит почти непрерывный музыкальный поток.",
        },
        {
          q: "Как открыть SomaFM Groove Salad в плавающем окне поверх экрана?",
          a: "Нажмите кнопку «Слушать онлайн», а затем в шапке веб-плеера Float Radio выберите режим «В окно» или «Пузырь».",
        },
      ],
    };
  }

  const displayTitle = cleanStationTitle(station.name);
  const cc = (station.countrycode || "").toLowerCase();
  const cInfo = texts.countries[cc];
  const countryName = cInfo?.nameRu || station.country || "Мир";
  const countryGen = cInfo?.genitive || countryName;
  const gInfo = primaryGenre ? texts.genres[primaryGenre] : null;
  const tagsRu = translateTags(station.tags);
  const tagsPhrase = tagsRu.length > 0 ? tagsRu.join(", ").toLowerCase() : gInfo ? gInfo.label.toLowerCase() : "разнообразная музыка и авторские программы";
  const bitrateNum = Number(station.bitrate) > 0 ? Number(station.bitrate) : 128;
  const codecUpper = (station.codec || "MP3").toUpperCase();
  const hasCountryPage = validCountries.includes(cc);
  const votesCount = Number(station.votes) > 0 ? Number(station.votes) : null;

  const title = `${displayTitle} — слушать онлайн | Float Radio`;
  const description = `Слушайте ${displayTitle} (${countryName}) онлайн бесплатно: ${tagsPhrase}, ${bitrateNum} кбит/с ${codecUpper} через HTTPS без рекламы и регистрации в Float Radio.`;
  const subtitle = gInfo
    ? `Популярная радиостанция (${countryName}) в направлении ${gInfo.label.toLowerCase()} в прямом HTTPS-эфире.`
    : `Популярная радиостанция из ${countryGen} в прямом круглосуточном HTTPS-эфире.`;

  const p1 = `${displayTitle} — одна из самых востребованных онлайн-радиостанций из ${countryGen}, объединяющая тысячи постоянных слушателей по всему миру${votesCount ? ` и входящая в мировой топ по пользовательскому рейтингу (${votesCount.toLocaleString("ru-RU")} голосов)` : ""}. В круглосуточной программе канала преобладают направления: ${tagsPhrase}, отобранные музыкальными редакторами в живом ритме эфира.`;
  const p2 = `Аудиопоток ${displayTitle} транслируется через защищённый протокол HTTPS в формате ${codecUpper} со скоростью ${bitrateNum} кбит/с. Благодаря этому трансляция мгновенно запускается прямо в окне браузера на компьютере, планшете и смартфоне без установки сторонних приложений, flash-плагинов и утомительной регистрации.`;
  const p3 = `В веб-плеере Float Radio во время прослушивания ${displayTitle} доступны автоматическое отображение названия текущего трека (при поддержке метаданных со стороны вещателя), живой визуализатор звуковой волны, таймер сна и добавление канала в персональное избранное. Вы также можете переключиться в режим плавающего мини-окна поверх рабочих вкладок${hasCountryPage ? ` или открыть подборку других популярных станций ${countryGen}` : ""}.`;

  const faq = [
    {
      q: `Что звучит в эфире радиостанции ${displayTitle}?`,
      a: `Основную часть программы ${displayTitle} составляют подборки в стиле ${tagsPhrase}, выходящие в прямом круглосуточном эфире${hasCountryPage ? ` из ${countryGen}` : ""}.`,
    },
    {
      q: `В каком качестве работает поток ${displayTitle}?`,
      a: `На Float Radio используется проверенный HTTPS-поток ${codecUpper} со стабильным битрейтом ${bitrateNum} кбит/с, который уверенно воспроизводится в любом современном браузере.`,
    },
    {
      q: `Как запустить ${displayTitle} в фоновом или плавающем режиме?`,
      a: `Нажмите кнопку «Слушать онлайн» на этой странице — откроется плеер Float Radio, где одним кликом можно включить компактный режим «В окно» или «Пузырь».`,
    },
  ];

  return { title, description, subtitle, prose: [p1, p2, p3], faq };
}

// ---------------------------------------------------------------------------
// Сбор данных из Radio Browser API с сохранением в seo/stations.json
// ---------------------------------------------------------------------------
async function collectAllData(countryCodes, opts = {}) {
  const { forceRefresh = false, onlyCountries = null } = opts;
  let cached = null;
  if (existsSync(CACHE_PATH)) {
    try {
      cached = JSON.parse(readFileSync(CACHE_PATH, "utf8"));
    } catch {
      cached = null;
    }
  }

  // 1. Загружаем станции по жанрам (из кэша, если уже сохранены)
  const genrePools = { ...(cached?.genres || {}) };
  if (!onlyCountries) {
    await runPool(GENRE_SLUGS, 8, async (slug) => {
      if (!forceRefresh && Array.isArray(genrePools[slug]) && genrePools[slug].length > 0) {
        return;
      }
      const cfg = GENRE_META[slug];
      try {
        const lists = await Promise.all(
          cfg.apiTags.map((tag) =>
            apiGet(`/stations/bytag/${encodeURIComponent(tag)}?hidebroken=true&order=votes&reverse=true&limit=40`)
          )
        );
        const merged = lists
          .flat()
          .filter((s) => isHttps(s.url_resolved) && hasExactTag(s, cfg.exactTags) && !isSpamStation(s));
        genrePools[slug] = merged;
      } catch {
        genrePools[slug] = cached?.genres?.[slug] || [];
      }
    });
  }

  // 2. Загружаем станции по странам (в пакетном режиме — только указанные, в обычном — недостающие или --refresh)
  const countryPools = { ...(cached?.countries || {}) };
  const targetCountryFetch = onlyCountries
    ? onlyCountries
    : countryCodes.filter((cc) => forceRefresh || !Array.isArray(countryPools[cc]) || countryPools[cc].length === 0);

  if (targetCountryFetch.length > 0) {
    await runPool(targetCountryFetch, 5, async (cc) => {
      try {
        const raw = await apiGet(
          `/stations/bycountrycodeexact/${cc.toUpperCase()}?hidebroken=true&order=votes&reverse=true&limit=45`
        );
        countryPools[cc] = raw
          .filter((s) => isHttps(s.url_resolved) && !isSpamStation(s))
          .sort((a, b) => (Number(b.bitrate) > 0 ? 1 : 0) - (Number(a.bitrate) > 0 ? 1 : 0) || (b.votes || 0) - (a.votes || 0));
      } catch {
        countryPools[cc] = cached?.countries?.[cc] || [];
      }
    });
  }

  // 3. Загружаем топ-станций по голосам для топ-100 страниц станций (из кэша, если уже сохранены)
  let top100Stations = Array.isArray(cached?.topStations) ? cached.topStations : [];
  if (!onlyCountries && (forceRefresh || top100Stations.length < 50)) {
    let topVoteRaw = [];
    try {
      const [rawVotes, grooveRes] = await Promise.all([
        apiGet("/stations/topvote/300?hidebroken=true"),
        apiGet(`/stations/byuuid/${GROOVE_SALAD_UUID}`),
      ]);
      topVoteRaw = [...(grooveRes || []), ...(rawVotes || [])];
    } catch {
      topVoteRaw = cached?.topVote || [];
    }

    const allCollected = [
      ...topVoteRaw,
      ...Object.values(genrePools).flat(),
      ...Object.values(countryPools).flat(),
    ]
      .filter((s) => s && isHttps(s.url_resolved) && !isSpamStation(s))
      .sort((a, b) => Number(b.votes || 0) - Number(a.votes || 0));

    const grooveStation =
      allCollected.find((s) => s.stationuuid === GROOVE_SALAD_UUID) || {
        stationuuid: GROOVE_SALAD_UUID,
        name: "SomaFM Groove Salad (128k MP3)",
        url_resolved: "https://ice5.somafm.com/groovesalad-128-mp3",
        homepage: "https://somafm.com/groovesalad/",
        language: "english",
        favicon: "https://somafm.com/img3/groovesalad-400.jpg",
        tags: "ambient,chillout,downtempo,groove,lounge",
        countrycode: "US",
        bitrate: 128,
        codec: "MP3",
        votes: 980,
        clickcount: 4500,
      };

    top100Stations = dedupeStations([grooveStation, ...allCollected], 100);
  }

  // Сохраняем компактный кэш в seo/stations.json
  try {
    const compactGenreCache = { ...(cached?.genres || {}) };
    for (const slug of GENRE_SLUGS) {
      if (genrePools[slug]) compactGenreCache[slug] = genrePools[slug].slice(0, 20);
    }
    const compactCountryCache = { ...(cached?.countries || {}) };
    for (const cc of new Set([...countryCodes, ...(onlyCountries || [])])) {
      if (countryPools[cc]) compactCountryCache[cc] = countryPools[cc].slice(0, 20);
    }
    writeFileSync(
      CACHE_PATH,
      JSON.stringify({
        updatedAt: new Date().toISOString(),
        genres: compactGenreCache,
        countries: compactCountryCache,
        topStations: top100Stations,
      }),
      "utf8"
    );
  } catch (err) {
    console.warn("Warn: failed to write cache", err.message);
  }

  return { genrePools, countryPools, top100Stations };
}

// ---------------------------------------------------------------------------
// Основная генерация всех страниц
// ---------------------------------------------------------------------------
async function main() {
  const args = process.argv.slice(2);
  const forceRefresh = args.includes("--refresh");
  const listCountriesOnly = args.includes("--list-countries");
  const onlyArg = args.find((a) => a.startsWith("--only-countries="));
  const onlyCountries = onlyArg
    ? onlyArg.slice("--only-countries=".length).split(",").map((s) => s.trim().toLowerCase()).filter(Boolean)
    : null;

  const countryCodes = getSitemapCountries();
  if (listCountriesOnly) {
    console.log(JSON.stringify({ count: countryCodes.length, countryCodes }));
    return;
  }

  const { genrePools, countryPools, top100Stations } = await collectAllData(countryCodes, {
    forceRefresh,
    onlyCountries,
  });

  if (!onlyCountries) {
    // Очищаем старые папки в public/genre, public/country, public/station только при полной пересборке
    for (const sub of ["genre", "country", "station"]) {
      const target = path.join("public", sub);
      if (existsSync(target)) {
        for (const entry of readdirSync(target)) {
          rmSync(path.join(target, entry), { recursive: true, force: true });
        }
      } else {
        mkdirSync(target, { recursive: true });
      }
    }
  }

  // 1. Генерируем 24 страницы жанров (пропускаем в режиме --only-countries)
  let genreCount = 0;
  for (const slug of (onlyCountries ? [] : GENRE_SLUGS)) {
    const gInfo = texts.genres[slug];
    const cfg = GENRE_META[slug];
    const curated = CURATED_BY_GENRE[slug] || [];
    const candidates = genrePools[slug] || [];
    const top10 = dedupeStations([...curated.slice(0, 2), ...candidates, ...curated], 10);

    // canonical со слэшем: Cloudflare Pages отдаёт /genre/jazz → 308 → /genre/jazz/,
    // и canonical без слэша указывал бы на редирект (для Google это ошибка).
    const canonical = `${SITE}/genre/${encodeURIComponent(slug)}/`;
    const title = `${gInfo.title} — слушать бесплатно | Float Radio`;
    const relatedCountries = cfg.relatedCountries.filter((c) => countryCodes.includes(c));
    const finalCountries = relatedCountries.length === 3 ? relatedCountries : countryCodes.slice(0, 3);

    const mainHtml = `
    <div class="section-head">
      <h2>Топ-10 станций · ${esc(gInfo.label)}</h2>
      <span class="section-hint">Проверенные HTTPS-потоки · Клик запускает плеер</span>
    </div>
    ${renderStationCardsGrid(top10)}

    <section class="block prose">
      <h2>О жанре «${esc(gInfo.label)}»</h2>
      ${gInfo.paragraphs.map((p) => `<p>${esc(p)}</p>`).join("\n      ")}
    </section>

    ${renderFaqSection(gInfo.faq)}

    <section class="block">
      <h2>Другие жанры</h2>
      ${renderGenreCards3(cfg.relatedGenres)}
      <p class="links-sub">Радио по странам</p>
      ${renderCountryLinksRow(finalCountries)}
    </section>
  `;

    const html = renderPage({
      title,
      description: gInfo.description,
      canonical,
      breadcrumbs: [
        { name: "Главная", path: "/" },
        { name: "Жанры", path: "/#genres" },
        { name: gInfo.label, path: `/genre/${encodeURIComponent(slug)}/` },
      ],
      hero: {
        eyebrow: `Жанр · ${gInfo.label}`,
        h1: gInfo.title,
        subtitle: cfg.subtitle,
        image: cfg.img,
        badges: [`${top10.length} проверенных станций`, "128–320 кбит/с HTTPS", "Без регистрации"],
      },
      mainHtml,
      jsonLdList: [
        {
          "@context": "https://schema.org",
          "@type": "BreadcrumbList",
          itemListElement: [
            { "@type": "ListItem", position: 1, name: "Главная", item: `${SITE}/` },
            { "@type": "ListItem", position: 2, name: "Жанры", item: `${SITE}/#genres` },
            { "@type": "ListItem", position: 3, name: gInfo.label, item: canonical },
          ],
        },
        {
          "@context": "https://schema.org",
          "@type": "FAQPage",
          mainEntity: gInfo.faq.map((f) => ({
            "@type": "Question",
            name: f.q,
            acceptedAnswer: { "@type": "Answer", text: f.a },
          })),
        },
      ],
    });

    writeOut(path.join("genre", slug), html);
    genreCount++;
  }

  // 2. Генерируем страницы стран
  let countryCount = 0;
  const zeroStationCountries = [];
  const batchCountryStats = [];
  const ruRegionNames = new Intl.DisplayNames(["ru"], { type: "region" });
  const targetCountriesToRender = onlyCountries || countryCodes;
  for (const cc of targetCountriesToRender) {
    let cInfo = texts.countries[cc];
    if (!cInfo) {
      const displayRu = ruRegionNames.of(cc.toUpperCase()) || cc.toUpperCase();
      cInfo = {
        nameRu: displayRu,
        genitive: displayRu,
        description: `Радио ${displayRu} онлайн бесплатно: популярные музыкальные и новостные FM-станции по HTTPS на Float Radio.`,
        paragraphs: [
          `В этом разделе собраны популярные онлайн-радиостанции страны ${displayRu} с надёжным HTTPS-вещанием, доступные бесплатно из любой точки мира.`,
          `В эфире звучат национальные хиты, классика и современная поп-музыка, рок, джаз, локальный фолк и актуальные новостные выпуски. Ведущие станции транслируются круглосуточно с высоким битрейтом без навязчивой настройки.`,
          `Включайте радио ${displayRu} в браузере на компьютере или смартфоне одним кликом: добавляйте волны в избранное, отслеживайте названия треков и закрепляйте плеер Float Radio в плавающем окне.`
        ],
        faq: [
          {
            q: `Какие радиостанции ${displayRu} доступны онлайн?`,
            a: `На странице собраны самые популярные HTTPS-потоки страны ${displayRu} с музыкальными, культурными и информационными программами.`,
          },
          {
            q: "Нужно ли устанавливать приложение для прослушивания?",
            a: "Нет, все трансляции воспроизводятся прямо в браузере без регистрации и установки дополнительных программ.",
          },
          {
            q: "Как открыть станцию в плавающем окне?",
            a: "Нажмите кнопку «Слушать» на карточке станции, затем выберите режим «В окно» или «Пузырь» в плеере Float Radio.",
          },
        ],
      };
    }

    const pool = countryPools[cc] || [];
    const top10 = dedupeStations(pool, 10);
    if (top10.length === 0) zeroStationCountries.push(cc);
    batchCountryStats.push(`${cc}:${top10.length}`);
    const canonical = `${SITE}/country/${cc}/`;
    const title = `Радио ${cInfo.genitive} онлайн — слушать бесплатно | Float Radio`;
    const flag = getFlag(cc);

    // Тематическая обложка страны: public/country-covers/{cc}.jpg
    // Если файла нет — откат на общий hero.
    const coverPath = `public/country-covers/${cc}.jpg`;
    const countryCover = existsSync(coverPath)
      ? `/country-covers/${cc}.jpg`
      : DEFAULT_HERO;

    const neighbors = (COUNTRY_NEIGHBORS[cc] || ["us", "de", "gb", "fr"])
      .filter((n) => n !== cc && countryCodes.includes(n))
      .slice(0, 3);
    while (neighbors.length < 3) {
      const fallbackCc = countryCodes.find((x) => x !== cc && !neighbors.includes(x));
      if (!fallbackCc) break;
      neighbors.push(fallbackCc);
    }

    const topGenres = COUNTRY_TOP_GENRES[cc] || ["pop", "rock", "electronic"];
    const stationPreviewNames = top10
      .slice(0, 3)
      .map((s) => cleanStationTitle(s.name))
      .join(", ");
    const subtitle = stationPreviewNames
      ? `Ведущие радиостанции ${cInfo.genitive}, включая ${stationPreviewNames}, в прямом HTTPS-эфире без рекламы.`
      : `Лучшие FM и онлайн-радиостанции ${cInfo.genitive} в прямом эфире на Float Radio.`;

    const paragraphs = cleanCountryProseParagraphs(cInfo.paragraphs);

    const mainHtml = `
    <div class="section-head">
      <h2>Топ-${top10.length} радиостанций ${esc(cInfo.genitive)}</h2>
      <span class="section-hint">Лучшие FM и онлайн-потоки ${esc(cInfo.genitive)} по HTTPS</span>
    </div>
    ${renderStationCardsGrid(top10)}

    <section class="block prose">
      <h2>Радиовещание ${esc(cInfo.genitive)}</h2>
      ${paragraphs.map((p) => `<p>${esc(p)}</p>`).join("\n      ")}
    </section>

    ${renderFaqSection(cInfo.faq)}

    <section class="block">
      <h2>Популярные жанры</h2>
      ${renderGenreCards3(topGenres)}
      <p class="links-sub">Другие страны</p>
      ${renderCountryLinksRow(neighbors)}
    </section>
  `;

    const html = renderPage({
      title,
      description: cInfo.description,
      canonical,
      breadcrumbs: [
        { name: "Главная", path: "/" },
        { name: "Страны", path: "/#countries" },
        { name: cInfo.nameRu, path: `/country/${cc}/` },
      ],
      hero: {
        eyebrow: `${flagImg(cc)} ${esc(cInfo.nameRu)} · Топ-${top10.length} эфира`,
        h1: `Радио ${cInfo.genitive} онлайн`,
        subtitle,
        image: countryCover,
        badges: [`${top10.length} лучших станций`, "Высокий битрейт HTTPS", "Плавающее окно"],
      },
      ogImage: countryCover === DEFAULT_HERO ? undefined : countryCover,
      mainHtml,
      jsonLdList: [
        {
          "@context": "https://schema.org",
          "@type": "BreadcrumbList",
          itemListElement: [
            { "@type": "ListItem", position: 1, name: "Главная", item: `${SITE}/` },
            { "@type": "ListItem", position: 2, name: "Страны", item: `${SITE}/#countries` },
            { "@type": "ListItem", position: 3, name: cInfo.nameRu, item: canonical },
          ],
        },
        {
          "@context": "https://schema.org",
          "@type": "FAQPage",
          mainEntity: cInfo.faq.map((f) => ({
            "@type": "Question",
            name: f.q,
            acceptedAnswer: { "@type": "Answer", text: f.a },
          })),
        },
      ],
    });

    writeOut(path.join("country", cc), html);
    countryCount++;
  }

  if (zeroStationCountries.length > 0) {
    console.warn(`Countries with 0 stations: ${zeroStationCountries.join(", ")}`);
  }
  if (onlyCountries) {
    console.log(`Batch generated countries (${countryCount}): ${batchCountryStats.join(", ")}`);
    return;
  }

  // 3. Генерируем 100 страниц популярных станций (по голосам, только HTTPS)
  let stationCount = 0;
  for (const station of top100Stations) {
    const slug = stationSlugFor(station);
    const displayTitle = cleanStationTitle(station.name);
    const cc = (station.countrycode || "").toLowerCase();
    const cInfo = texts.countries[cc];
    const countryName = cInfo?.nameRu || station.country || "Мир";
    const countryGen = cInfo?.genitive || countryName;
    const flag = getFlag(cc);
    const hasCountryPage = countryCodes.includes(cc);

    const primaryGenre = detectPrimaryGenre(station);
    const gInfo = primaryGenre ? texts.genres[primaryGenre] : null;
    const gMeta = primaryGenre ? GENRE_META[primaryGenre] : null;
    const heroImage = gMeta?.img || "/seo-assets/hero-radio.jpg";

    const content = buildStationProseAndFaq(station, primaryGenre, countryCodes);
    const canonical = `${SITE}/station/${slug}/`;

    // Подбираем 10 похожих станций: сначала из топ-100 того же жанра/страны (со статическими страницами), затем из пулов
    const sameGenreTop100 = primaryGenre
      ? top100Stations.filter((s) => s.stationuuid !== station.stationuuid && detectPrimaryGenre(s) === primaryGenre)
      : [];
    const sameCountryTop100 = hasCountryPage
      ? top100Stations.filter((s) => s.stationuuid !== station.stationuuid && (s.countrycode || "").toLowerCase() === cc)
      : [];
    const rawPool = [
      ...sameGenreTop100,
      ...sameCountryTop100,
      ...(primaryGenre ? genrePools[primaryGenre] || [] : []),
      ...(hasCountryPage ? countryPools[cc] || [] : []),
      ...top100Stations,
    ].filter((s) => s.stationuuid !== station.stationuuid);
    const relatedTop10 = dedupeStations(rawPool, 10);

    const bitrateVal = Number(station.bitrate) > 0 ? Number(station.bitrate) : 0;
    const bitrateNum = bitrateVal > 0 ? bitrateVal : 128;
    const codecRaw = String(station.codec || "").trim().toUpperCase();
    const codecUpper = codecRaw || "MP3";
    const tagsRu = translateTags(station.tags, 6);
    const tagsBadge = tagsRu.slice(0, 2).join(" · ") || gInfo?.label || "Прямой эфир";
    const languageRu = formatLanguageRu(station.language);

    const specItems = [];
    if (countryName) {
      specItems.push({
        label: "Страна",
        html: hasCountryPage
          ? `<a href="/country/${encodeURIComponent(cc)}/">${flag} ${esc(countryName)}</a>`
          : `${flag} ${esc(countryName)}`,
      });
    }
    if (languageRu) {
      specItems.push({ label: "Язык", html: esc(languageRu) });
    }
    if (tagsRu.length > 0) {
      specItems.push({ label: "Теги", html: esc(tagsRu.join(", ")) });
    }
    if (bitrateVal > 0) {
      specItems.push({ label: "Битрейт", html: `${bitrateVal} кбит/с` });
    }
    if (codecRaw) {
      specItems.push({ label: "Кодек", html: esc(codecRaw) });
    }

    const specsBlockHtml =
      specItems.length > 0
        ? `<section class="block">
      <h2>Характеристики станции</h2>
      <div class="specs-grid">
        ${specItems
          .map(
            (item) => `<div class="spec-item">
          <div class="spec-label">${esc(item.label)}</div>
          <div class="spec-val">${item.html}</div>
        </div>`
          )
          .join("\n        ")}
      </div>
    </section>`
        : "";

    const homepageUrl = isValidHttpUrl(station.homepage) ? station.homepage.trim() : "";
    const rawEmail =
      typeof station.email === "string" && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(station.email.trim())
        ? station.email.trim()
        : "";
    const rawPhone =
      typeof station.phone === "string" && station.phone.trim().length >= 5
        ? station.phone.trim()
        : "";
    const hasContactsBlock = Boolean(homepageUrl || rawEmail || rawPhone);

    const contactsBlockHtml = hasContactsBlock
      ? `<section class="block contacts-block">
      <h2>Официальный сайт и контакты</h2>
      <div class="contacts-inner">
        ${
          homepageUrl
            ? `<a class="btn-site" href="${esc(homepageUrl)}" target="_blank" rel="noopener">Перейти на сайт станции <span aria-hidden="true">↗</span></a><span class="site-host">${esc(formatHostname(homepageUrl))}</span>`
            : ""
        }
        ${rawEmail ? `<div class="contact-row"><span class="contact-label">Email:</span><a href="mailto:${esc(rawEmail)}">${esc(rawEmail)}</a></div>` : ""}
        ${rawPhone ? `<div class="contact-row"><span class="contact-label">Телефон:</span><span>${esc(rawPhone)}</span></div>` : ""}
      </div>
    </section>`
      : "";

    const relatedGenres3 = gMeta ? gMeta.relatedGenres : ["chillout", "pop", "rock"];
    const bottomCountries3 = [
      ...(hasCountryPage ? [cc] : []),
      ...countryCodes.filter((x) => x !== cc),
    ].slice(0, 3);

    const actionsHtml = `<div class="hero-actions">
        <a class="btn-play-hero" href="/?play=${encodeURIComponent(station.stationuuid)}">▶ Слушать онлайн</a>
        ${gInfo ? `<a class="btn-secondary" href="/genre/${encodeURIComponent(primaryGenre)}/">Жанр: ${esc(gInfo.label)}</a>` : ""}
        ${hasCountryPage ? `<a class="btn-secondary" href="/country/${encodeURIComponent(cc)}/">${flag} Радио ${esc(countryGen)}</a>` : ""}
      </div>`;

    const mainHtml = `
    <section class="block prose">
      <h2>О радиостанции ${esc(displayTitle)}</h2>
      ${content.prose.map((p) => `<p>${esc(p)}</p>`).join("\n      ")}
    </section>

    ${specsBlockHtml}

    ${contactsBlockHtml}

    <div class="section-head">
      <h2>Похожие радиостанции${gInfo ? ` (${esc(gInfo.label)})` : ""}</h2>
      <span class="section-hint">Топ-10 проверенных HTTPS-волн в похожем настроении</span>
    </div>
    ${renderStationCardsGrid(relatedTop10)}

    ${renderFaqSection(content.faq)}

    <section class="block">
      <h2>Другие жанры и страны</h2>
      ${renderGenreCards3(relatedGenres3)}
      <p class="links-sub">Радио по странам</p>
      ${renderCountryLinksRow(bottomCountries3)}
    </section>
  `;

    const breadcrumbs = [
      { name: "Главная", path: "/" },
      gInfo
        ? { name: gInfo.label, path: `/genre/${encodeURIComponent(primaryGenre)}/` }
        : hasCountryPage
          ? { name: countryName, path: `/country/${cc}/` }
          : { name: "Станции", path: "/#stations" },
      { name: displayTitle, path: `/station/${slug}/` },
    ];

    const breadcrumbLd = [
      { "@type": "ListItem", position: 1, name: "Главная", item: `${SITE}/` },
      gInfo
        ? { "@type": "ListItem", position: 2, name: gInfo.label, item: `${SITE}/genre/${encodeURIComponent(primaryGenre)}` }
        : hasCountryPage
          ? { "@type": "ListItem", position: 2, name: countryName, item: `${SITE}/country/${cc}` }
          : { "@type": "ListItem", position: 2, name: "Станции", item: `${SITE}/` },
      { "@type": "ListItem", position: 3, name: displayTitle, item: canonical },
    ];

    const radioStationLd = {
      "@context": "https://schema.org",
      "@type": "RadioStation",
      name: displayTitle,
      url: canonical,
      genre: tagsRu.join(", ") || gInfo?.label || "Radio",
      areaServed: countryName,
      ...(homepageUrl ? { sameAs: homepageUrl } : {}),
      potentialAction: {
        "@type": "ListenAction",
        target: `${SITE}/?play=${station.stationuuid}`,
      },
    };

    const html = renderPage({
      title: content.title,
      description: content.description,
      canonical,
      breadcrumbs,
      hero: {
        eyebrow: `${flagImg(cc)} ${esc(countryName)} · ${bitrateNum} кбит/с HTTPS`,
        h1: `${displayTitle} — слушать онлайн`,
        subtitle: content.subtitle,
        image: heroImage,
        badges: [`${codecUpper} · ${bitrateNum} кбит/с HTTPS`, tagsBadge, "Плавающее окно"],
        actionsHtml,
      },
      mainHtml,
      jsonLdList: [
        {
          "@context": "https://schema.org",
          "@type": "BreadcrumbList",
          itemListElement: breadcrumbLd,
        },
        radioStationLd,
        {
          "@context": "https://schema.org",
          "@type": "FAQPage",
          mainEntity: content.faq.map((f) => ({
            "@type": "Question",
            name: f.q,
            acceptedAnswer: { "@type": "Answer", text: f.a },
          })),
        },
      ],
    });

    writeOut(path.join("station", slug), html);
    stationCount++;
  }

  console.log(`Generated SEO pages: genres=${genreCount}, countries=${countryCount}, stations=${stationCount}`);
}

await main();
