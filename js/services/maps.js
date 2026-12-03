// Cartes : lien Google Maps. Pour une carte intégrée 3D, brancher Google Maps JS API ou MapLibre ici.
Services.register("maps", {
  link({ city }) { return { url: "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(city) }; }
});
