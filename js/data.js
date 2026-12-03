// Données d'EXEMPLE (inspiration). À remplacer par une vraie API / base de données.
// Visuels : assets/photos/*.svg (illustrations). Pour de vraies photos libres de droits,
// déposer un .jpg dans assets/photos/ et changer le chemin "photo" ci-dessous (+ crédit photographe).
window.DESTINATIONS = [
  { id: "santorini", cc: "GR", currency: "EUR", lat: 36.39, lon: 25.46, months: [5, 10],
    name: { fr: "Santorin", en: "Santorini", es: "Santorini", de: "Santorin", it: "Santorini", ar: "سانتوريني" },
    photo: "assets/photos/santorini.svg", gradient: "linear-gradient(135deg,#7FC8D6,#2B6F8F 60%,#12303F)",
    text: { fr: "Villages blancs, falaises et couchers de soleil sur la caldeira.", en: "White villages, cliffs and sunsets over the caldera.",
      es: "Pueblos blancos, acantilados y atardeceres sobre la caldera.", de: "Weiße Dörfer, Klippen und Sonnenuntergänge über der Caldera.",
      it: "Villaggi bianchi, scogliere e tramonti sulla caldera.", ar: "قرى بيضاء ومنحدرات وغروب الشمس فوق الكالديرا." } },
  { id: "marrakech", cc: "MA", currency: "MAD", lat: 31.63, lon: -8.01, months: [3, 5],
    name: { fr: "Marrakech", en: "Marrakech", es: "Marrakech", de: "Marrakesch", it: "Marrakech", ar: "مراكش" },
    photo: "assets/photos/marrakech.svg", gradient: "linear-gradient(135deg,#E9D8B4,#B98A4E 55%,#5A3E24)",
    text: { fr: "Médina, jardins et riads au pied de l'Atlas.", en: "Medina, gardens and riads at the foot of the Atlas.",
      es: "Medina, jardines y riads a los pies del Atlas.", de: "Medina, Gärten und Riads am Fuß des Atlas.",
      it: "Medina, giardini e riad ai piedi dell'Atlante.", ar: "مدينة قديمة وحدائق ورياضات عند سفح الأطلس." } },
  { id: "istanbul", cc: "TR", currency: "TRY", lat: 41.01, lon: 28.98, months: [4, 6],
    name: { fr: "Istanbul", en: "Istanbul", es: "Estambul", de: "Istanbul", it: "Istanbul", ar: "إسطنبول" },
    photo: "assets/photos/istanbul.svg", gradient: "linear-gradient(135deg,#F2A65A,#C8553D 45%,#2B4A6F)",
    text: { fr: "Deux continents, bazars, mosquées et croisières sur le Bosphore.", en: "Two continents, bazaars, mosques and Bosphorus cruises.",
      es: "Dos continentes, bazares, mezquitas y cruceros por el Bósforo.", de: "Zwei Kontinente, Basare, Moscheen und Bosporus-Fahrten.",
      it: "Due continenti, bazar, moschee e crociere sul Bosforo.", ar: "قارتان وأسواق ومساجد ورحلات على البوسفور." } },
  { id: "lisbon", cc: "PT", currency: "EUR", lat: 38.72, lon: -9.14, months: [4, 10],
    name: { fr: "Lisbonne", en: "Lisbon", es: "Lisboa", de: "Lissabon", it: "Lisbona", ar: "لشبونة" },
    photo: "assets/photos/lisbon.svg", gradient: "linear-gradient(135deg,#F7D794,#E1894F 55%,#33506B)",
    text: { fr: "Tramways, azulejos et collines face au Tage.", en: "Trams, azulejos and hills facing the Tagus.",
      es: "Tranvías, azulejos y colinas frente al Tajo.", de: "Straßenbahnen, Azulejos und Hügel am Tejo.",
      it: "Tram, azulejos e colline sul Tago.", ar: "ترامات وبلاط أزوليجو وتلال أمام نهر تاجة." } }
];

window.INTERESTS = ["beach", "culture", "food", "nature", "city", "adventure"];

window.BUDGET_SPLIT = [
  { key: "transport", pct: 40 }, { key: "stay", pct: 30 },
  { key: "activities", pct: 15 }, { key: "meals", pct: 15 }
];
