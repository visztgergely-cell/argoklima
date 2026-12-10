/* =====================================================================
   Product page termek/?slug=<slug>. Data comes from products.json.
   Optional per-product fields it understands (all fall back to defaults):
     gallery:         [{ src, alt, kind: "cutout" | "detail" | "scene" }]
     longDescription: text for the "Leírás" tab (default: description)
     tech:            [["Címke", "Érték"], ...] rows for "Műszaki adatok"
   ===================================================================== */
(function () {
  'use strict';

  var C = window.ArgoCatalog;
  var $ = function (id) { return document.getElementById(id); };

  function slugFromUrl() {
    var q = new URLSearchParams(location.search).get('slug');   // fallback: /termek/?slug=...
    if (q) return q;
    var m = location.pathname.match(/\/termek\/([^\/]+)\/?$/);
    return m ? decodeURIComponent(m[1]) : null;
  }

  C.load().then(function (products) {
    var slug = slugFromUrl();
    var p = products.find(function (x) { return x.id === slug; });
    if (p) render(p, products);
    else notFound();
  }, function () {
    notFound('A termékadatok most nem töltődtek be. Frissítsd az oldalt, vagy nézd meg a teljes kínálatot.');
  });

  function notFound(text) {
    document.title = 'A termék nem található – Argoclima Magyarország';
    if (text) $('pdpMissing').querySelector('p').textContent = text;
    $('pdpMissing').hidden = false;
  }

  function render(p, products) {
    document.title = p.name + ' – Argoclima Magyarország';
    var meta = document.querySelector('meta[name="description"]');
    if (meta && p.description) meta.content = p.description;

    var page = $('pdp');
    page.dataset.type = p.type;
    $('crumbName').textContent = p.name;
    $('pdpType').textContent = C.typeName(p.type);
    $('pdpName').textContent = p.name;
    $('pdpKw').querySelector('b').textContent = C.formatKw(p.coolingKw);
    $('pdpDesc').textContent = p.description || '';
    $('pdpPrice').querySelector('b').textContent = C.formatHuf(p.price);
    if (p.priceOriginal) {
      $('pdpWas').hidden = false;
      $('pdpWas').innerHTML = 'Korábbi ár: <s></s>';
      $('pdpWas').querySelector('s').textContent = C.formatHuf(p.priceOriginal) + ' Ft';
    }
    $('pdpStock').textContent = p.availability ? 'Elérhetőség: ' + p.availability : '';
    $('pdpLongDesc').textContent = p.longDescription || p.description || '';
    $('barPrice').textContent = C.formatHuf(p.price);
    $('barName').textContent = p.name;

    buildGallery(p);
    buildSpecs(p);
    buildSimilar(p, products);
    setupBuy(p);
    setupTabs();

    page.hidden = false;
    $('buyBar').hidden = false;
    setupStickyBar();
  }

  /* ---------- Sticky "Kosárba" bar ----------
     Phones: always visible (CSS). Desktop: shown while the buy panel's own
     "Kosárba" button is off screen, so a buy button is always in view. */
  function setupStickyBar() {
    var bar = $('buyBar');
    if (!('IntersectionObserver' in window)) { bar.classList.add('is-shown'); return; }
    new IntersectionObserver(function (entries) {
      bar.classList.toggle('is-shown', !entries[0].isIntersecting);
    }).observe($('buyForm'));
  }

  /* ---------- Gallery ---------- */
  function galleryFor(p) {
    if (Array.isArray(p.gallery) && p.gallery.length) return p.gallery;
    // Placeholder set until real product photos exist: the cut-out, a close-up of
    // its top, and the category photo for the type.
    return [
      { src: p.image, src2x: p.image2x, kind: 'cutout', alt: p.name },
      { src: p.image, src2x: p.image2x, kind: 'detail', alt: p.name + ', közelebbről' },
      { src: 'assets/cat-' + p.type + '.webp', kind: 'scene', alt: C.typeName(p.type) + ' klíma egy otthonban (illusztráció)' }
    ];
  }

  function buildGallery(p) {
    var shots = galleryFor(p);
    var track = $('galleryTrack');
    var thumbs = $('galleryThumbs');
    var counter = $('galleryCounter');
    var strip = window.matchMedia('(max-width: 899px)');
    var current = 0;

    shots.forEach(function (s, i) {
      var fig = document.createElement('figure');
      fig.className = 'g-slide g-' + (s.kind || 'cutout');
      var img = document.createElement('img');
      img.src = C.asset(s.src);
      if (s.src2x) {                         // the big slide: 2x as soon as it is shown wider than 640px
        img.srcset = C.asset(s.src) + ' 640w, ' + C.asset(s.src2x) + ' 1280w';
        img.sizes = s.kind === 'detail' ? '(min-width: 900px) 120vw, 200vw' : '(min-width: 900px) 55vw, 100vw';
      }
      img.alt = s.alt || p.name;
      if (i > 0) img.loading = 'lazy';
      fig.appendChild(img);
      track.appendChild(fig);

      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'g-thumb g-' + (s.kind || 'cutout');
      b.setAttribute('aria-label', (i + 1) + '. kép: ' + (s.alt || p.name));
      b.tabIndex = i === 0 ? 0 : -1;
      var t = document.createElement('img');
      t.src = C.asset(s.src);
      t.alt = '';
      b.appendChild(t);
      b.addEventListener('click', function () { go(i, true); });
      thumbs.appendChild(b);
    });

    var slides = track.children;
    var buttons = thumbs.children;

    function mark(i) {
      current = i;
      Array.prototype.forEach.call(slides, function (s, k) { s.classList.toggle('is-active', k === i); });
      Array.prototype.forEach.call(buttons, function (b, k) {
        b.setAttribute('aria-current', String(k === i));
        b.tabIndex = k === i ? 0 : -1;
      });
      counter.textContent = (i + 1) + ' / ' + slides.length;
    }
    function go(i, focusThumb) {
      i = (i + slides.length) % slides.length;
      mark(i);
      if (strip.matches) track.scrollTo({ left: slides[i].offsetLeft - track.offsetLeft, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
      if (focusThumb) buttons[i].focus();
    }

    // arrow keys on the thumbnails (roving focus) and on the image itself
    thumbs.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowRight') { e.preventDefault(); go(current + 1, true); }
      if (e.key === 'ArrowLeft') { e.preventDefault(); go(current - 1, true); }
      if (e.key === 'Home') { e.preventDefault(); go(0, true); }
      if (e.key === 'End') { e.preventDefault(); go(slides.length - 1, true); }
    });
    track.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowRight') { e.preventDefault(); go(current + 1); }
      if (e.key === 'ArrowLeft') { e.preventDefault(); go(current - 1); }
    });

    // phones: swiping the strip updates the counter
    var raf;
    track.addEventListener('scroll', function () {
      if (!strip.matches) return;
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(function () {
        var i = Math.round(track.scrollLeft / track.clientWidth);
        if (i !== current && slides[i]) mark(i);
      });
    }, { passive: true });

    mark(0);
  }

  /* ---------- Technical data ---------- */
  function specRows(p) {
    if (Array.isArray(p.tech) && p.tech.length) return p.tech;
    var specs = p.specs || [];
    var find = function (re) { var s = specs.find(function (x) { return re.test(x); }); return s ? s.match(re) : null; };
    var rows = [['Típus', C.typeName(p.type)], ['Hűtőteljesítmény', C.formatKw(p.coolingKw) + ' kW']];
    var heat = find(/^Fűtés (.+)$/);
    if (heat) rows.push(['Fűtőteljesítmény', heat[1]]);
    else if (p.type === 'huto') rows.push(['Fűtés', 'Nincs, csak hűt']);
    var room = find(/^(.*m².*)$/);
    if (room) rows.push(['Ajánlott helyiségméret', room[1]]);
    if (find(/^Inverter$/)) rows.push(['Inverter', 'Igen']);
    if (find(/^Wifi$/)) rows.push(['Wifi vezérlés', 'Igen']);
    var energy = find(/^(\S+) energiaosztály$/);
    if (energy) rows.push(['Energiaosztály', energy[1]]);
    if (p.availability) rows.push(['Elérhetőség', p.availability]);
    return rows;
  }
  function buildSpecs(p) {
    var body = $('specRows');
    specRows(p).forEach(function (r) {
      var tr = document.createElement('tr');
      var th = document.createElement('th');
      th.scope = 'row';
      th.textContent = r[0];
      var td = document.createElement('td');
      td.textContent = r[1];
      tr.appendChild(th);
      tr.appendChild(td);
      body.appendChild(tr);
    });
  }

  /* ---------- Similar models: same type first, topped up with others ---------- */
  function buildSimilar(p, products) {
    var others = products.filter(function (x) { return x.id !== p.id; });
    var pick = others.filter(function (x) { return x.type === p.type; })
      .concat(others.filter(function (x) { return x.type !== p.type; }))
      .slice(0, 3);
    var grid = $('similarGrid');
    pick.forEach(function (x) { grid.appendChild(C.productCard(x)); });
  }

  /* ---------- Quantity + cart ---------- */
  function setupBuy(p) {
    if (p.available === false) {             // not orderable yet: labels instead of quantity + "Kosárba"
      var soon = function () {
        var s = document.createElement('span');
        s.className = 'buy-soon';
        s.textContent = 'Még nem elérhető';
        return s;
      };
      var form = $('buyForm');
      form.textContent = '';                 // the form stays: the sticky bar watches its position
      form.appendChild(soon());
      $('barCart').replaceWith(soon());
      var stock = document.querySelector('.buy-perks [data-perk="stock"]');   // "Raktárról" isn't true yet
      if (stock) stock.remove();
      return;
    }
    var qty = $('qty');
    function clamp(v) {
      v = Math.floor(Number(v));
      return Math.min(99, Math.max(1, isFinite(v) ? v : 1));
    }
    document.querySelectorAll('.stepper-btn').forEach(function (b) {
      b.addEventListener('click', function () {
        qty.value = clamp(Number(qty.value) + Number(b.dataset.step));
      });
    });
    qty.addEventListener('change', function () { qty.value = clamp(qty.value); });

    function add(button) {
      var n = clamp(qty.value);
      qty.value = n;
      window.ArgoCart.addFrom(p, n, button);
    }
    $('buyForm').addEventListener('submit', function (e) { e.preventDefault(); add(e.submitter || $('buyForm').querySelector('.buy-cart')); });
    $('barCart').addEventListener('click', function () { add($('barCart')); });
    window.ArgoCart.prepareButton($('buyForm').querySelector('.buy-cart'));
    window.ArgoCart.prepareButton($('barCart'));
  }

  /* ---------- Tabs: Leírás / Műszaki adatok / Szállítás és garancia ---------- */
  function setupTabs() {
    var tabs = Array.prototype.slice.call(document.querySelectorAll('.tab-btn'));
    function select(tab, focus) {
      tabs.forEach(function (t) {
        var on = t === tab;
        t.setAttribute('aria-selected', String(on));
        t.tabIndex = on ? 0 : -1;
        $(t.getAttribute('aria-controls')).hidden = !on;
      });
      if (focus) tab.focus();
    }
    tabs.forEach(function (t, i) {
      t.addEventListener('click', function () { select(t); });
      t.addEventListener('keydown', function (e) {
        var j = null;
        if (e.key === 'ArrowRight') j = (i + 1) % tabs.length;
        if (e.key === 'ArrowLeft') j = (i - 1 + tabs.length) % tabs.length;
        if (e.key === 'Home') j = 0;
        if (e.key === 'End') j = tabs.length - 1;
        if (j !== null) { e.preventDefault(); select(tabs[j], true); }
      });
    });
  }
})();
