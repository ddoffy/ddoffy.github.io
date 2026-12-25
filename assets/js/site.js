/* Theme switch. The stored theme is applied by the inline script in head.html, before the first paint. */
(function () {
  'use strict';
  var root = document.documentElement;
  var system = window.matchMedia('(prefers-color-scheme: dark)');
  var metas = document.querySelectorAll('meta[name="theme-color"]');
  var systemColors = Array.prototype.map.call(metas, function (meta) { return meta.content; });

  function stored() {
    return root.getAttribute('data-theme') || 'auto';
  }

  function current() {
    return stored() === 'auto' ? (system.matches ? 'dark' : 'light') : stored();
  }

  /* metas[0] is the light bar colour, metas[1] the dark one. */
  function paintBrowserBar() {
    metas.forEach(function (meta, i) {
      meta.content = stored() === 'auto' ? systemColors[i] : systemColors[stored() === 'dark' ? 1 : 0];
    });
  }

  function set(theme) {
    if (theme === 'auto') {
      root.removeAttribute('data-theme');
    } else {
      root.setAttribute('data-theme', theme);
    }
    try {
      if (theme === 'auto') {
        localStorage.removeItem('theme');
      } else {
        localStorage.setItem('theme', theme);
      }
    } catch (e) { /* Storage is blocked: the theme lasts until the next page. */ }
    paintBrowserBar();
  }

  /* The theme may have changed on another page or tab since this page was drawn. */
  function sync() {
    var theme;
    try { theme = localStorage.getItem('theme'); } catch (e) { return; }
    if (theme === 'dark' || theme === 'light') {
      root.setAttribute('data-theme', theme);
    } else {
      root.removeAttribute('data-theme');
    }
    paintBrowserBar();
  }

  paintBrowserBar();
  window.addEventListener('pageshow', function (event) { if (event.persisted) { sync(); } });
  window.addEventListener('storage', sync);
  document.getElementById('theme-toggle').addEventListener('click', function () {
    set(current() === 'dark' ? 'light' : 'dark');
  });

  window.siteTheme = { set: set, stored: stored, current: current };
})();
