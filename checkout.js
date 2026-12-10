/* =====================================================================
   Checkout /penztar/. Reads the cart (cart.js) and the shipping/payment
   options (checkout-config.js). On success the order is handed to
   /koszonjuk/ through sessionStorage and the cart is cleared.
   ===================================================================== */
(function () {
  'use strict';

  var Cart = window.ArgoCart;
  var C = window.ArgoCatalog;
  var CFG = window.ARGO_CHECKOUT;
  var $ = function (id) { return document.getElementById(id); };
  var form = $('coForm');
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  var submitting = false;

  function money(n) { return C.formatHuf(n); }

  /* =================================================================
     Placeholder: send the order.
     TODO: connect the payment provider and the XXL Klíma order system here.
       1. POST `order` to the order system (XXL Klíma) and get back the real
          order number.
       2. For "Bankkártya", start the payment with the provider and redirect
          to its page; it returns to /koszonjuk/ after a successful payment.
       3. Reject the promise on any failure: the form shows an error.
     Until then it resolves at once with a placeholder order number.
     ================================================================= */
  function placeOrder(order) {
    var d = new Date();
    var stamp = d.getFullYear() + String(d.getMonth() + 1).padStart(2, '0') + String(d.getDate()).padStart(2, '0');
    var placeholderNumber = 'AC-' + stamp + '-' + String(Math.floor(Math.random() * 10000)).padStart(4, '0');
    return Promise.resolve({ orderNumber: placeholderNumber });
  }

  /* ---------- Options from the config ---------- */
  function optionRow(group, opt, i, priceText) {
    var label = document.createElement('label');
    label.className = 'co-option';
    label.innerHTML =
      '<input type="radio">' +
      '<span class="co-option-text"><b></b><small></small></span>' +
      '<span class="co-option-price"></span>';
    var input = label.querySelector('input');
    input.name = group;
    input.value = opt.id;
    input.checked = i === 0;
    label.querySelector('b').textContent = opt.label;
    label.querySelector('small').textContent = opt.note || '';
    label.querySelector('.co-option-price').textContent = priceText;
    return label;
  }
  // shipping can depend on the order total (MPL tiers in checkout-config.js)
  function shipPrice(o) { return CFG.shippingPrice(o, Cart.total()); }
  function shipPriceText(o) { var p = shipPrice(o); return p ? money(p) + ' Ft' : 'Ingyenes'; }
  CFG.shipping.forEach(function (o, i) {
    $('shippingOptions').appendChild(optionRow('shipping', o, i, shipPriceText(o)));
  });
  CFG.payment.forEach(function (o, i) {
    $('paymentOptions').appendChild(optionRow('payment', o, i, o.fee ? '+' + money(o.fee) + ' Ft' : ''));
  });

  function chosen(group) {
    var input = form.querySelector('input[name="' + group + '"]:checked');
    var list = group === 'shipping' ? CFG.shipping : CFG.payment;
    return list.find(function (o) { return input && o.id === input.value; }) || list[0];
  }

  /* ---------- Show / hide dependent parts ---------- */
  function reveal(el, show, toggle) {
    el.hidden = !show;
    if (toggle) toggle.setAttribute('aria-expanded', String(show));
  }
  function updateVisibility() {
    reveal($('companyFields'), $('f-company').checked, $('f-company'));
    var ship = chosen('shipping');
    reveal($('shipAddressBlock'), ship.needsAddress);
    reveal($('shipFields'), ship.needsAddress && !$('s-same').checked, $('s-same'));
  }
  form.addEventListener('change', function (e) {
    if (e.target.matches('#f-company, #s-same, input[name="shipping"], input[name="payment"]')) {
      updateVisibility();
      renderSummary();
    }
  });

  /* ---------- Validation ---------- */
  var EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  var need = function (msg) { return function (v) { return v ? '' : msg; }; };
  var RULES = {
    'f-name': need('Add meg a neved.'),
    'f-email': function (v) { return !v ? 'Add meg az e-mail címed.' : EMAIL.test(v) ? '' : 'Ez nem érvényes e-mail cím. Példa: te@email.hu'; },
    'f-phone': function (v) {
      if (!v) return 'Add meg a telefonszámod.';
      var digits = v.replace(/\D/g, '');
      return /^[+\d\s\-\/()]+$/.test(v) && digits.length >= 9 && digits.length <= 13 ? '' : 'Ellenőrizd a telefonszámot. Példa: +36 30 123 4567';
    },
    'f-company-name': need('Add meg a cég nevét.'),
    'f-tax': function (v) { return !v ? 'Add meg az adószámot.' : /^\d{8}-?\d-?\d{2}$/.test(v) ? '' : 'Az adószám formátuma: 12345678-1-12'; },
    'b-zip': zip, 's-zip': zip,
    'b-city': need('Add meg a települést.'), 's-city': need('Add meg a települést.'),
    'b-street': need('Add meg az utcát.'), 's-street': need('Add meg az utcát.'),
    'b-house': need('Add meg a házszámot.'), 's-house': need('Add meg a házszámot.')
  };
  function zip(v) { return !v ? 'Add meg az irányítószámot.' : /^\d{4}$/.test(v) ? '' : 'Az irányítószám 4 számjegy.'; }

  var touched = {};
  Object.keys(RULES).forEach(function (id) { $(id).setAttribute('aria-describedby', id + '-err'); });

  // a field counts only while it is shown
  function active(el) { return !el.closest('[hidden]'); }

  function check(id) {
    var el = $(id);
    var msg = '';
    if (id === 'f-terms') msg = el.checked ? '' : 'A megrendeléshez fogadd el az ÁSZF-et és az adatkezelési tájékoztatót.';
    else if (active(el)) msg = RULES[id](el.value.trim());
    $(id + '-err').textContent = msg;
    if (msg) el.setAttribute('aria-invalid', 'true');
    else el.removeAttribute('aria-invalid');
    return !msg;
  }

  // live: check when leaving a field, then on every keystroke once it has been checked
  form.addEventListener('focusout', function (e) {
    var id = e.target.id;
    if (!RULES[id] || !e.target.value.trim()) return;   // don't scold an untouched empty field
    touched[id] = true;
    check(id);
  });
  form.addEventListener('input', function (e) {
    if (touched[e.target.id]) check(e.target.id);
  });
  $('f-terms').addEventListener('change', function () { check('f-terms'); });

  /* ---------- Summary ---------- */
  function totals() {
    var subtotal = Cart.total();
    var ship = chosen('shipping');
    var pay = chosen('payment');
    var shipCost = CFG.shippingPrice(ship, subtotal);
    return { subtotal: subtotal, ship: ship, shipPrice: shipCost, pay: pay, total: subtotal + shipCost + (pay.fee || 0) };
  }

  function renderSummary() {
    var items = Cart.items();
    var list = $('coLines');
    list.innerHTML = '';
    items.forEach(function (i) {
      var li = document.createElement('li');
      li.className = 'co-line';
      li.dataset.type = i.type || '';
      li.innerHTML = '<span class="cart-thumb co-thumb"><img alt=""></span><span class="co-line-text"><b></b><small></small></span><span class="co-line-price"></span>';
      li.querySelector('img').src = C.asset(i.image);
      li.querySelector('b').textContent = i.name;
      li.querySelector('small').textContent = i.qty + ' × ' + money(i.price) + ' Ft';
      li.querySelector('.co-line-price').textContent = money(i.price * i.qty) + ' Ft';
      list.appendChild(li);
    });
    var t = totals();
    $('coSubtotal').textContent = money(t.subtotal);
    $('coShipping').textContent = t.ship.label + ': ' + (t.shipPrice ? money(t.shipPrice) + ' Ft' : 'ingyenes');
    $('shippingOptions').querySelectorAll('input').forEach(function (input) {
      var o = CFG.shipping.find(function (x) { return x.id === input.value; });
      if (o) input.closest('.co-option').querySelector('.co-option-price').textContent = shipPriceText(o);
    });
    $('coFeeRow').hidden = !t.pay.fee;
    $('coFeeLabel').textContent = t.pay.label + ' díja';
    $('coFee').textContent = money(t.pay.fee || 0);
    $('coTotal').textContent = money(t.total);
    $('coToggleTotal').textContent = money(t.total);
    $('coToggleCount').textContent = '(' + Cart.count() + ' termék)';
  }

  // phones: the summary opens and closes on top of the form
  $('coSummaryToggle').addEventListener('click', function () {
    var open = $('coSummary').classList.toggle('is-open');
    this.setAttribute('aria-expanded', String(open));
  });

  /* ---------- Cart state ---------- */
  function renderAll() {
    if (submitting) return;
    var empty = Cart.count() === 0;
    $('coLayout').hidden = empty;
    $('coEmpty').hidden = !empty;
    if (!empty) renderSummary();
  }
  Cart.onChange(renderAll);
  updateVisibility();
  renderAll();
  C.load().then(function (products) { Cart.sync(products); }, function () {});

  /* ---------- Submit ---------- */
  function val(id) { return $(id).value.trim(); }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    if (submitting) return;
    $('coSubmitErr').textContent = '';

    var ids = Object.keys(RULES).concat('f-terms');
    var firstBad = null;
    ids.forEach(function (id) {
      touched[id] = true;
      if (!check(id) && !firstBad) firstBad = $(id);
    });
    if (firstBad) {
      firstBad.closest('.field, .co-final, .co-check').scrollIntoView({ block: 'center', behavior: reduceMotion.matches ? 'auto' : 'smooth' });
      firstBad.focus({ preventScroll: true });
      return;
    }

    var t = totals();
    var billing = { zip: val('b-zip'), city: val('b-city'), street: val('b-street'), house: val('b-house') };
    var order = {
      createdAt: new Date().toISOString(),
      customer: {
        name: val('f-name'), email: val('f-email'), phone: val('f-phone'),
        company: $('f-company').checked ? { name: val('f-company-name'), taxNumber: val('f-tax') } : null
      },
      billingAddress: billing,
      shipping: {
        id: t.ship.id, label: t.ship.label, note: t.ship.note, price: t.shipPrice,
        address: !t.ship.needsAddress ? null
          : $('s-same').checked ? billing
          : { zip: val('s-zip'), city: val('s-city'), street: val('s-street'), house: val('s-house') }
      },
      payment: { id: t.pay.id, label: t.pay.label, note: t.pay.note, fee: t.pay.fee || 0 },
      lines: Cart.items(),
      subtotal: t.subtotal,
      total: t.total
    };

    submitting = true;
    var btn = $('coSubmit');
    btn.disabled = true;
    btn.setAttribute('aria-busy', 'true');

    placeOrder(order).then(function (res) {
      order.orderNumber = res.orderNumber;
      try { sessionStorage.setItem('argo-last-order', JSON.stringify(order)); } catch (err) { /* page still works, without details */ }
      Cart.clear();
      window.location.href = '../koszonjuk/';
    }, function () {
      submitting = false;
      btn.disabled = false;
      btn.removeAttribute('aria-busy');
      $('coSubmitErr').textContent = 'A rendelést most nem sikerült elküldeni. Próbáld újra pár perc múlva, vagy hívj minket: [+36 XX XXX XXXX].';
    });
  });
})();
