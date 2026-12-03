/* Float Radio: optional analytics is off unless a valid explicit choice permits it. */
(function () {
  'use strict';
  if (window.FloatPrivacy) return;
  var KEY = 'fr_privacy_choice_v1', VERSION = 1, MAX_AGE = 180 * 86400000, COUNTER = 114808337;
  var memory = null, started = false, loading = false, stopping = false, reloadSafe = true, panel, shadow, languageObserver;
  function valid(value) {
    return value && value.version === VERSION && (value.analytics === true || value.analytics === false) &&
      typeof value.savedAt === 'number' && Number.isFinite(value.savedAt) &&
      value.savedAt <= Date.now() && Date.now() - value.savedAt < MAX_AGE;
  }
  function read() {
    if (valid(memory)) return memory;
    try { var v = JSON.parse(localStorage.getItem(KEY) || 'null'); return valid(v) ? v : null; }
    catch (_) { return valid(memory) ? memory : null; }
  }
  function granted() { var c = read(); return !!c && c.analytics === true && !stopping; }
  function en() {
    return document.documentElement.lang === 'en' || document.documentElement.lang.indexOf('en-') === 0;
  }
  function cleanUrl(raw) {
    try { var u = new URL(raw, location.href); return /^https?:$/.test(u.protocol) ? u.origin + u.pathname : ''; }
    catch (_) { return ''; }
  }
  function eraseOwnCookies() {
    // Only accessible first-party Metrica cookies; cannot delete third-party/HttpOnly cookies.
    document.cookie.split(';').forEach(function (entry) {
      var name = entry.split('=')[0].trim();
      if (!/^_ym(?:_|$)/.test(name)) return;
      ['', location.hostname, '.' + location.hostname, 'float-radio.com', '.float-radio.com'].forEach(function (domain) {
        document.cookie = name + '=; Max-Age=0; path=/; SameSite=Lax' + (domain ? '; domain=' + domain : '');
      });
    });
  }
  function stop() {
    if (stopping) return;
    stopping = true;
    var script = document.getElementById('fr-metrica-optin');
    if (script) script.remove();
    try { if (started && typeof window.ym === 'function') window.ym(COUNTER, 'destruct'); } catch (_) {}
    eraseOwnCookies();
    // Reload clears third-party listeners and any already-loaded tracker code.
    // Previously transmitted data cannot be recalled by a browser consent control.
    if ((started || loading) && reloadSafe) location.reload();
    else if (!reloadSafe) open();
    else stopping = false;
  }
  function start() {
    if (!granted() || started || loading) return;
    loading = true;
    window.ym = window.ym || function () { (window.ym.a = window.ym.a || []).push(arguments); };
    window.ym.l = Date.now();
    var s = document.createElement('script');
    s.id = 'fr-metrica-optin'; s.async = true; s.referrerPolicy = 'no-referrer';
    s.src = 'https://mc.yandex.ru/metrika/tag.js';
    s.onload = function () {
      loading = false;
      if (!granted()) { stop(); return; }
      try {
        if (typeof window.ym !== 'function') return;
        started = true;
        window.ym(COUNTER, 'init', {
          defer: true, webvisor: false, clickmap: false, trackLinks: false, sendTitle: false,
          accurateTrackBounce: false, trackHash: false,
          url: cleanUrl(location.href), referrer: cleanUrl(document.referrer)
        });
        window.ym(COUNTER, 'hit', cleanUrl(location.href), { referer: cleanUrl(document.referrer), title: 'Float Radio' });
      } catch (_) { /* Playback must not depend on analytics. */ }
    };
    s.onerror = function () { loading = false; };
    document.head.appendChild(s);
  }
  function notify() {
    window.dispatchEvent(new CustomEvent('fr:privacy-change', { detail: { analytics: granted() } }));
  }
  function choose(allow) {
    var wasActive = started || loading;
    memory = { version: VERSION, analytics: allow === true, savedAt: Date.now() };
    reloadSafe = true;
    try { localStorage.setItem(KEY, JSON.stringify(memory)); } catch (_) {
      if (allow !== true) {
        try { localStorage.removeItem(KEY); } catch (_) { reloadSafe = false; }
      }
    }
    hide(); notify();
    if (allow === true) start();
    else { if (wasActive) stop(); else eraseOwnCookies(); }
  }
  function hide() { if (panel) panel.hidden = true; }
  function open() {
    if (!panel) {
      panel = document.createElement('div'); panel.id = 'fr-privacy-panel';
      panel.style.cssText = 'position:fixed;left:12px;right:12px;bottom:calc(88px + env(safe-area-inset-bottom,0px));z-index:2147483000;max-width:620px;margin:0 auto;color-scheme:dark;';
      shadow = panel.attachShadow({ mode: 'open' }); document.body.appendChild(panel);
    }
    render(); panel.hidden = false;
  }
  function render() {
    if (!shadow) return;
    var isEn = en(), c = read();
    shadow.innerHTML = '<style>:host{font-family:system-ui,sans-serif;color:#f1f5f9}*{box-sizing:border-box}.box{background:#0b1424;border:1px solid #536277;border-radius:16px;padding:18px;box-shadow:0 12px 50px #0009;max-height:65vh;overflow:auto}h2{font-size:18px;margin:0 0 10px}p{font-size:14px;line-height:1.5;margin:0 0 12px;color:#c7d3e2}a{color:#14f1d9}.actions{display:flex;gap:10px;flex-wrap:wrap}button{flex:1;min-width:130px;padding:12px;border:1px solid #14f1d9;border-radius:10px;background:#0b1424;color:#f1f5f9;font:600 14px system-ui;cursor:pointer}button:hover{background:#16313b}button:focus-visible,a:focus-visible{outline:3px solid #14f1d9;outline-offset:3px}.close{margin-top:10px;width:100%;border-color:#536277}</style>' +
      '<section class="box" role="dialog" aria-modal="false" aria-labelledby="privacy-title"><h2 id="privacy-title">' +
      (isEn ? 'Privacy and analytics' : 'Приватность и аналитика') + '</h2><p>' +
      (isEn ? 'Optional Yandex Metrica analytics is off until you accept. Session replay, click maps and automatic link tracking are disabled. Rejecting does not prevent you from using the player. Other services needed for site features may still receive requests.' : 'Необязательная аналитика Яндекс.Метрики выключена до вашего согласия. Вебвизор, карта кликов и автоматическое отслеживание ссылок отключены. Отказ не мешает пользоваться плеером. Другие сервисы для функций сайта могут по-прежнему получать запросы.') +
      '</p><p><a href="' + (isEn ? '/en/privacy/' : '/privacy/') + '">' + (isEn ? 'Privacy policy (draft)' : 'Политика конфиденциальности (черновик)') + '</a></p>' +
      (!reloadSafe ? '<p>' + (isEn ? 'Your browser could not save this choice. Analytics has been stopped on this page. Clear this site’s stored data in browser settings before reopening it to remove an older saved acceptance.' : 'Браузер не смог сохранить выбор. Аналитика остановлена на этой странице. Перед повторным открытием очистите данные сайта в настройках браузера, чтобы удалить прежнее согласие.') + '</p>' : '') +
      (c ? '<p>' + (isEn ? 'Current choice: analytics ' + (c.analytics ? 'allowed.' : 'rejected.') : 'Текущий выбор: аналитика ' + (c.analytics ? 'разрешена.' : 'отклонена.')) + '</p>' : '') +
      '<div class="actions"><button type="button" id="reject">' + (isEn ? 'Reject analytics' : 'Отклонить аналитику') + '</button><button type="button" id="accept">' + (isEn ? 'Accept analytics' : 'Принять аналитику') + '</button></div>' +
      (c ? '<button type="button" class="close" id="close">' + (isEn ? 'Keep current choice' : 'Оставить текущий выбор') + '</button>' : '') + '</section>';
    shadow.getElementById('reject').onclick = function () { choose(false); };
    shadow.getElementById('accept').onclick = function () { choose(true); };
    var close = shadow.getElementById('close'); if (close) close.onclick = hide;
  }
  window.FloatPrivacy = { open: open, granted: granted, getChoice: read, setChoice: choose, version: VERSION };
  function boot() {
    document.addEventListener('click', function (e) {
      var a = e.target && e.target.closest && e.target.closest('[data-fr-consent-open]');
      if (a) { e.preventDefault(); open(); }
    });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && read()) hide(); });
    window.addEventListener('storage', function (e) {
      if (e.key !== KEY && e.key !== null) return;
      memory = null;
      if (granted()) start(); else if (started || loading) stop();
      if (!read()) open(); else render();
      notify();
    });
    languageObserver = new MutationObserver(function () { render(); localizeLinks(); });
    languageObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
    localizeLinks();
    if (granted()) start(); else { eraseOwnCookies(); if (!read()) open(); }
    window.setInterval(function () { if ((started || loading) && !granted()) { stop(); open(); } }, 60000);
  }
  function localizeLinks() {
    var isEn = en();
    document.querySelectorAll('[data-fr-legal-footer]').forEach(function (footer) {
      footer.setAttribute('aria-label', isEn ? 'Legal information' : 'Юридическая информация');
      var links = footer.querySelectorAll('a');
      var base = isEn ? '/en' : '';
      var values = [[base + '/about/', isEn ? 'About' : 'О проекте'], [base + '/about/#contacts', isEn ? 'Contacts' : 'Контакты'], [base + '/about/#dmca', 'DMCA'], [base + '/privacy/', isEn ? 'Privacy (draft)' : 'Приватность (черновик)'], [base + '/privacy/#choices', isEn ? 'Analytics settings' : 'Настройки аналитики']];
      links.forEach(function (a, i) { if (values[i]) { a.href = values[i][0]; a.textContent = values[i][1]; } });
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
