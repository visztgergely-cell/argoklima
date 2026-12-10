/* =====================================================================
   "Szállítás és garancia" page: fills in the shipping prices from
   checkout-config.js, so this page and the checkout always match.
   The HTML holds the same values as a fallback.
     <b data-ship-price="gls">        → the option's fixed price
     <tbody data-ship-tiers="mpl">    → one row per price tier
   ===================================================================== */
(function () {
  'use strict';

  var CFG = window.ARGO_CHECKOUT;
  if (!CFG) return;

  function huf(n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + ' Ft'; }
  function option(id) { return CFG.shipping.find(function (o) { return o.id === id; }); }

  document.querySelectorAll('[data-ship-price]').forEach(function (el) {
    var o = option(el.dataset.shipPrice);
    if (o) el.textContent = huf(CFG.shippingPrice(o, 0));
  });

  document.querySelectorAll('[data-ship-tiers]').forEach(function (body) {
    var o = option(body.dataset.shipTiers);
    if (!o || !o.tiers) return;
    body.innerHTML = '';
    var from = 0;
    o.tiers.forEach(function (t) {
      var label = t.upTo == null
        ? huf(from) + ' felett'
        : (from === 0 ? '0' : String(from).replace(/\B(?=(\d{3})+(?!\d))/g, ' ')) + ' – ' + huf(t.upTo) + ' rendelési végösszegig';
      var tr = document.createElement('tr');
      var th = document.createElement('th');
      th.scope = 'row';
      th.textContent = label;
      var td = document.createElement('td');
      td.textContent = t.price ? huf(t.price) : 'Ingyenes';
      tr.appendChild(th);
      tr.appendChild(td);
      body.appendChild(tr);
      if (t.upTo != null) from = t.upTo + 1;
    });
  });
})();
