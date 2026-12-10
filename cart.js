/* =====================================================================
   Cart store (localStorage) + header cart pill + "Kosárba" feedback.
   Used by every page. API: window.ArgoCart
     add(product, qty)   addFrom(product, qty, button)   remove(id)   setQty(id, qty)   clear()
     items()  count()  total()  onChange(fn)  sync(products)
   addFrom() also flies a dot from the clicked button to the cart pill.
   Each line keeps a snapshot of name / price / image, so the cart can be
   shown without loading products.json.
   ===================================================================== */
(function () {
  'use strict';

  var KEY = 'argo-cart-v1';
  // the cart page, next to this script ("/kosar/" locally, "/argoklima/kosar/" on GitHub Pages)
  var CART_URL = (function () {
    var s = document.currentScript && document.currentScript.src;
    return (s ? s.replace(/[^\/]*([?#].*)?$/, '') : new URL('./', location.href).href) + 'kosar/';
  })();
  var MAX_QTY = 99;
  var listeners = [];

  function read() {
    try {
      var data = JSON.parse(localStorage.getItem(KEY));
      return Array.isArray(data) ? data : [];
    } catch (e) { return []; }
  }
  function write(items) {
    try { localStorage.setItem(KEY, JSON.stringify(items)); } catch (e) { /* private mode: cart lives for this page only */ }
    memory = items;
    emit();
  }
  var memory = read();

  function clampQty(q) {
    q = Math.floor(Number(q));
    if (!isFinite(q) || q < 1) return 1;
    return Math.min(q, MAX_QTY);
  }
  function emit() {
    listeners.forEach(function (fn) { fn(api); });
  }

  var api = {
    url: CART_URL,
    items: function () { return memory.map(function (i) { return Object.assign({}, i); }); },
    add: function (p, qty) {
      var items = memory.slice();
      var line = items.find(function (i) { return i.id === p.id; });
      qty = clampQty(qty || 1);
      if (line) line.qty = clampQty(line.qty + qty);
      else items.push({ id: p.id, name: p.name, price: p.price, image: p.image, type: p.type, qty: qty });
      write(items);
    },
    remove: function (id) {
      write(memory.filter(function (i) { return i.id !== id; }));
    },
    setQty: function (id, qty) {
      if (Number(qty) <= 0) { api.remove(id); return; }
      write(memory.map(function (i) { return i.id === id ? Object.assign({}, i, { qty: clampQty(qty) }) : i; }));
    },
    clear: function () { write([]); },
    // refresh the stored snapshots (name, price, image, type) from fresh product data
    sync: function (products) {
      var byId = {};
      products.forEach(function (p) { byId[p.id] = p; });
      var changed = false;
      var items = memory.map(function (i) {
        var p = byId[i.id];
        if (!p) return i;
        var fresh = { name: p.name, price: p.price, image: p.image, type: p.type };
        if (fresh.name !== i.name || fresh.price !== i.price || fresh.image !== i.image || fresh.type !== i.type) changed = true;
        return Object.assign({}, i, fresh);
      });
      if (changed) write(items);
    },
    count: function () { return memory.reduce(function (n, i) { return n + i.qty; }, 0); },
    total: function () { return memory.reduce(function (sum, i) { return sum + i.price * i.qty; }, 0); },
    onChange: function (fn) { listeners.push(fn); }
  };
  window.ArgoCart = api;

  // another tab changed the cart
  window.addEventListener('storage', function (e) {
    if (e.key === KEY) { memory = read(); emit(); }
  });

  /* ---------- Header cart pill: "Kosár 2" ----------
     The shown number leaves out items still "flying" to the pill, so the
     count changes at the moment the dot arrives. */
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  var inFlight = 0;
  var lastCount = null;

  function restart(el, cls) {
    el.classList.remove(cls);
    void el.offsetWidth;
    el.classList.add(cls);
  }

  function renderLinks() {
    var n = Math.max(0, api.count() - inFlight);
    var changed = lastCount !== null && n > lastCount;
    lastCount = n;
    document.querySelectorAll('.cart-link').forEach(function (a) {
      a.href = CART_URL;
      var count = a.querySelector('.cart-count');
      count.textContent = n;
      if (changed) restart(count, 'is-bumping');   // 1 → 1.35 → 1 (skipped with reduced motion)
      a.classList.toggle('has-items', n > 0);
      a.setAttribute('aria-label', 'Kosár, ' + n + ' termék');
    });
  }
  api.onChange(renderLinks);
  renderLinks();

  /* ---------- "Kosárba" feedback: a dot flies from the button to the pill ---------- */
  function visiblePill() {
    var pill = document.querySelector('.cart-link');
    if (!pill) return null;
    var r = pill.getBoundingClientRect();
    return r.width ? pill : null;
  }

  function flash(pill) {
    if (!pill) return;
    restart(pill, reduceMotion.matches ? 'is-flash-static' : 'is-flash');
    clearTimeout(pill._flashTimer);
    pill._flashTimer = setTimeout(function () { pill.classList.remove('is-flash', 'is-flash-static'); }, 600);
  }

  function flyDot(from, pill, done) {
    var a = from.getBoundingClientRect();
    var b = pill.querySelector('.cart-count').getBoundingClientRect();
    var x0 = a.left + a.width / 2, y0 = a.top + a.height / 2;
    var dx = b.left + b.width / 2 - x0, dy = b.top + b.height / 2 - y0;

    // two layers: x and y move with different easing, which bends the path into a curve
    var track = document.createElement('div');
    track.className = 'cart-dot-track';
    track.style.left = x0 + 'px';
    track.style.top = y0 + 'px';
    var dot = document.createElement('span');
    dot.className = 'cart-dot';
    track.appendChild(dot);
    document.body.appendChild(track);

    var t = { duration: 500, fill: 'forwards' };
    track.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(' + dx + 'px)' }],
      Object.assign({ easing: 'ease-in-out' }, t));
    var fall = dot.animate([{ transform: 'translateY(0) scale(1)' }, { transform: 'translateY(' + dy + 'px) scale(.7)' }],
      Object.assign({ easing: 'cubic-bezier(.2, .9, .4, 1)' }, t));
    fall.onfinish = function () { track.remove(); done(); };
  }

  /* ---------- The clicked "Kosárba" button turns into a checkmark for 1.5s ---------- */
  var CHECK_MS = 1500;
  function prepareButton(btn) {
    if (btn.querySelector('.btn-label')) return;
    var label = document.createElement('span');
    label.className = 'btn-label';
    while (btn.firstChild) label.appendChild(btn.firstChild);   // keeps the text, so the size stays
    btn.appendChild(label);
    btn.insertAdjacentHTML('beforeend',
      '<span class="btn-check" aria-hidden="true"><svg viewBox="0 0 24 24" focusable="false"><path pathLength="1" d="M5 12.5l4.5 4.5L19 7.5"/></svg></span>' +
      '<span class="sr-only btn-live" aria-live="polite"></span>');
    btn.classList.add('has-check');
  }
  function markAdded(btn) {
    if (!btn || btn.tagName !== 'BUTTON') return;
    prepareButton(btn);
    restart(btn, 'is-added');                 // a new click redraws the check
    clearTimeout(btn._checkTimer);
    btn._checkTimer = setTimeout(function () { btn.classList.remove('is-added'); }, CHECK_MS);
    // screen readers: "Hozzáadva" (cleared first so a repeat click is announced again)
    var live = btn.querySelector('.btn-live');
    live.textContent = '';
    setTimeout(function () { live.textContent = 'Hozzáadva'; }, 60);
  }

  api.prepareButton = prepareButton;

  // Add, then play the feedback. `from` is the clicked button (optional).
  api.addFrom = function (p, qty, from) {
    markAdded(from);
    var before = api.count();
    var pill = visiblePill();
    var canFly = from && pill && !reduceMotion.matches && 'animate' in Element.prototype;
    var delta;
    if (canFly) {
      // hold the shown count back until the dot lands
      inFlight += clampQty(qty || 1);
      api.add(p, qty);
      delta = api.count() - before;
      inFlight -= clampQty(qty || 1) - delta;           // the qty cap may have added less
      flyDot(from, pill, function () {
        inFlight -= delta;
        renderLinks();
        flash(pill);
      });
    } else {
      api.add(p, qty);
      flash(pill);
    }
  };
})();
