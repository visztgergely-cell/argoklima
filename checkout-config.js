/* =====================================================================
   Checkout options: shipping and payment. ALL PRICES AND TEXTS ARE
   PLACEHOLDERS – edit them here, the checkout and confirmation pages
   read everything from this file. Prices in HUF, gross (VAT included).
   ===================================================================== */
window.ARGO_CHECKOUT = {

  // "02 Szállítás". needsAddress: asks for a shipping address.
  shipping: [
    {
      id: 'delivery',
      label: 'Házhozszállítás',
      note: '[X] munkanapon belül, futárral',
      price: 4990,                 // PLACEHOLDER
      needsAddress: true
    },
    {
      id: 'pickup',
      label: 'Személyes átvétel',
      note: '[Átvételi pont címe, nyitvatartás]',
      price: 0,                    // PLACEHOLDER
      needsAddress: false
    }
  ],

  // "03 Fizetés". fee is added to the total when chosen.
  payment: [
    {
      id: 'card',
      label: 'Bankkártya',
      note: 'Online, a [fizetési szolgáltató] biztonságos oldalán',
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
