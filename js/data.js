// Données d'EXEMPLE (inspiration). À remplacer par une vraie API / base de données.
// Photos : déposer les fichiers dans assets/photos/ (ex. santorin.jpg). Sans fichier, le dégradé s'affiche.
window.DESTINATIONS = [
  { id: "santorin", name: "Santorin", country: "Grèce",
    photo: "assets/photos/santorin.jpg", gradient: "linear-gradient(135deg,#7FC8D6,#2B6F8F 60%,#12303F)",
    text: "Villages blancs, falaises et couchers de soleil sur la caldeira.",
    facts: ["Meilleure période : mai à octobre", "Conditions d'entrée : à vérifier auprès de l'ambassade", "Budget : à calculer selon vos dates"] },
  { id: "marrakech", name: "Marrakech", country: "Maroc",
    photo: "assets/photos/marrakech.jpg", gradient: "linear-gradient(135deg,#E9D8B4,#B98A4E 55%,#5A3E24)",
    text: "Médina, jardins et riads au pied de l'Atlas.",
    facts: ["Meilleure période : mars à mai", "Conditions d'entrée : à vérifier", "Budget : à calculer selon vos dates"] },
  { id: "istanbul", name: "Istanbul", country: "Turquie",
    photo: "assets/photos/istanbul.jpg", gradient: "linear-gradient(135deg,#F2A65A,#C8553D 45%,#2B4A6F)",
    text: "Deux continents, bazars, mosquées et croisières sur le Bosphore.",
    facts: ["Meilleure période : avril à juin", "Conditions d'entrée : à vérifier", "Budget : à calculer selon vos dates"] },
  { id: "lisbonne", name: "Lisbonne", country: "Portugal",
    photo: "assets/photos/lisbonne.jpg", gradient: "linear-gradient(135deg,#F7D794,#E1894F 55%,#33506B)",
    text: "Tramways, azulejos et collines face au Tage.",
    facts: ["Meilleure période : avril à octobre", "Conditions d'entrée : à vérifier", "Budget : à calculer selon vos dates"] }
];

window.INTERESTS = ["Plages", "Culture", "Gastronomie", "Nature", "Ville", "Aventure"];

window.BUDGET_SPLIT = [
  { key: "Transport", pct: 40 }, { key: "Hébergement", pct: 30 },
  { key: "Activités", pct: 15 }, { key: "Repas", pct: 15 }
];
