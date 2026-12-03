// Cloudflare Pages Function: /api/ai/*
// Файл: functions/api/ai/[[path]].js  (или functions/api/ai.js — см. README)
// Ключ GEMINI_API_KEY хранится ТОЛЬКО как Secret в Cloudflare Pages → Settings → Variables and Secrets
// Никогда не называй его VITE_* и не импортируй в React-код.

const ALLOWED_ORIGINS = [
  "https://float.radio",
  "https://float-radio.ai.studio", // на время тестов, потом убрать
  "http://localhost:5173",
];

const MODEL = "gemini-2.5-flash-lite"; // массовый, дешёвый, 500 req/day free
const FALLBACK_MODEL = "gemini-2.5-flash";

function corsHeaders(request) {
  const origin = request.headers.get("Origin") || "";
  const allowed = ALLOWED_ORIGINS.includes(origin) ? origin : ALLOWED_ORIGINS[0];
  return {
    "Access-Control-Allow-Origin": allowed,
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Vary": "Origin",
  };
}

function json(data, status = 200, request) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", ...corsHeaders(request) },
  });
}

// Простой rate-limit через KV (если подключён binding AI_RATE_LIMIT).
// Без KV — пропускаем (Cloudflare всё равно даст 100k req/day на free).
async function checkRateLimit(request, env) {
  if (!env.AI_RATE_LIMIT) return true;
  const ip = request.headers.get("CF-Connecting-IP") || "unknown";
  const key = `rl:${ip}:${Math.floor(Date.now() / 60000)}`; // окно 1 минута
  const cur = Number((await env.AI_RATE_LIMIT.get(key)) || 0);
  if (cur >= 30) return false; // 30 req/min с одного IP
  await env.AI_RATE_LIMIT.put(key, String(cur + 1), { expirationTtl: 70 });
  return true;
}

async function callGemini(prompt, env, { jsonMode = true } = {}) {
  const key = env.GEMINI_API_KEY;
  if (!key) throw new Error("GEMINI_API_KEY not configured");

  const body = {
    contents: [{ role: "user", parts: [{ text: prompt }] }],
    generationConfig: {
      temperature: 0.4,
      maxOutputTokens: 600,
      ...(jsonMode ? { responseMimeType: "application/json" } : {}),
    },
  };

  for (const model of [MODEL, FALLBACK_MODEL]) {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": key },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(15000),
      }
    );
    if (res.status === 429) {
      // квота Gemini кончилась — не долбим дальше
      const t = await res.text();
      throw new Error(`Gemini quota exceeded: ${t.slice(0, 200)}`);
    }
    if (!res.ok) continue;
    const data = await res.json();
    const text = data?.candidates?.[0]?.content?.parts?.[0]?.text || "";
    if (!text) continue;
    return jsonMode ? JSON.parse(text) : text;
  }
  throw new Error("Gemini returned empty response");
}

