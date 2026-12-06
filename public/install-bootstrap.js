// Small head bootstrap: do not lose the browser's one-shot install event while
// the main player bundle downloads. No analytics, caches or external requests.
(function () {
  if (window.__floatInstall) return;
  var state = window.__floatInstall = { pending: null, installed: false, worker: null };
  function mobile() {
    return /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) ||
      (/Macintosh|MacIntel/i.test(navigator.userAgent + ' ' + navigator.platform) && navigator.maxTouchPoints > 1) ||
      Boolean(window.matchMedia && window.matchMedia('(pointer: coarse)').matches && navigator.maxTouchPoints > 0 && Math.min(screen.width, screen.height) <= 1024);
  }
  window.addEventListener('beforeinstallprompt', function (event) {
    if (!mobile()) return; // Keep the desktop browser's own promotion unchanged.
    event.preventDefault();
    state.installed = false;
    state.pending = event;
    window.dispatchEvent(new Event('float-install-change'));
  });
  window.addEventListener('appinstalled', function () {
    state.installed = true;
    state.pending = null;
    window.dispatchEvent(new Event('float-install-change'));
  });
  // Start eligibility work before the large React bundle/load event, not after it.
  if (mobile() && window.isSecureContext && 'serviceWorker' in navigator) {
    try { state.worker = navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(function () {}); }
    catch (_) { /* Manual browser-menu installation remains available. */ }
  }
})();
