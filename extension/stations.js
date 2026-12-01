(function (global) {
  const BUILTIN_STATIONS = [
    {
      id: 'somafm-groovesalad',
      name: 'SomaFM Groove Salad',
      url: 'https://ice5.somafm.com/groovesalad-128-mp3',
      genre: 'Эмбиент, Даунтемпо, Чиллаут',
      country: 'US',
      countryName: 'США',
      favicon: 'https://somafm.com/img/groovesalad120.png',
      bitrate: 128,
      codec: 'MP3'
    },
    {
      id: 'somafm-dronezone',
      name: 'SomaFM Drone Zone',
      url: 'https://ice5.somafm.com/dronezone-128-mp3',
      genre: 'Эмбиент, Спейс-музыка',
      country: 'US',
      countryName: 'США',
      favicon: 'https://somafm.com/img/dronezone120.jpg',
      bitrate: 128,
      codec: 'MP3'
    },
    {
      id: 'somafm-secretagent',
      name: 'SomaFM Secret Agent',
      url: 'https://ice5.somafm.com/secretagent-128-mp3',
      genre: 'Лаунж, Шпионский джаз',
      country: 'US',
      countryName: 'США',
      favicon: 'https://somafm.com/img/secretagent120.jpg',
      bitrate: 128,
      codec: 'MP3'
    },
    {
      id: 'somafm-defcon',
      name: 'SomaFM DEF CON Radio',
      url: 'https://ice5.somafm.com/defcon-128-mp3',
      genre: 'Электроника, IDM',
      country: 'US',
      countryName: 'США',
      favicon: 'https://somafm.com/img/defcon120.png',
      bitrate: 128,
      codec: 'MP3'
    },
    {
      id: 'radioparadise-main',
      name: 'Radio Paradise (Main Mix)',
      url: 'https://stream.radioparadise.com/mp3-320',
      genre: 'Эклектика, Рок, Акустика',
      country: 'US',
      countryName: 'США',
      favicon: 'https://radioparadise.com/graphics/rp_logo_300.png',
      bitrate: 320,
      codec: 'MP3'
    },
    {
      id: 'radioparadise-mellow',
      name: 'Radio Paradise (Mellow Mix)',
      url: 'https://stream.radioparadise.com/mellow-320',
      genre: 'Акустика, Чиллаут',
      country: 'US',
      countryName: 'США',
      favicon: 'https://radioparadise.com/graphics/rp_logo_300.png',
      bitrate: 320,
      codec: 'MP3'
    },
    {
      id: 'swiss-jazz',
      name: 'Radio Swiss Jazz',
      url: 'https://stream.srg-ssr.ch/m/rsj/mp3_128',
      genre: 'Джаз, Свинг, Блюз',
      country: 'CH',
      countryName: 'Швейцария',
      favicon: 'https://www.radioswissjazz.ch/static/img/meta/rsj_social_share_1200x630.png',
      bitrate: 128,
      codec: 'MP3'
    },
    {
      id: 'swiss-classic',
      name: 'Radio Swiss Classic',
      url: 'https://stream.srg-ssr.ch/m/rsc_de/mp3_128',
      genre: 'Классика, Симфоническая',
      country: 'CH',
      countryName: 'Швейцария',
      favicon: 'https://www.radioswissclassic.ch/static/img/meta/rsc_social_share_1200x630.png',
      bitrate: 128,
      codec: 'MP3'
    },
    {
      id: 'fip-paris',
      name: 'FIP (Radio France)',
      url: 'https://icecast.radiofrance.fr/fip-midfi.mp3',
      genre: 'Эклектика, Джаз, Мировая',
      country: 'FR',
      countryName: 'Франция',
      favicon: 'https://www.radiofrance.fr/sites/default/files/styles/square_600/public/2022-03/fip-carre.png',
      bitrate: 128,
      codec: 'MP3'
    },
    {
      id: 'fip-jazz',
      name: 'FIP Jazz',
      url: 'https://icecast.radiofrance.fr/fipjazz-midfi.mp3',
      genre: 'Джаз, Фьюжн',
      country: 'FR',
      countryName: 'Франция',
      favicon: 'https://www.radiofrance.fr/sites/default/files/styles/square_600/public/2022-03/fip-carre.png',
      bitrate: 128,
      codec: 'MP3'
    },
    {
      id: 'nightride-fm',
      name: 'Nightride FM Synthwave',
      url: 'https://stream.nightride.fm/nightride.mp3',
      genre: 'Синтвейв, Ретровейв',
      country: 'FI',
      countryName: 'Финляндия',
      favicon: 'https://nightride.fm/assets/img/logo.png',
      bitrate: 128,
      codec: 'MP3'
    },
    {
      id: 'chillsky',
      name: 'Chillsky Lofi Radio',
      url: 'https://stream.zeno.fm/f3wvbbqmdg8uv',
      genre: 'Lo-Fi, Чилл-хоп',
      country: 'JP',
      countryName: 'Япония',
      favicon: '',
      bitrate: 128,
      codec: 'MP3'
    },
    {
      id: 'kexp-seattle',
      name: 'KEXP 90.3 FM Seattle',
      url: 'https://kexp-mp3-128.streamguys1.com/kexp128.mp3',
      genre: 'Инди, Альтернатива',
      country: 'US',
      countryName: 'США',
      favicon: '',
      bitrate: 128,
      codec: 'MP3'
    }
  ];

  const API_MIRRORS = [
    'https://de1.api.radio-browser.info',
    'https://at1.api.radio-browser.info',
    'https://nl1.api.radio-browser.info'
  ];

  async function searchRadioBrowserStations(queryText, limit = 30) {
    const params = new URLSearchParams({
      limit: String(limit),
      hidebroken: 'true',
      order: 'clickcount',
      reverse: 'true'
    });
    if (queryText && queryText.trim()) {
      params.set('name', queryText.trim());
    }

    for (const mirror of API_MIRRORS) {
      try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 7000);
        const res = await fetch(`${mirror}/json/stations/search?${params.toString()}`, {
          headers: { Accept: 'application/json' },
          signal: controller.signal
        });
        clearTimeout(timer);
        if (!res.ok) continue;
        const data = await res.json();
        return (data || [])
          .filter((s) => (s.url_resolved || s.url || '').startsWith('https://'))
          .map((s) => ({
            id: s.stationuuid || `rb-${Math.random().toString(36).slice(2, 9)}`,
            name: (s.name || 'Радиостанция').trim(),
            url: s.url_resolved || s.url,
            genre: (s.tags || '')
              .split(',')
              .map((t) => t.trim())
              .filter(Boolean)
              .slice(0, 3)
              .join(', '),
            country: (s.countrycode || '').toUpperCase(),
            countryName: s.country || '',
            favicon: s.favicon && /^https?:\/\//i.test(s.favicon) ? s.favicon : '',
            bitrate: Number(s.bitrate) || 0,
            codec: s.codec || 'MP3'
          }));
      } catch {
        // try next mirror
      }
    }
    return [];
  }

  global.FloatRadioData = {
    BUILTIN_STATIONS,
    searchRadioBrowserStations
  };
})(typeof self !== 'undefined' ? self : window);
