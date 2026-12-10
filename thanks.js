/* Confirmation page /koszonjuk/: shows the order the checkout stored in sessionStorage. */
(function () {
  'use strict';

  var C = window.ArgoCatalog;
  var $ = function (id) { return document.getElementById(id); };
  var money = function (n) { return C.formatHuf(n); };

  var order = null;
  try { order = JSON.parse(sessionStorage.getItem('argo-last-order')); } catch (e) { order = null; }
  if (!order || !order.lines) { $('tyNone').hidden = false; return; }

  function address(a) {
    return a.zip + ' ' + a.city + ', ' + a.street + ' ' + a.house;
  }

  $('tyNumber').textContent = order.orderNumber;   // placeholder until the order system returns real numbers

  $('tyShip').textContent = order.shipping.label;
  $('tyShipDetail').textContent = order.shipping.address ? address(order.shipping.address) : (order.shipping.note || '');
  $('tyPay').textContent = order.payment.label;
  $('tyPayDetail').textContent = order.payment.note || '';

  order.lines.forEach(function (i) {
    var li = document.createElement('li');
    li.className = 'co-line';
    li.dataset.type = i.type || '';
    li.innerHTML = '<span class="cart-thumb co-thumb"><img alt=""></span><span class="co-line-text"><b></b><small></small></span><span class="co-line-price"></span>';
    li.querySelector('img').src = C.asset(i.image);
    li.querySelector('b').textContent = i.name;
    li.querySelector('small').textContent = i.qty + ' × ' + money(i.price) + ' Ft';
    li.querySelector('.co-line-price').textContent = money(i.price * i.qty) + ' Ft';
    $('tyLines').appendChild(li);
  });
  $('tySubtotal').textContent = money(order.subtotal);
  $('tyShipPrice').textContent = order.shipping.price ? money(order.shipping.price) + ' Ft' : 'ingyenes';
  $('tyFeeRow').hidden = !order.payment.fee;
  $('tyFeeLabel').textContent = order.payment.label + ' díja';
  $('tyFee').textContent = money(order.payment.fee || 0);
  $('tyTotal').textContent = money(order.total);

  document.title = 'Köszönjük a rendelésed (' + order.orderNumber + ') – Argoclima Magyarország';
  $('tyOrder').hidden = false;
})();
