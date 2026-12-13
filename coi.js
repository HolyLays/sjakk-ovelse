// Multi-threaded Stockfish needs SharedArrayBuffer, which browsers only allow when the page is
// "cross-origin isolated" (COOP + COEP headers). Hosts like Netlify/Cloudflare can send those
// headers (see netlify.toml / _headers). On hosts that can't (GitHub Pages), this registers a
// small service worker (sw.js) that adds the headers, then reloads once.
// If anything fails, the site still works with the single-threaded engine.
(function () {
  if (window.crossOriginIsolated || !window.isSecureContext || !('serviceWorker' in navigator)) return;
  if (sessionStorage.getItem('coiReloaded')) return; // never loop
  navigator.serviceWorker.register('sw.js').then(function (reg) {
    function reloadOnce() {
      sessionStorage.setItem('coiReloaded', '1');
      location.reload();
    }
    if (navigator.serviceWorker.controller) {
      // Controlled but not isolated: SW is old or headers failed. Try once.
      reloadOnce();
    } else {
      var sw = reg.installing || reg.waiting || reg.active;
      if (!sw) return;
      if (sw.state === 'activated') return reloadOnce();
      sw.addEventListener('statechange', function () { if (sw.state === 'activated') reloadOnce(); });
    }
  }).catch(function (e) { console.warn('Cross-origin isolation service worker not registered:', e); });
})();
