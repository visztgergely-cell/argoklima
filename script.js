(function () {
  'use strict';

  /* ---------- Category cards: hovered / focused card grows and stays active ---------- */
  var cards = document.querySelectorAll('#cards .card');
  function activate(card) {
    cards.forEach(function (c) { c.classList.toggle('is-active', c === card); });
  }
  cards.forEach(function (card) {
    card.addEventListener('mouseenter', function () { activate(card); });
    card.addEventListener('focusin', function () { activate(card); });
  });

  /* ---------- Reveal on scroll ---------- */
  var revealEls = document.querySelectorAll('.reveal');
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          io.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });

    revealEls.forEach(function (el, i) {
      // small stagger for siblings in the same row (e.g. cards)
      var siblings = el.parentElement.querySelectorAll(':scope > .reveal');
      var idx = Array.prototype.indexOf.call(siblings, el);
      el.style.transitionDelay = Math.min(idx, 4) * 90 + 'ms';
      io.observe(el);
    });
  } else {
    revealEls.forEach(function (el) { el.classList.add('is-visible'); });
  }

  /* ---------- Configurator ("Melyik való neked?") ----------
     The rules live in config.js (window.ARGO_CONFIG), the products in
     products.json. Nothing shows until all five questions are answered;
     every change recalculates at once. */
  var CFG = window.ARGO_CONFIG;
  var T = CFG.text;
  var conf = document.getElementById('conf');
  var sliders = conf.querySelectorAll('.slider');
  var shown = false;          // is a recommendation currently shown?
  var lastKey = '';            // what is on screen now (skip identical re-renders)
  var confProducts = null;     // products.json, once loaded
  var confLoadFailed = false;

  var el = function (id) { return document.getElementById(id); };
  var fmt = function (n, d) { return n.toFixed(d).replace('.', ','); };

  function updateSlider(s) {
    var pct = (s.value - s.min) / (s.max - s.min) * 100;
    s.style.setProperty('--fill', pct + '%');
    var out = el(s.id + 'Val');
    out.textContent = fmt(Number(s.value), 2) + ' m';
    out.classList.toggle('is-default', !sliderValue(s.id));
  }

  // Sliders start at 0 (there is no 0 m room): a slider counts as answered once it is above 0
  function sliderValue(id) {
    var v = Number(el(id).value);
    return v > 0 ? v : null;
  }

  function radio(name) {
    var r = conf.querySelector('input[name="' + name + '"]:checked');
    return r ? r.value : null;
  }

  function rawAnswers() {
    return {
      mode: radio('mode'), rooms: radio('rooms'), sun: radio('sun'),
      width: sliderValue('width'), length: sliderValue('length')
    };
  }
  function missingCount(a) {
    var n = 0;
    for (var k in a) { if (a[k] === null) n++; }
    return n;
  }
  // All five answers, or null while any is missing
  function answers() {
    var a = rawAnswers();
    return missingCount(a) ? null : a;
  }

  // Empty panel: "Még 3 kérdés van hátra"
  function renderEmpty(visible) {
    el('confEmpty').hidden = !visible;
    if (!visible) return;
    var left = missingCount(rawAnswers());
    el('confEmptyLeft').textContent = left
      ? (left === 1 ? 'Már csak 1 kérdés van hátra' : 'Még ' + left + ' kérdés van hátra')
      : 'Egy pillanat…';
  }

  // Phones/tablets: the result sits under the questions, so bring it into view
  // the first time it appears (only if it is not on screen already)
  var narrow = window.matchMedia('(max-width: 899px)');
  function revealResult() {
    if (!narrow.matches) return;
    var box = el('confPanel').parentNode;              // .conf-left: panel + stats
    var rect = box.getBoundingClientRect();
    if (rect.top >= 0 && rect.top < window.innerHeight * 0.6) return;
    var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    box.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
  }

  // closest fit (smallest sufficient coolingKw) → available first → cheapest
  function byFit(a, b) {
    return (a.coolingKw - b.coolingKw) || (Number(b.available) - Number(a.available)) || (a.price - b.price);
  }
  // most powerful first (for "több készülék kell")
  function byStrongest(a, b) {
    return (b.coolingKw - a.coolingKw) || (b.maxArea - a.maxArea) || (Number(b.available) - Number(a.available)) || (a.price - b.price);
  }
  function firstWhere(list, test) {
    for (var i = 0; i < list.length; i++) { if (test(list[i])) return list[i]; }
    return null;
  }

  // → { kind: 'fit' | 'multi' | 'none', area, required, picks: [{ p, tag, role }] }
  function recommend(a, products) {
    var area = a.width * a.length;
    var required = area * CFG.kwPerM2 * CFG.sunFactor[a.sun] * CFG.roomsFactor[a.rooms];
    var r = { kind: 'none', area: area, required: required, picks: [] };

    var pool = products.filter(function (p) { return !CFG.needsHeating[a.mode] || p.heatingKw > 0; });
    if (!pool.length) return r;

    var fits = pool.filter(function (p) { return p.coolingKw >= required && p.maxArea >= area; }).sort(byFit);

    if (fits.length) {
      r.kind = 'fit';
      var main = fits[0];
      var used = [main];
      var isFree = function (p) { return used.indexOf(p) < 0; };
      r.picks.push({ p: main, tag: T.best, role: 'main' });

      if (!main.available) {                          // show something you can buy now right next to it
        var now = firstWhere(fits, function (p) { return p.available && isFree(p); });
        if (now) { used.push(now); r.picks.push({ p: now, tag: T.availableNow, role: 'side' }); }
      }

      var alts = [];
      var cheaper = fits.filter(function (p) { return isFree(p) && p.price <= main.price; })
        .sort(function (x, y) { return (x.price - y.price) || byFit(x, y); })[0];
      if (cheaper) { used.push(cheaper); alts.push({ p: cheaper, tag: cheaper.price < main.price ? T.cheaper : T.sameprice, role: 'alt' }); }
      var stronger = firstWhere(fits, function (p) { return isFree(p) && p.coolingKw > main.coolingKw; });
      if (stronger) { used.push(stronger); alts.push({ p: stronger, tag: T.stronger, role: 'alt' }); }
      r.picks = r.picks.concat(alts.slice(0, CFG.maxAlternatives));
      return r;
    }

    // one product is not enough → the strongest one + a note
    var maxKw = Math.max.apply(null, pool.map(function (p) { return p.coolingKw; }));
    var maxArea = Math.max.apply(null, pool.map(function (p) { return p.maxArea; }));
    if (required > maxKw || area > maxArea) {
      r.kind = 'multi';
      var strong = pool.slice().sort(byStrongest);
      r.picks.push({ p: strong[0], tag: T.strongest, role: 'main' });
      if (!strong[0].available) {
        var strongNow = firstWhere(strong, function (p) { return p.available; });
        if (strongNow) r.picks.push({ p: strongNow, tag: T.availableNow, role: 'side' });
      }
    }
    return r;                                          // 'none' when nothing fits the filters
  }

  // "3,5 kW elég 28 m²-hez, hűt és fűt"
  function reasonFor(pick, r) {
    var p = pick.p;
    var kw = ArgoCatalog.formatKw(p.coolingKw) + ' kW';
    var what = p.heatingKw > 0 ? 'hűt és fűt' : 'csak hűt';
    if (r.kind === 'multi') return kw + ', ' + p.maxArea + ' m²-ig, ' + what;
    return kw + ' elég ' + fmt(r.area, 0) + ' m²-hez, ' + what;
  }

  function setStats(r) {
    var main = r && r.picks[0] ? r.picks[0].p : null;
    el('statArea').textContent = r ? fmt(r.area, 1) + ' m²' : '–';
    el('statKw').textContent = r ? fmt(r.required, 1) + ' kW' : '–';
    el('statType').textContent = main ? ArgoCatalog.typeName(main.type) : '–';
    // a price only for something you can buy; the "Most kapható" card next to it shows the buyable one
    var soon = !!main && main.available === false;
    el('statPrice').textContent = !main ? '–' : soon ? 'Még nem elérhető' : ArgoCatalog.formatHuf(main.price) + ' Ft';
    el('statPrice').classList.toggle('is-soon', soon);
  }

  function renderNote(r) {
    var note = el('confNote');
    note.innerHTML = '';
    note.hidden = r.kind === 'fit';
    if (note.hidden) return;
    var title = document.createElement('strong');
    var text = document.createElement('p');
    if (r.kind === 'multi') {
      title.textContent = T.multiTitle;
      text.textContent = T.multiNote.replace('{kw}', fmt(r.required, 1)) + ' ';
    } else {
      title.textContent = T.noneTitle;
      text.textContent = T.noneNote + ' ';
    }
    var link = document.createElement('a');
    link.href = CFG.contactUrl;
    link.textContent = T.contact + ' →';
    text.appendChild(link);
    note.appendChild(title);
    note.appendChild(text);
  }

  function make(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  function soonLabel() { return make('span', 'conf-soon', 'Még nem elérhető'); }
  function priceText(p) { return ArgoCatalog.formatHuf(p.price) + ' Ft'; }
  function confImage(p, cls) {
    var wrap = make('div', cls);
    wrap.dataset.type = p.type;
    var img = make('img');
    ArgoCatalog.productImage(img, p, cls === 'conf-alt-img' ? '86px' : '(min-width: 560px) 260px, 100vw');
    img.alt = '';
    wrap.appendChild(img);
    return wrap;
  }

  // Main card ("Neked ajánljuk", and "Most kapható" next to it):
  // label, image, kW + name, reason, price, Kosárba + Részletek
  function mainCard(pick, r, wide) {
    var p = pick.p, url = ArgoCatalog.productUrl(p);
    var card = make('article', 'conf-card' + (wide ? ' is-wide' : ''));
    card.appendChild(confImage(p, 'conf-card-img'));

    var body = make('div', 'conf-card-body');
    body.appendChild(make('span', 'conf-tag', pick.tag));
    var head = make('h3', 'conf-card-head');
    head.appendChild(make('b', 'conf-kw', ArgoCatalog.formatKw(p.coolingKw) + ' kW'));
    head.appendChild(make('span', 'conf-card-name', p.name));
    body.appendChild(head);
    body.appendChild(make('p', 'conf-reason', reasonFor(pick, r)));
    if (p.available === false) body.appendChild(soonLabel());
    else body.appendChild(make('p', 'conf-price', priceText(p)));

    var actions = make('div', 'conf-actions');
    if (p.available !== false) {
      var cart = make('button', 'conf-cart', 'Kosárba');
      cart.type = 'button';
      cart.setAttribute('aria-label', 'Kosárba: ' + p.name);
      if (window.ArgoCart) window.ArgoCart.prepareButton(cart);
      cart.addEventListener('click', function () { if (window.ArgoCart) window.ArgoCart.addFrom(p, 1, cart); });
      actions.appendChild(cart);
    }
    var more = make('a', 'conf-more');
    more.href = url;
    more.setAttribute('aria-label', 'Részletek: ' + p.name);
    more.innerHTML = 'Részletek <span aria-hidden="true">→</span>';
    actions.appendChild(more);
    body.appendChild(actions);

    card.appendChild(body);
    return card;
  }

  // Alternative ("Olcsóbb" / "Erősebb"): one compact row, the whole row is the link
  function altRow(pick) {
    var p = pick.p;
    var row = make('a', 'conf-alt');
    row.href = ArgoCatalog.productUrl(p);
    row.appendChild(confImage(p, 'conf-alt-img'));
    var text = make('div', 'conf-alt-text');
    text.appendChild(make('span', 'conf-tag', pick.tag));
    text.appendChild(make('span', 'conf-alt-name', p.name));
    var meta = make('span', 'conf-alt-meta');
    meta.appendChild(make('b', 'conf-kw', ArgoCatalog.formatKw(p.coolingKw) + ' kW'));
    if (p.available === false) meta.appendChild(soonLabel());
    else meta.appendChild(make('span', 'conf-alt-price', priceText(p)));
    text.appendChild(meta);
    row.appendChild(text);
    row.appendChild(make('span', 'conf-alt-arrow', '→')).setAttribute('aria-hidden', 'true');
    return row;
  }

  function renderCards(r) {
    var box = el('confCards');
    box.innerHTML = '';
    var mains = r.picks.filter(function (x) { return x.role !== 'alt'; });
    var alts = r.picks.filter(function (x) { return x.role === 'alt'; });
    if (mains.length) {
      var top = make('div', 'conf-mains' + (mains.length > 1 ? ' has-two' : ''));
      mains.forEach(function (pick) { top.appendChild(mainCard(pick, r, mains.length === 1)); });
      box.appendChild(top);
    }
    if (alts.length) {
      var list = make('div', 'conf-alts');
      alts.forEach(function (pick) { list.appendChild(altRow(pick)); });
      box.appendChild(list);
    }
  }

  function render() {
    var a = answers();
    var result = el('confResult');
    if (!a || (!confProducts && !confLoadFailed)) {    // not answered yet (or products still loading)
      result.hidden = true;
      shown = false;
      lastKey = '';
      setStats(null);
      renderEmpty(true);
      return;
    }
    renderEmpty(false);
    var r = confProducts ? recommend(a, confProducts) : { kind: 'none', area: a.width * a.length, required: 0, picks: [] };
    setStats(r);

    var key = r.kind + '|' + fmt(r.area, 0) + '|' + fmt(r.required, 1) + '|' +
      r.picks.map(function (x) { return x.p.id + ':' + x.tag; }).join(',');
    if (key !== lastKey) {
      lastKey = key;
      renderNote(r);
      renderCards(r);
    }

    if (!shown) {              // soft fade-in only when the result first appears
      result.hidden = false;
      result.classList.remove('is-new');
      void result.offsetWidth;
      result.classList.add('is-new');
      shown = true;
      revealResult();
    }
  }

  sliders.forEach(function (s) {
    updateSlider(s);
    s.addEventListener('input', function () {
      updateSlider(s);
      render();
    });
  });
  conf.addEventListener('change', function (e) {
    if (e.target.type === 'radio') render();
    if (e.target.classList.contains('invalid')) e.target.classList.remove('invalid');
  });

  ArgoCatalog.load().then(function (products) {
    confProducts = products;
    render();
  }, function () {
    confLoadFailed = true;
    render();
  });
  render();

  /* ---------- Products catalog (data: products.json) ---------- */
  var catalogGrid = document.getElementById('catalogGrid');
  var catalogTabs = document.querySelectorAll('.catalog-tab');
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  // Show one type; the first visible product becomes the feature card.
  // Cards that stay visible slide to their new place, new ones fade in.
  function applyFilter(type, animate) {
    var cards = Array.prototype.slice.call(catalogGrid.children);
    var before = new Map();
    if (animate) cards.forEach(function (c) { if (!c.hidden) before.set(c, c.getBoundingClientRect()); });

    var first = true;
    cards.forEach(function (c) {
      var show = type === 'all' || c.dataset.type === type;
      c.hidden = !show;
      c.classList.toggle('is-feature', show && first);
      if (show) first = false;
    });

    if (!animate) return;
    cards.forEach(function (c) {
      if (c.hidden) return;
      var old = before.get(c);
      c.classList.remove('is-entering');
      if (!old) { void c.offsetWidth; c.classList.add('is-entering'); return; }
      var now = c.getBoundingClientRect();
      var dx = old.left - now.left, dy = old.top - now.top;
      if (!dx && !dy) return;
      c.animate([{ transform: 'translate(' + dx + 'px,' + dy + 'px)' }, { transform: 'none' }],
        { duration: 380, easing: 'cubic-bezier(.2,.7,.2,1)' });
    });
  }

  /* ---------- Category state: one source of truth ----------
     Keys are the products.json "type" values, the tabs' data-filter and the
     category cards' data-category: "huto", "huto-futo", "kulteri-nelkul" (+ "all").
     setCategory(key) is the only way the active category changes. It is kept
     in the address as ?kat=<key>, so a reload or a shared link keeps it. */
  var CATEGORY_KEYS = ['all', 'huto', 'huto-futo', 'kulteri-nelkul'];
  var catalogProducts = null;                       // set once products.json has loaded
  var activeCategory = categoryFromUrl() || 'all';

  function categoryFromUrl() {
    var key = new URLSearchParams(location.search).get('kat');
    return CATEGORY_KEYS.indexOf(key) > 0 ? key : null;
  }
  function categoryToUrl(key, hash) {
    var params = new URLSearchParams(location.search);
    if (key === 'all') params.delete('kat');
    else params.set('kat', key);
    var q = params.toString();
    history.replaceState(null, '', location.pathname + (q ? '?' + q : '') + (hash || location.hash));
  }
  function updateCounts() {
    if (!catalogProducts) return;
    var counts = { all: catalogProducts.length };
    catalogProducts.forEach(function (p) { counts[p.type] = (counts[p.type] || 0) + 1; });
    document.querySelectorAll('[data-count]').forEach(function (el) {
      el.textContent = counts[el.dataset.count] || 0;
    });
  }

  function setCategory(key, opts) {
    opts = opts || {};
    if (CATEGORY_KEYS.indexOf(key) < 0) key = 'all';
    activeCategory = key;
    catalogTabs.forEach(function (t) { t.setAttribute('aria-pressed', String(t.dataset.filter === key)); });
    if (catalogProducts) {                          // before load, the render below picks it up
      applyFilter(key, !!opts.animate);
      updateCounts();
    }
    if (opts.url !== false) categoryToUrl(key, opts.hash);
  }

  function scrollToTabs(instant) {
    var tabs = document.querySelector('.catalog-tabs');
    if (!tabs) return;
    // land the tabs just below the fixed menu pill
    var top = tabs.getBoundingClientRect().top + window.scrollY - 96;
    window.scrollTo({ top: Math.max(0, top), behavior: instant || reduceMotion.matches ? 'instant' : 'smooth' });
  }

  // the head script removes the hash unless we came from one of our own pages
  var arrivedWithHash = location.hash.length > 1;
  var userMoved = false;
  ['pointerdown', 'keydown', 'wheel', 'touchstart'].forEach(function (t) {
    addEventListener(t, function () { userMoved = true; }, { once: true, passive: true });
  });

  if (catalogGrid) {
    // show the right tab straight away, even while the products are loading
    setCategory(activeCategory, { url: false });

    ArgoCatalog.load()
      .then(function (products) {
        catalogProducts = products;
        products.forEach(function (p) { catalogGrid.appendChild(ArgoCatalog.productCard(p)); });
        // render with the CURRENT category (a card may have been clicked during loading)
        setCategory(activeCategory, { url: false });
        // a direct link / reload with ?kat= opens the products section
        if (categoryFromUrl()) scrollToTabs(true);
        // arrived from another page with #section (e.g. footer "Gyakori kérdések"): the products
        // just pushed everything below them down, so land on the section again
        else if (arrivedWithHash && !userMoved) {
          var target = document.getElementById(location.hash.slice(1));
          if (target) target.scrollIntoView({ behavior: 'instant', block: 'start' });
        }
      })
      .catch(function () {
        catalogGrid.innerHTML = '<p class="catalog-empty">A termékek most nem töltődtek be. Frissítsd az oldalt, vagy nézd meg őket a <a href="https://xxl-klima.hu/argoclima">webshopban</a>.</p>';
      });

    catalogTabs.forEach(function (t) {
      t.addEventListener('click', function () {
        setCategory(t.dataset.filter, { animate: !reduceMotion.matches && 'animate' in Element.prototype });
      });
    });
  }

  /* ---------- Category cards + footer "Klímák" links: set the category first, then scroll ---------- */
  document.querySelectorAll('#cards .card[data-category], .site-footer a[data-category]').forEach(function (el) {
    el.addEventListener('click', function (e) {
      e.preventDefault();                            // the href (?kat=…#kinalat) is the no-JS fallback
      setCategory(el.dataset.category, { hash: '#kinalat' });
      scrollToTabs(false);
    });
  });

  /* ---------- FAQ accordion: one answer open at a time ---------- */
  var faqButtons = document.querySelectorAll('.faq-q');
  faqButtons.forEach(function (btn) {
    btn.addEventListener('click', function () {
      var opening = btn.getAttribute('aria-expanded') !== 'true';
      faqButtons.forEach(function (b) {
        var open = opening && b === btn;
        b.setAttribute('aria-expanded', String(open));
        b.closest('.faq-item').classList.toggle('is-open', open);
      });
    });
  });

  /* ---------- Newsletter signup ---------- */
  var newsForm = document.getElementById('newsForm');
  if (newsForm) {
    var newsEmail = document.getElementById('newsEmail');
    var newsConsent = document.getElementById('newsConsent');
    var newsEmailErr = document.getElementById('newsEmailErr');
    var newsConsentErr = document.getElementById('newsConsentErr');
    var EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

    // TODO: connect the newsletter service here (e.g. POST the address to the
    // provider's API or our own endpoint). Must return a Promise that resolves
    // when the address is accepted. No backend yet, so it resolves at once.
    function subscribeToNewsletter(email) {
      return Promise.resolve({ email: email });
    }

    function setError(input, el, msg) {
      el.textContent = msg;
      if (msg) input.setAttribute('aria-invalid', 'true');
      else input.removeAttribute('aria-invalid');
    }

    newsEmail.addEventListener('input', function () {
      if (newsEmail.getAttribute('aria-invalid') && EMAIL_RE.test(newsEmail.value.trim())) setError(newsEmail, newsEmailErr, '');
    });
    newsConsent.addEventListener('change', function () {
      if (newsConsent.checked) setError(newsConsent, newsConsentErr, '');
    });

    newsForm.addEventListener('submit', function (e) {
      e.preventDefault();
      var email = newsEmail.value.trim();
      var emailOk = EMAIL_RE.test(email);
      setError(newsEmail, newsEmailErr, emailOk ? '' : (email ? 'Ez nem érvényes e-mail cím. Példa: te@email.hu' : 'Add meg az e-mail címed.'));
      setError(newsConsent, newsConsentErr, newsConsent.checked ? '' : 'A feliratkozáshoz fogadd el az adatkezelési tájékoztatót.');
      if (!emailOk) { newsEmail.focus(); return; }
      if (!newsConsent.checked) { newsConsent.focus(); return; }

      subscribeToNewsletter(email).then(function () {
        newsForm.hidden = true;
        document.getElementById('newsSuccess').hidden = false;
      }, function () {
        setError(newsEmail, newsEmailErr, 'A feliratkozás nem sikerült. Próbáld újra pár perc múlva.');
      });
    });
  }

})();
