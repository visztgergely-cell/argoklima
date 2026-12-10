/* =====================================================================
   Cart page /kosar/. Lines come from the cart store (cart.js); names,
   prices and images are refreshed from /products.json when it loads.
   ===================================================================== */
(function () {
  'use strict';

  var Cart = window.ArgoCart;
  var C = window.ArgoCatalog;
  var $ = function (id) { return document.getElementById(id); };
  var list = $('cartLines');
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  var removing = {};          // ids whose row is animating out

  function money(n) { return C.formatHuf(n); }

  /* ---------- One row ---------- */
  function lineRow(item) {
    var url = C.productUrl(item);
    var li = document.createElement('li');
    li.className = 'cart-line';
    li.dataset.id = item.id;
    li.dataset.type = item.type || '';
    li.innerHTML =
      '<div class="cart-line-inner">' +
        '<a class="cart-thumb" tabindex="-1" aria-hidden="true"><img alt=""></a>' +
        '<div class="cart-info">' +
          '<a class="cart-name"></a>' +
          '<p class="cart-type"></p>' +
        '</div>' +
        '<div class="stepper cart-stepper">' +
          '<button type="button" class="stepper-btn" data-step="-1">−</button>' +
          '<input class="stepper-input" type="number" inputmode="numeric" min="1" max="99">' +
          '<button type="button" class="stepper-btn" data-step="1">+</button>' +
        '</div>' +
        '<p class="cart-price"><b></b> Ft<small></small></p>' +
        '<button type="button" class="cart-remove">Eltávolítás</button>' +
      '</div>';

    li.querySelector('.cart-thumb').href = url;
    li.querySelector('img').src = C.asset(item.image);
    var name = li.querySelector('.cart-name');
    name.href = url;
    name.textContent = item.name;
    li.querySelector('.cart-type').textContent = C.typeName(item.type);
    li.querySelector('[data-step="-1"]').setAttribute('aria-label', 'Eggyel kevesebb: ' + item.name);
    li.querySelector('[data-step="1"]').setAttribute('aria-label', 'Eggyel több: ' + item.name);
    li.querySelector('.stepper-input').setAttribute('aria-label', 'Mennyiség: ' + item.name);
    li.querySelector('.cart-remove').setAttribute('aria-label', 'Eltávolítás: ' + item.name);
    fillRow(li, item);
    return li;
  }

  // values that change: quantity, line price, unit price
  function fillRow(li, item) {
    var input = li.querySelector('.stepper-input');
    if (document.activeElement !== input) input.value = item.qty;
    li.querySelector('[data-step="-1"]').disabled = item.qty <= 1;
    li.querySelector('[data-step="1"]').disabled = item.qty >= 99;
    li.querySelector('.cart-price b').textContent = money(item.price * item.qty);
    li.querySelector('.cart-price small').textContent = item.qty > 1 ? money(item.price) + ' Ft / db' : '';
    li.querySelector('.cart-name').textContent = item.name;
    li.querySelector('img').src = C.asset(item.image);
  }

  /* ---------- Row events (delegated) ---------- */
  list.addEventListener('click', function (e) {
    var li = e.target.closest('.cart-line');
    if (!li) return;
    var id = li.dataset.id;
    var step = e.target.closest('.stepper-btn');
    if (step) {
      var line = Cart.items().find(function (i) { return i.id === id; });
      if (line) Cart.setQty(id, Math.max(1, line.qty + Number(step.dataset.step)));
      return;
    }
    if (e.target.closest('.cart-remove')) removeRow(li);
  });
  list.addEventListener('change', function (e) {
    if (!e.target.classList.contains('stepper-input')) return;
    var li = e.target.closest('.cart-line');
    var v = Math.floor(Number(e.target.value));
    Cart.setQty(li.dataset.id, isFinite(v) && v >= 1 ? v : 1);
    e.target.value = Cart.items().find(function (i) { return i.id === li.dataset.id; }).qty;
  });

  // collapse the row (~0.25s), then take it out of the cart
  function removeRow(li) {
    var id = li.dataset.id;
    if (removing[id]) return;
    removing[id] = true;
    // keep keyboard focus on the page: move it to the next row's remove link, or the summary
    var next = li.nextElementSibling || li.previousElementSibling;
    var focusTarget = next ? next.querySelector('.cart-remove') : $('summaryTitle');

    function done() {
      li.remove();
      delete removing[id];
      Cart.remove(id);
      if (focusTarget && document.body.contains(focusTarget)) {
        if (!focusTarget.matches('button, a')) focusTarget.tabIndex = -1;
        focusTarget.focus();
      }
    }
    if (reduceMotion.matches || !('animate' in li)) { done(); return; }
    li.style.overflow = 'hidden';
    var anim = li.animate(
      [{ height: li.offsetHeight + 'px', opacity: 1 }, { height: '0px', opacity: 0, paddingTop: 0, paddingBottom: 0, borderBottomWidth: 0 }],
      { duration: 250, easing: 'ease' }
    );
    anim.onfinish = done;
  }

  /* ---------- Keep the page in step with the store ---------- */
  function render() {
    var items = Cart.items();
    var empty = items.length === 0 && !Object.keys(removing).length;
    $('cartFull').hidden = empty;
    $('cartBar').hidden = empty;
    $('cartEmpty').hidden = !empty;
    document.body.classList.toggle('cart-is-empty', empty);
    if (empty) return;

    // rows: update existing, add new ones (e.g. added in another tab), drop vanished ones
    var rows = {};
    Array.prototype.forEach.call(list.children, function (li) { rows[li.dataset.id] = li; });
    items.forEach(function (item) {
      if (rows[item.id]) { fillRow(rows[item.id], item); delete rows[item.id]; }
      else list.appendChild(lineRow(item));
    });
    Object.keys(rows).forEach(function (id) { if (!removing[id]) rows[id].remove(); });

    var total = Cart.total();
    var count = Cart.count();
    $('cartTitleCount').textContent = '(' + count + ' termék)';
    $('sumSubtotal').textContent = money(total);
    $('sumTotal').textContent = money(total);
    $('barTotal').textContent = money(total);
  }

  Cart.onChange(render);
  render();

  // fresh names / prices / images from the product data
  C.load().then(function (products) { Cart.sync(products); }, function () { /* keep the stored snapshots */ });
})();
