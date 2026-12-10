/* =====================================================================
   Shared product helpers: data loading, formatting and the product card.
   Data: products.json in the site base (the single source). API: window.ArgoCatalog
   ===================================================================== */
(function () {
  'use strict';

  var TYPE_NAMES = { 'huto': 'Hűtő', 'huto-futo': 'Hűtő-fűtő', 'kulteri-nelkul': 'Kültéri egység nélkül' };
  var loading = null;

  // Site base = the folder this script is served from ("/" locally, "/argoklima/" on GitHub Pages)
  var BASE = (function () {
    var s = document.currentScript && document.currentScript.src;
    return s ? s.replace(/[^\/]*([?#].*)?$/, '') : new URL('./', location.href).href;
  })();

  function load() {
    if (!loading) {
      loading = fetch(BASE + 'products.json')
        .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
        .then(function (data) { return data.products; });
    }
    return loading;
  }

  function formatHuf(n) {
    return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  }
  function formatKw(n) {
    return String(n).replace('.', ',');
  }
  // products.json stores paths relative to the site base
  function asset(path) {
    return /^(https?:)?\//.test(path) ? path : BASE + path;
  }
  // Product photo: 4:3 transparent cut-outs, 640x480 (image) and 1280x960 (image2x).
  // sizes = how wide the image is shown, so the browser picks the sharp one when it is large.
  function productImage(img, p, sizes) {
    img.src = asset(p.image);
    if (p.image2x) {
      img.srcset = asset(p.image) + ' 640w, ' + asset(p.image2x) + ' 1280w';
      img.sizes = sizes || '400px';
    }
    return img;
  }
  // termek/?slug=<slug> (works on any static host, no rewrite needed); the slug is the product id
  function productUrl(p) {
    return BASE + 'termek/?slug=' + encodeURIComponent(p.slug || p.id);
  }

  function productCard(p) {
    var url = productUrl(p);
    var card = document.createElement('article');
    card.className = 'product';
    card.dataset.type = p.type;

    var well = document.createElement('a');
    well.className = 'product-well';
    well.href = url;
    well.tabIndex = -1;                      // "Részletek" is the keyboard target
    well.setAttribute('aria-hidden', 'true');
    var img = document.createElement('img');
    productImage(img, p, '(min-width: 900px) 34vw, (min-width: 600px) 50vw, 100vw');
    img.alt = '';
    img.loading = 'lazy';
    well.appendChild(img);

    var body = document.createElement('div');
    body.className = 'product-body';
    body.innerHTML =
      '<p class="product-kw"><b></b><span>kW</span></p>' +
      '<h3 class="product-name"></h3>' +
      '<p class="product-desc"></p>' +
      '<ul class="product-specs"></ul>' +
      '<div class="product-foot">' +
        '<p class="product-price"><b></b><small>Ft-tól</small></p>' +
        '<p class="product-stock"></p>' +
        '<div class="product-actions">' +
          '<div class="product-links"><a class="product-more">Részletek <span aria-hidden="true">→</span></a></div>' +
          '<button type="button" class="product-cart">Kosárba</button>' +
        '</div>' +
      '</div>';
    body.querySelector('.product-kw b').textContent = formatKw(p.coolingKw);
    body.querySelector('.product-kw').setAttribute('aria-label', formatKw(p.coolingKw) + ' kW hűtés');
    body.querySelector('.product-name').textContent = p.name;
    body.querySelector('.product-desc').textContent = p.summary || '';
    var specs = body.querySelector('.product-specs');
    (p.highlights || []).forEach(function (s) {
      var li = document.createElement('li');
      li.textContent = s;
      specs.appendChild(li);
    });
    body.querySelector('.product-price b').textContent = formatHuf(p.price);
    if (p.priceOriginal) {
      var was = document.createElement('s');
      was.textContent = formatHuf(p.priceOriginal) + ' Ft';
      body.querySelector('.product-price').appendChild(was);
    }
    body.querySelector('.product-stock').textContent = p.availability || '';
    var more = body.querySelector('.product-more');
    more.href = url;
    more.setAttribute('aria-label', 'Részletek: ' + p.name);
    if (window.ArgoCompare) {                 // "Összehasonlítás" toggle; the "max 3" note goes under the actions
      more.parentNode.appendChild(window.ArgoCompare.toggle(p, 'card', body.querySelector('.product-foot')));
    }
    var cart = body.querySelector('.product-cart');
    if (p.available === false) {             // not orderable yet: a label instead of the cart button
      var soon = document.createElement('span');
      soon.className = 'product-soon';
      soon.textContent = 'Még nem elérhető';
      cart.replaceWith(soon);
    } else {
      cart.setAttribute('aria-label', 'Kosárba: ' + p.name);
      if (window.ArgoCart) window.ArgoCart.prepareButton(cart);   // checkmark + live region ready before the first click
      cart.addEventListener('click', function () {
        if (!window.ArgoCart) return;
        window.ArgoCart.addFrom(p, 1, cart);
      });
    }

    // the whole card opens the product page (links and the cart button keep their own action)
    card.addEventListener('click', function (e) {
      if (e.target.closest('a, button')) return;
      if (window.getSelection && String(window.getSelection())) return;   // let people select text
      window.location.href = url;
    });

    card.appendChild(well);
    card.appendChild(body);
    return card;
  }

  window.ArgoCatalog = {
    base: BASE,
    load: load,
    typeName: function (t) { return TYPE_NAMES[t] || t; },
    formatHuf: formatHuf,
    formatKw: formatKw,
    asset: asset,
    productImage: productImage,
    productUrl: productUrl,
    productCard: productCard
  };
})();
