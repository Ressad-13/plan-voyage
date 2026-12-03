// Vols : lien de recherche réel vers Google Flights (aucune clé requise).
// Pour afficher prix et horaires dans l'app, remplacer par une API de vols (ex. Amadeus) :
// Services.register("flights", { links(){...}, search(){...} }).
Services.register("flights", {
  links({ from, to, d1, d2 }) {
    const q = "Flights from " + from + " to " + to + (d1 ? " on " + d1 : "") + (d1 && d2 ? " returning " + d2 : "");
    return { google: "https://www.google.com/travel/flights?q=" + encodeURIComponent(q) };
  }
});
