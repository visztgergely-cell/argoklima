/* =====================================================================
   "Melyik való neked?" configurator – the rules.
   The products come from /products.json (type, coolingKw, heatingKw,
   maxArea, available, price, slug). Edit this file to tweak the logic.
   ===================================================================== */
window.ARGO_CONFIG = {

  // 1. Required cooling power
  //    area     = length × width (m²)
  //    required = area × kwPerM2 × sunFactor × roomsFactor
  kwPerM2: 0.1,                 // kW per m², assumes a 2,6 m ceiling

  // "Mennyire süt be a nap?"
  sunFactor: {
    low: 0.9,    // Alig      (kevés)
    mid: 1.0,    // Közepesen (közepes)
    high: 1.2    // Erősen    (sok)
  },

  // "Hány szobát szeretnél hűteni?"
  roomsFactor: {
    1: 1.0,      // Egyet
    2: 1.6,      // Kettőt              (+60%)
    3: 2.2       // Hármat vagy többet  (+120%)
  },

  // 2. "Hűtés / fűtés": does the product have to heat (heatingKw > 0)?
  needsHeating: {
    cool: false, // Csak hűtés       → every product
    heat: true,  // Csak fűtés       → only products that heat
    both: true   // Hűtés és fűtés is → only products that heat
  },

  // 3–4. Candidates: coolingKw >= required AND maxArea >= area, products that
  //      are not available yet included. Order: smallest sufficient coolingKw,
  //      then available first, then cheapest. Shown: the best match + up to
  //      two alternatives (a cheaper-or-equal one and a more powerful one).
  maxAlternatives: 2,

  // 5. "Nincs pontos találat" contact link
  contactUrl: 'mailto:info@xxl-klima.hu',

  // Texts
  text: {
    best: 'Neked ajánljuk',
    availableNow: 'Most kapható',
    cheaper: 'Olcsóbb',
    sameprice: 'Ugyanannyiért',
    stronger: 'Erősebb',
    strongest: 'A legerősebb',
    multiTitle: 'Ehhez több készülék kell',
    multiNote: 'A szükséges {kw} kW-ot egy gép nem bírja. Számolj több készülékkel (szobánként egy géppel), vagy írj nekünk, és segítünk összeállítani.',
    noneTitle: 'Nincs pontos találat',
    noneNote: 'Erre a helyzetre nincs pontosan illő gépünk. Írj nekünk, és segítünk választani.',
    contact: 'Írj nekünk'
  }
};
