/* =====================================================================
   Compare store (localStorage, max 3 products) + "Összehasonlítás" toggles
   + the fixed compare bar at the bottom of the page. API: window.ArgoCompare
     add(product) -> true | false (full)   remove(id)   clear()   has(id)
     items()  count()  onChange(fn)  sync(products)  url  max
     toggle(product, variant, msgHost)  -> a ready "Összehasonlítás" button
   Each entry keeps a snapshot (id, name, image, type) so the bar can show
   thumbnails without loading products.json. Load after catalog.js.
   ===================================================================== */
(function () {
  'use strict';

  var KEY = 'argo-compare-v1';
  var MAX = 3;
  var BASE = (function () {
    var s = document.currentScript && document.currentScript.src;
    return s ? s.replace(/[^\/]*([?#].*)?$/, '') : new URL('./', location.href).href;
  })();
  var URL_PAGE = BASE + 'osszehasonlitas/';
  var FULL_TEXT = 'Legfeljebb 3 termék hasonlítható össze.';
  var listeners = [];

  function read() {
    try {
      var data = JSON.parse(localStorage.getItem(KEY));
      return Array.isArray(data) ? data.slice(0, MAX) : [];
    } catch (e) { return []; }
  }
  var memory = read();
  function write(items) {
    memory = items;
    try { localStorage.setItem(KEY, JSON.stringify(items)); } catch (e) { /* private mode: this page only */ }
    emit();
  }
  function emit() { listeners.forEach(function (fn) { fn(api); }); }
  function snapshot(p) { return { id: p.id, name: p.name, image: p.image, type: p.type }; }

  var api = {
    url: URL_PAGE,
    max: MAX,
    items: function () { return memory.map(function (i) { return Object.assign({}, i); }); },
    count: function () { return memory.length; },
    has: function (id) { return memory.some(function (i) { return i.id === id; }); },
    add: function (p) {
      if (api.has(p.id)) return true;
      if (memory.length >= MAX) return false;
      write(memory.concat([snapshot(p)]));
      return true;
    },
    remove: function (id) { write(memory.filter(function (i) { return i.id !== id; })); },
    clear: function () { write([]); },
    // fresh names / images from products.json; entries whose product is gone are dropped
    sync: function (products) {
      var byId = {};
      products.forEach(function (p) { byId[p.id] = p; });
      var next = memory.filter(function (i) { return byId[i.id]; }).map(function (i) { return snapshot(byId[i.id]); });
      if (JSON.stringify(next) !== JSON.stringify(memory)) write(next);
    },
    onChange: function (fn) { listeners.push(fn); }
  };
  window.ArgoCompare = api;

  window.addEventListener('storage', function (e) {
    if (e.key === KEY) { memory = read(); emit(); }
  });

  /* ---------- "Összehasonlítás" toggle (product page + product cards) ---------- */
  var ICON = '<svg class="cmp-icon" viewBox="0 0 16 16" aria-hidden="true" focusable="false">' +
             '<path d="M2.5 5.5h10M10 3l2.5 2.5L10 8M13.5 10.5h-10M6 8l-2.5 2.5L6 13"/></svg>';

  function paintToggle(btn) {
    var on = api.has(btn.dataset.compareId);
    btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    btn.querySelector('.cmp-toggle-label').textContent = on ? 'Összehasonlításban ✓' : 'Összehasonlítás';
  }

  // variant: 'card' | 'pdp'. msgHost: where the "max 3" message appears (defaults to after the button)
  api.toggle = function (p, variant, msgHost) {
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'cmp-toggle cmp-toggle--' + (variant || 'card');
    btn.dataset.compareId = p.id;
    btn.innerHTML = ICON + '<span class="cmp-toggle-label"></span>';
    btn.setAttribute('aria-label', 'Összehasonlítás: ' + p.name);
    paintToggle(btn);
    btn.addEventListener('click', function () {
      if (api.has(p.id)) { api.remove(p.id); return; }
      if (!api.add(p)) showFull(btn, msgHost);
    });
    return btn;
  };

  function showFull(btn, host) {
    var msg = btn._cmpMsg;
    if (!msg) {
      msg = document.createElement('p');
      msg.className = 'cmp-msg';
      msg.setAttribute('role', 'status');
      if (host) host.appendChild(msg);
      else btn.insertAdjacentElement('afterend', msg);
      btn._cmpMsg = msg;
    }
    msg.textContent = '';
    setTimeout(function () { msg.textContent = FULL_TEXT; }, 30);   // re-announced on every try
    msg.hidden = false;
    clearTimeout(btn._cmpTimer);
    btn._cmpTimer = setTimeout(function () { msg.hidden = true; }, 4000);
  }

  api.onChange(function () {
    document.querySelectorAll('.cmp-toggle').forEach(function (btn) {
      paintToggle(btn);
      if (btn._cmpMsg && api.count() < MAX) btn._cmpMsg.hidden = true;
    });
  });

  /* ---------- Compare bar (fixed to the bottom; not on the compare page itself) ---------- */
  if (document.body.classList.contains('cmp-page')) return;

  var bar = document.createElement('section');
  bar.className = 'cmp-bar';
  bar.setAttribute('aria-label', 'Összehasonlítás');
  bar.hidden = true;
  bar.innerHTML =
    '<div class="cmp-bar-inner">' +
      '<ul class="cmp-bar-items"></ul>' +
      '<p class="cmp-bar-count"></p>' +
      '<button type="button" class="cmp-bar-clear">Törlés</button>' +
      '<a class="cmp-bar-go">Összehasonlítás <span aria-hidden="true">→</span></a>' +
    '</div>';
  document.body.appendChild(bar);
  var list = bar.querySelector('.cmp-bar-items');
  var go = bar.querySelector('.cmp-bar-go');
  go.href = URL_PAGE;

  bar.querySelector('.cmp-bar-clear').addEventListener('click', function () { api.clear(); });
  go.addEventListener('click', function (e) {
    if (go.getAttribute('aria-disabled') === 'true') e.preventDefault();
  });

  function asset(path) { return window.ArgoCatalog ? window.ArgoCatalog.asset(path) : BASE + path; }

  function renderBar() {
    var items = api.items();
    bar.hidden = items.length === 0;
    list.textContent = '';
    items.forEach(function (i) {
      var li = document.createElement('li');
      li.className = 'cmp-thumb';
      li.dataset.type = i.type;
      var img = document.createElement('img');
      img.src = asset(i.image);
      img.alt = i.name;
      var x = document.createElement('button');
      x.type = 'button';
      x.className = 'cmp-thumb-x';
      x.setAttribute('aria-label', 'Eltávolítás: ' + i.name);
      x.innerHTML = '<span aria-hidden="true">×</span>';
      x.addEventListener('click', function () { api.remove(i.id); });
      li.appendChild(img);
      li.appendChild(x);
      list.appendChild(li);
    });
    bar.querySelector('.cmp-bar-count').textContent = 'Összehasonlítás (' + items.length + ')';
    var ready = items.length >= 2;
    go.setAttribute('aria-disabled', ready ? 'false' : 'true');
    go.tabIndex = ready ? 0 : -1;
    go.title = ready ? '' : 'Válassz még legalább egy terméket';
    place();
  }

  // Stack above a fixed bottom buy bar (product page on phones), never on top of it,
  // and keep the page's last content reachable above both.
  function place() {
    var under = 0;
    var bb = document.querySelector('.buy-bar');
    if (bb && !bb.hidden) {
      var cs = getComputedStyle(bb);
      if (cs.position === 'fixed' && cs.bottom === '0px') under = bb.offsetHeight;
    }
    bar.style.bottom = under + 'px';
    document.body.classList.toggle('has-cmp-bar', !bar.hidden);
    document.documentElement.style.setProperty('--cmp-bar-h', bar.hidden ? '0px' : (bar.offsetHeight + under) + 'px');
  }

  api.onChange(renderBar);
  window.addEventListener('resize', place);
  if ('ResizeObserver' in window) {
    var ro = new ResizeObserver(place);
    ro.observe(bar);
    // the product page shows its buy bar after the product loads
    new MutationObserver(function () {
      var bb = document.querySelector('.buy-bar');
      if (bb) ro.observe(bb);
      place();
    }).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden'] });
  }
  renderBar();
  if (window.ArgoCatalog) window.ArgoCatalog.load().then(api.sync, function () {});
})();
