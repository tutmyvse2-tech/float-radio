/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Cloudflare Pages Function: /api/lang-hint
 * Файл в репозитории: functions/api/lang-hint.ts
 *
 * Что делает: смотрит на CF-IPCountry (его подставляет Cloudflare на бесплатном
 * плане, без внешних сервисов и без запросов к API) и говорит фронтенду,
 * стоит ли предложить английскую версию.
 *
 * ⚠️ НИКОГДА не редиректит. Только возвращает JSON с флагом.
 * Авторедирект по стране запрещён рекомендациями Google и отрезал бы
 * Googlebot (он ходит из США без Accept-Language) от русской версии.
 *
 * Ответ кэшируется Cloudflare на 10 минут — один запрос на гостя, не на клик.
 */

interface Env {
  // ничего не требуется: CF-IPCountry даёт сам Cloudflare
}

// Страны бывшего СССР + страны, где русский реально популярен как второй язык.
const NO_NOTICE = new Set([
  'RU', 'BY', 'KZ', 'UA', 'KG', 'TJ', 'UZ', 'TM', 'AZ', 'AM', 'GE', 'MD',
  'LV', 'LT', 'EE',
  'IL', 'CY', 'BG', 'RS', 'ME', 'MK', 'DE', // большие русскоязычные диаспоры
]);

const BOT_UA = /bot|crawler|spider|preview|facebookexternalhit|slack|telegram|whatsapp|embedly|headless/i;

export const onRequestGet = async ({ request }: { request: Request; env: Env }): Promise<Response> => {
  const ua = request.headers.get('User-Agent') || '';
  const country = (request.headers.get('CF-IPCountry') || '').toUpperCase();
  const isBot = BOT_UA.test(ua);

  // Гость уже выбрал язык явно — не навязываемся.
  const url = new URL(request.url);
  const asked = url.searchParams.get('lang');

  const notice = !isBot && country !== '' && country !== 'XX' && country !== 'T1' && !NO_NOTICE.has(country) && !asked;

  return new Response(
    JSON.stringify({ country: country || null, notice, bot: isBot }),
    {
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'public, max-age=600',
        Vary: 'CF-IPCountry, User-Agent',
      },
    }
  );
};
