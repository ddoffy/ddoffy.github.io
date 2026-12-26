/* Comments: Remark42, loaded when the reader is near. */
(function () {
  'use strict';
  var box = document.getElementById('remark42');
  if (!box) { return; }
  var root = document.documentElement;
  var started = false;

  /* light, dark or auto */
  function theme() {
    return root.getAttribute('data-theme') || 'auto';
  }

  function load() {
    if (started) { return; }
    started = true;

    /* Remark42 removes this note when ready. */
    var note = document.createElement('p');
    note.className = 'note';
    note.setAttribute('role', 'status');
    note.textContent = box.dataset.loading;
    box.appendChild(note);

    function fail() {
      if (!note.isConnected) { return; }
      note.textContent = box.dataset.failed;
      box.classList.add('failed');
    }

    window.remark_config = {
      host: box.dataset.host,
      site_id: 'ddoffy',
      url: box.dataset.url,
      locale: box.dataset.locale,
      theme: theme(),
      inline_confirm: true,
      custom_properties: {
        '--primary-color': '11, 97, 120',
        '--primary-brighter-color': '14, 115, 142',
        '--link-color': '11, 97, 120',
        '--link-hover-color': '14, 115, 142'
      },
      custom_properties_dark: {
        '--primary-color': '22, 125, 154',
        '--primary-brighter-color': '18, 108, 134',
        '--link-color': '127, 200, 219',
        '--link-hover-color': '160, 216, 230'
      }
    };

    new MutationObserver(function () {
      window.remark_config.theme = theme();
      if (window.REMARK42 && window.REMARK42.changeTheme) { window.REMARK42.changeTheme(theme()); }
    }).observe(root, { attributes: true, attributeFilter: ['data-theme'] });

    var script = document.createElement('script');
    script.type = 'module';
    script.src = box.dataset.host + '/web/embed.mjs';
    script.onerror = fail;
    document.head.appendChild(script);
    window.setTimeout(fail, 15000);
  }

  /* A link to a comment loads at once. */
  if (location.hash.indexOf('#remark42__') === 0 || !('IntersectionObserver' in window)) {
    load();
    return;
  }
  var near = new IntersectionObserver(function (entries) {
    if (entries.some(function (entry) { return entry.isIntersecting; })) {
      near.disconnect();
      load();
    }
  }, { rootMargin: '600px 0px' });
  near.observe(box);
})();