const PROMPTS = {
  "track-info": ({ station, track, lang }) => {
    const isEn = String(lang || "ru").toLowerCase().startsWith("en");
    const stationName = String(station || "").slice(0, 120);
    const rawTrack = String(track || "").slice(0, 200);

    if (isEn) {
      return `
You are a music reference for the internet radio site Float Radio.
Station: ${stationName}
Now playing (raw text from the stream): ${rawTrack}

Return ONLY JSON without markdown:
{"artist":"...","title":"...","genre":"...","year":null,"description":"1-2 sentences in English about this track","search_query":"artist title"}
If the track is not recognised, return {"artist":"","title":"","genre":"","year":null,"description":"","search_query":""}
Do not invent the year if unsure — use null.`;
    }

    return `
Ты — музыкальный справочник для интернет-радио Float Radio.
Станция: ${stationName}
Сейчас играет (сырой текст из потока): ${rawTrack}

Верни ТОЛЬКО JSON без markdown:
{"artist":"...","title":"...","genre":"...","year":null,"description":"1-2 предложения на русском, что это за трек","search_query":"artist title"}
Если трек не определён — верни {"artist":"","title":"","genre":"","year":null,"description":"","search_query":""}
Не выдумывай год, если не уверен — ставь null.`;
  },

  "describe-station": ({ name, tags, country, language }) => {
    const lang = String(language || "ru").toLowerCase().startsWith("en") ? "en" : "ru";
    const stationName = String(name || "").slice(0, 120);
    const stationTags = String(tags || "").slice(0, 200);
    const stationCountry = String(country || "").slice(0, 80);

    if (lang === "en") {
      return `
Write an SEO description of a radio station for the site Float Radio (English).
Use English names for genres and country in the text.
Station: ${stationName}
Tags: ${stationTags}
Country: ${stationCountry}

Return ONLY JSON:
{"description":"2-3 sentences, no filler, mention the genre and the country","short":"up to 80 characters for a card"}
Do not promise anything the station does not have. Never say "best station in the world".`;
    }

    return `
Напиши SEO-описание радиостанции для сайта Float Radio (русский язык).
Станция: ${stationName}
Теги: ${stationTags}
Страна: ${stationCountry}

Верни ТОЛЬКО JSON:
{"description":"2-3 предложения, без воды, с упоминанием жанра и страны","short":"до 80 символов для карточки"}
Не обещай то, чего нет. Не пиши "лучшая станция мира".`;
  },

  "recommend": ({ mood, favorites }) => `
Пользователь слушает интернет-радио. Настроение: ${String(mood || "").slice(0, 80)}
Избранное: ${String(favorites || "").slice(0, 300)}

Подбери 5 жанров/тегов Radio Browser, которые подойдут.
Верни ТОЛЬКО JSON: {"tags":["jazz","lofi","..."],"reason_ru":"1 предложение почему"}
Теги — только латиницей, строчными, без пробелов внутри (например: "lo-fi", "deep house" нельзя — используй "house").`,
};

export async function onRequest(context) {
  const { request, env } = context;
  const url = new URL(request.url);

  if (request.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: corsHeaders(request) });
  }

  // GET /api/ai/health — проверка, что секрет настроен (без раскрытия ключа)
  if (request.method === "GET" && url.pathname.endsWith("/health")) {
    return json({ ok: true, aiConfigured: Boolean(env.GEMINI_API_KEY), model: MODEL }, 200, request);
  }

  if (request.method !== "POST") return json({ error: "Method not allowed" }, 405, request);

  if (!(await checkRateLimit(request, env))) {
    return json({ error: "Too many requests" }, 429, request);
  }

  // /api/ai/track-info | /api/ai/describe-station | /api/ai/recommend
  const action = url.pathname.split("/").pop();
  const builder = PROMPTS[action];
  if (!builder) return json({ error: "Unknown action" }, 404, request);

  let payload;
  try {
    payload = await request.json();
  } catch {
    return json({ error: "Invalid JSON" }, 400, request);
  }

  // Кэш: одинаковый запрос не должен жечь квоту Gemini повторно
  const cache = caches.default;
  const cacheKey = new Request(url.toString(), { method: "POST", body: JSON.stringify(payload) });
  const cached = await cache.match(cacheKey);
  if (cached) return cached;

  try {
    const result = await callGemini(builder(payload), env);
    const response = json({ ok: true, data: result }, 200, request);
    // Кэшируем на 6 часов (Cache API работает только для GET/POST с одинаковым телом в Workers)
    // Для POST кэш может не сработать на Pages — тогда держи кэш на клиенте (localStorage, 6ч)
    response.headers.set("Cache-Control", "public, max-age=21600");
    return response;
  } catch (e) {
    const isQuota = String(e.message).includes("quota");
    return json({ error: isQuota ? "AI quota exceeded, try later" : "AI unavailable" }, isQuota ? 429 : 502, request);
  }
}
