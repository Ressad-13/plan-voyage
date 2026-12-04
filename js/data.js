// Données d'EXEMPLE (inspiration). À remplacer par une vraie API / base de données.
// Photos : Wikimedia Commons, licences libres (CC BY-SA). Chaque photo DOIT garder son crédit
// (auteur, licence, lien source) dans PHOTO_CREDITS ci-dessous ; voir aussi assets/photos/CREDITS.md.
// "visaUrl" : site officiel des visas (Schengen : page de la Commission européenne ; Portugal : portail officiel).
// "iata" : code IATA réel de l'aéroport ou de la ville (pour la recherche de vols).
window.DESTINATIONS = [
  { id: "santorini", visaUrl: "https://home-affairs.ec.europa.eu/policies/schengen-borders-and-visa/visa-policy_en", iata: "JTR", cc: "GR", currency: "EUR", lat: 36.39, lon: 25.46, months: [5, 10],
    name: { fr: "Santorin", en: "Santorini", es: "Santorini", de: "Santorin", it: "Santorini", ar: "سانتوريني" },
    photo: "assets/photos/santorini.jpg", gradient: "linear-gradient(135deg,#7FC8D6,#2B6F8F 60%,#12303F)",
    text: { fr: "Villages blancs, falaises et couchers de soleil sur la caldeira.", en: "White villages, cliffs and sunsets over the caldera.",
      es: "Pueblos blancos, acantilados y atardeceres sobre la caldera.", de: "Weiße Dörfer, Klippen und Sonnenuntergänge über der Caldera.",
      it: "Villaggi bianchi, scogliere e tramonti sulla caldera.", ar: "قرى بيضاء ومنحدرات وغروب الشمس فوق الكالديرا." } },
  { id: "marrakech", visaUrl: "https://www.acces-maroc.ma", iata: "RAK", cc: "MA", currency: "MAD", lat: 31.63, lon: -8.01, months: [3, 5],
    name: { fr: "Marrakech", en: "Marrakech", es: "Marrakech", de: "Marrakesch", it: "Marrakech", ar: "مراكش" },
    photo: "assets/photos/marrakech.jpg", gradient: "linear-gradient(135deg,#E9D8B4,#B98A4E 55%,#5A3E24)",
    text: { fr: "Médina, jardins et riads au pied de l'Atlas.", en: "Medina, gardens and riads at the foot of the Atlas.",
      es: "Medina, jardines y riads a los pies del Atlas.", de: "Medina, Gärten und Riads am Fuß des Atlas.",
      it: "Medina, giardini e riad ai piedi dell'Atlante.", ar: "مدينة قديمة وحدائق ورياضات عند سفح الأطلس." } },
  { id: "istanbul", visaUrl: "https://www.evisa.gov.tr", iata: "IST", cc: "TR", currency: "TRY", lat: 41.01, lon: 28.98, months: [4, 6],
    name: { fr: "Istanbul", en: "Istanbul", es: "Estambul", de: "Istanbul", it: "Istanbul", ar: "إسطنبول" },
    photo: "assets/photos/istanbul.jpg", gradient: "linear-gradient(135deg,#F2A65A,#C8553D 45%,#2B4A6F)",
    text: { fr: "Deux continents, bazars, mosquées et croisières sur le Bosphore.", en: "Two continents, bazaars, mosques and Bosphorus cruises.",
      es: "Dos continentes, bazares, mezquitas y cruceros por el Bósforo.", de: "Zwei Kontinente, Basare, Moscheen und Bosporus-Fahrten.",
      it: "Due continenti, bazar, moschee e crociere sul Bosforo.", ar: "قارتان وأسواق ومساجد ورحلات على البوسفور." } },
  { id: "lisbon", visaUrl: "https://vistos.mne.gov.pt", iata: "LIS", cc: "PT", currency: "EUR", lat: 38.72, lon: -9.14, months: [4, 10],
    name: { fr: "Lisbonne", en: "Lisbon", es: "Lisboa", de: "Lissabon", it: "Lisbona", ar: "لشبونة" },
    photo: "assets/photos/lisbon.jpg", gradient: "linear-gradient(135deg,#F7D794,#E1894F 55%,#33506B)",
    text: { fr: "Tramways, azulejos et collines face au Tage.", en: "Trams, azulejos and hills facing the Tagus.",
      es: "Tranvías, azulejos y colinas frente al Tajo.", de: "Straßenbahnen, Azulejos und Hügel am Tejo.",
      it: "Tram, azulejos e colline sul Tago.", ar: "ترامات وبلاط أزوليجو وتلال أمام نهر تاجة." } }
];

window.INTERESTS = ["beach", "culture", "food", "nature", "city", "adventure"];

window.BUDGET_SPLIT = [
  { key: "transport", pct: 40 }, { key: "stay", pct: 30 },
  { key: "activities", pct: 15 }, { key: "meals", pct: 15 }
];

