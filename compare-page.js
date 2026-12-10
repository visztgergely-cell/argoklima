/* =====================================================================
   Compare page (osszehasonlitas/): one column per product in the compare
   list, a sticky label column, main values first, then the union of every
   product's `specs` labels in their source order. "Csak a különbségek"
   hides rows where every product has the same value.
   ===================================================================== */
(function () {
  'use strict';

  var C = window.ArgoCatalog;
  var S = window.ArgoCompare;
  var $ = function (id) { return document.getElementById(id); };
  var products = [];
  var DASH = '–';

  function yesNo(v) { return v ? 'Igen' : 'Nem'; }

  // the main values, in our own wording; the same labels from `specs` are not repeated below
  var MAIN = [
    { label: 'Hűtőteljesítmény', get: function (p) { return C.formatKw(p.coolingKw) + ' kW'; } },
    { label: 'Fűtőteljesítmény', get: function (p) { return p.heatingKw ? C.formatKw(p.heatingKw) + ' kW' : 'Nincs, csak hűt'; } },
    { label: 'Helyiség méret', get: function (p) { return p.maxArea ? p.maxArea + ' m²-ig' : DASH; } },
    { label: 'Inverter', get: function (p) { return yesNo(p.inverter); } },
    { label: 'Wifi', get: function (p) { return yesNo(p.wifi); } }
  ];

  function specValue(p, label) {
    var row = (p.specs || []).find(function (r) { return r.label === label; });
    return row ? row.value : DASH;
  }

  function selected() {
    var byId = {};
    products.forEach(function (p) { byId[p.id] = p; });
    return S.items().map(function (i) { return byId[i.id]; }).filter(Boolean);
  }

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }

  function productHead(p) {
    var th = el('th', 'cmp-prod');
    th.scope = 'col';
    th.dataset.type = p.type;

    var well = el('a', 'cmp-well');
    well.href = C.productUrl(p);
    well.tabIndex = -1;
    well.setAttribute('aria-hidden', 'true');
    var img = el('img');
    C.productImage(img, p, '(min-width: 700px) 300px, 70vw');
    img.alt = '';
    well.appendChild(img);

    var name = el('a', 'cmp-name', p.name);
    name.href = C.productUrl(p);

    var price = el('p', 'cmp-price');
    price.appendChild(el('b', null, C.formatHuf(p.price)));
    price.appendChild(document.createTextNode(' Ft'));
    if (p.priceOriginal) price.appendChild(el('s', null, C.formatHuf(p.priceOriginal) + ' Ft'));

    var act;
    if (p.available === false) {
      act = el('span', 'product-soon', 'Még nem elérhető');
    } else {
      act = el('button', 'product-cart', 'Kosárba');
      act.type = 'button';
      act.setAttribute('aria-label', 'Kosárba: ' + p.name);
      if (window.ArgoCart) window.ArgoCart.prepareButton(act);
      act.addEventListener('click', function () { if (window.ArgoCart) window.ArgoCart.addFrom(p, 1, act); });
    }

    var rm = el('button', 'cmp-remove', 'Eltávolítás');
    rm.type = 'button';
    rm.setAttribute('aria-label', 'Eltávolítás az összehasonlításból: ' + p.name);
    rm.addEventListener('click', function () { S.remove(p.id); });

    [well, name, price, act, rm].forEach(function (n) { th.appendChild(n); });
    return th;
  }

  function groupRow(title, cols) {
    var tr = el('tr', 'cmp-group');
    var th = el('th');
    th.scope = 'colgroup';
    th.colSpan = cols + 1;
    th.appendChild(el('span', null, title));
    tr.appendChild(th);
    return tr;
  }

  function dataRow(label, values) {
    var tr = el('tr', 'cmp-row');
    var th = el('th', null, label);
    th.scope = 'row';
    tr.appendChild(th);
    values.forEach(function (v) { tr.appendChild(el('td', v === DASH ? 'is-empty' : null, v)); });
    var first = values[0];
    tr.dataset.same = values.every(function (v) { return v === first; }) ? 'true' : 'false';
    return tr;
  }

  function render() {
    var list = selected();
    if (!list.length) { location.href = C.base + '#kinalat'; return; }   // nothing left: back to the products
    var enough = list.length >= 2;
    $('cmpEmpty').hidden = enough;
    $('cmpScroll').hidden = !enough;
    $('cmpDiffWrap').hidden = !enough;
    var table = $('cmpTable');
    while (table.rows.length) table.deleteRow(0);
    Array.prototype.slice.call(table.querySelectorAll('thead, tbody, colgroup')).forEach(function (n) { n.remove(); });
    if (!enough) return;

    table.style.setProperty('--cmp-cols', list.length);
    var head = el('thead');
    var hr = el('tr');
    var corner = el('td', 'cmp-corner');
    hr.appendChild(corner);
    list.forEach(function (p) { hr.appendChild(productHead(p)); });
    head.appendChild(hr);
    table.appendChild(head);

    var main = el('tbody');
    main.appendChild(groupRow('Fő adatok', list.length));
    MAIN.forEach(function (m) { main.appendChild(dataRow(m.label, list.map(m.get))); });
    table.appendChild(main);

    // union of the `specs` labels, first-seen order, minus the ones the main rows already show
    var taken = {};
    MAIN.forEach(function (m) { taken[m.label] = true; });
    var labels = [];
    list.forEach(function (p) {
      (p.specs || []).forEach(function (r) {
        if (!taken[r.label]) { taken[r.label] = true; labels.push(r.label); }
      });
    });
    if (labels.length) {
      var tech = el('tbody');
      tech.appendChild(groupRow('Műszaki adatok', list.length));
      labels.forEach(function (l) { tech.appendChild(dataRow(l, list.map(function (p) { return specValue(p, l); }))); });
      table.appendChild(tech);
    }
    applyDiff();
  }

  function applyDiff() {
    var only = $('cmpDiff').checked;
    $('cmpTable').querySelectorAll('tbody').forEach(function (body) {
      var shown = 0;
      body.querySelectorAll('.cmp-row').forEach(function (tr) {
        tr.hidden = only && tr.dataset.same === 'true';
        if (!tr.hidden) shown++;
      });
      var g = body.querySelector('.cmp-group');
      if (g) g.hidden = shown === 0;
    });
  }
  $('cmpDiff').addEventListener('change', applyDiff);

  C.load().then(function (all) {
    products = all;
    S.sync(all);
    S.onChange(render);
    render();
  }, function () {
    $('cmpEmpty').hidden = false;
    $('cmpEmpty').querySelector('p').textContent = 'A termékadatok most nem töltődtek be. Frissítsd az oldalt.';
  });
})();
