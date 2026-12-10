/* =====================================================================
   Checkout options: shipping and payment. Edit them here: the checkout,
   the confirmation page and the "Szállítás és garancia" page all read
   the shipping prices from this file. Prices in HUF, gross (VAT included).
   ===================================================================== */
window.ARGO_CHECKOUT = {

  // "02 Szállítás". needsAddress: asks for a shipping address.
  // price: one fixed price, or tiers: by order total (the products' sum),
  //   [{ upTo: 100000, price: 5000 }, { upTo: null, price: 0 }] = 5 000 Ft up to
  //   100 000 Ft, free above. The last tier has upTo: null.
  shipping: [
    {
      id: 'gls',
      label: 'GLS házhozszállítás',
      note: 'A feladást követő munkanapon kiszállítjuk',
      price: 0,
      needsAddress: true
    },
    {
      id: 'mpl',
      label: 'MPL házhozszállítás',
      note: '[Kiszállítási idő helye]',
      tiers: [
        { upTo: 100000, price: 5000 },
        { upTo: null, price: 0 }
      ],
      needsAddress: true
    }
  ],

  // the shipping price of an option for an order total
  shippingPrice: function (opt, subtotal) {
    if (!opt.tiers) return opt.price || 0;
    for (var i = 0; i < opt.tiers.length; i++) {
      var t = opt.tiers[i];
      if (t.upTo == null || subtotal <= t.upTo) return t.price;
    }
    return 0;
  },

  // "03 Fizetés". fee is added to the total when chosen.
  payment: [
    {
      id: 'card',
      label: 'Bankkártya',
      note: 'Online, a SimplePay biztonságos oldalán',
      fee: 0
    },
    {
      id: 'cod',
      label: 'Utánvét',
      note: 'Fizetés átvételkor, készpénzzel vagy kártyával',
      fee: 990                     // PLACEHOLDER
    },
    {
      id: 'transfer',
      label: 'Átutalás',
      note: 'Az utalási adatokat e-mailben küldjük',
      fee: 0
    }
  ]
};