// Crédits photos (obligatoires pour les licences CC BY-SA). Photos redimensionnées à 1280 px, non retouchées.
// "dest" : lieu = nom de la destination (DESTINATIONS) ; sinon "place" traduit dans les 6 langues.
window.PHOTO_CREDITS = {
  hero:      { author: "C messier", license: "CC BY-SA 4.0", licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0/",
               source: "https://commons.wikimedia.org/wiki/File:%CE%9F%CE%AF%CE%B1_1121.jpg", place: { fr: "Oia, Santorin", en: "Oia, Santorini", es: "Oia, Santorini", de: "Oia, Santorin", it: "Oia, Santorini", ar: "أويا، سانتوريني" } },
  santorini: { author: "Anna.Tsolidou", license: "CC BY-SA 4.0", licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0/",
               source: "https://commons.wikimedia.org/wiki/File:Oia_-_Santorini_2019.jpg", dest: "santorini" },
  marrakech: { author: "Misa.stefanovic.07", license: "CC BY-SA 4.0", licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0/",
               source: "https://commons.wikimedia.org/wiki/File:A01_-_Marrakech,_Koutoubia.jpg", dest: "marrakech" },
  istanbul:  { author: "Kurmanbek", license: "CC BY-SA 4.0", licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0/",
               source: "https://commons.wikimedia.org/wiki/File:Galata_Tower_from_Emin%C3%B6n%C3%BC_in_August_2024.jpg", dest: "istanbul" },
  lisbon:    { author: "Paolo Costa Baldi", license: "CC BY-SA 3.0", licenseUrl: "https://creativecommons.org/licenses/by-sa/3.0/",
               source: "https://commons.wikimedia.org/wiki/File:Lisbon,_Tagus_River_and_Alfama_district_from_Miraduro_de_Sta._Luzia.jpg", dest: "lisbon" },
  trip:      { author: "Ввласенко", license: "CC BY-SA 3.0", licenseUrl: "https://creativecommons.org/licenses/by-sa/3.0/",
               source: "https://commons.wikimedia.org/wiki/File:Mediterranean_Sea_at_sunset._Rhodes,_Greece.jpg", place: { fr: "Rhodes, Grèce", en: "Rhodes, Greece", es: "Rodas, Grecia", de: "Rhodos, Griechenland", it: "Rodi, Grecia", ar: "رودس، اليونان" } }
};

// Nationalités proposées (codes ISO 3166-1 alpha-2, ceux du jeu de données visa). Noms affichés via Intl.DisplayNames.
window.COUNTRIES = ["AD","AE","AF","AG","AL","AM","AO","AR","AT","AU","AZ","BA","BB","BD","BE","BF","BG","BH","BI","BJ","BN","BO","BR","BS","BT","BW","BY","BZ","CA","CD","CF","CG","CH","CI","CL","CM","CN","CO","CR","CU","CV","CY","CZ","DE","DJ","DK","DM","DO","DZ","EC","EE","EG","ER","ES","ET","FI","FJ","FM","FR","GA","GB","GD","GE","GH","GM","GN","GQ","GR","GT","GW","GY","HK","HN","HR","HT","HU","ID","IE","IL","IN","IQ","IR","IS","IT","JM","JO","JP","KE","KG","KH","KI","KM","KN","KP","KR","KW","KZ","LA","LB","LC","LI","LK","LR","LS","LT","LU","LV","LY","MA","MC","MD","ME","MG","MH","MK","ML","MM","MN","MO","MR","MT","MU","MV","MW","MX","MY","MZ","NA","NE","NG","NI","NL","NO","NP","NR","NZ","OM","PA","PE","PG","PH","PK","PL","PS","PT","PW","PY","QA","RO","RS","RU","RW","SA","SB","SC","SD","SE","SG","SI","SK","SL","SM","SN","SO","SR","SS","ST","SV","SY","SZ","TD","TG","TH","TJ","TL","TM","TN","TO","TR","TT","TV","TW","TZ","UA","UG","US","UY","UZ","VA","VC","VE","VN","VU","WS","XK","YE","ZA","ZM","ZW"];

// Espace Schengen (29 pays, Bulgarie et Roumanie membres à part entière depuis le 1er janvier 2025).
window.SCHENGEN = ["AT","BE","BG","CH","CZ","DE","DK","EE","ES","FI","FR","GR","HR","HU","IS","IT","LI","LT","LU","LV","MT","NL","NO","PL","PT","RO","SE","SI","SK"];

// Dossier de visa Schengen de court séjour : pièces prévues par le code des visas de l'UE
// (règlement (CE) n° 810/2009, art. 10 à 16, modifié par le règlement (UE) 2019/1155 ; frais en vigueur
// depuis le 11 juin 2024). Source officielle affichée dans l'app ; le consulat peut demander d'autres pièces.
// Clés i18n : "sv_<clé>". "base" = documents utiles pour tout voyage (clés "doc_<clé>").
window.VISA_DOCS = {
  source: "https://home-affairs.ec.europa.eu/policies/schengen-borders-and-visa/visa-policy/applying-schengen-visa_en",
  checkedAt: "2026-12-04",
  feeEur: 90,                    // adulte ; 45 € de 6 à 12 ans ; gratuit avant 6 ans
  earliestDays: 183,             // dépôt au plus tôt 6 mois avant le départ
  latestDays: 15,                // et au plus tard 15 jours avant
  schengen: ["form", "passport", "photo", "insurance", "travel", "stay", "means", "purpose", "fee", "appt"],
  base: ["passport", "insurance", "tickets", "stay", "copies"]
};
