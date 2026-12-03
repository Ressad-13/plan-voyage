// Séjours : liens de recherche réels vers Booking.com (hôtels) et Airbnb (appartements/villas).
// Pour une intégration complète (prix, disponibilités), remplacer par les API partenaires.
Services.register("stays", {
  links({ city, d1, d2, adults }) {
    const q = encodeURIComponent(city), a = Math.max(1, +adults || 2);
    const dates = d1 && d2;
    return {
      booking: "https://www.booking.com/searchresults.html?ss=" + q + "&group_adults=" + a + (dates ? "&checkin=" + d1 + "&checkout=" + d2 : ""),
      airbnb: "https://www.airbnb.com/s/" + q + "/homes?adults=" + a + (dates ? "&checkin=" + d1 + "&checkout=" + d2 : "")
    };
  }
});
