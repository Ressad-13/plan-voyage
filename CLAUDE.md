# Plan Voyage — guide pour Claude Code

Application mobile-first (iPhone en priorité), HTML/CSS/JS pur, sans build. Lancer : `python3 -m http.server 8080`.

## Règles du projet
- Aucune fausse donnée présentée comme officielle : toute valeur d'exemple porte l'étiquette « donnée d'exemple ».
- Services séparés et remplaçables : `js/services/*.js`, enregistrés via `Services.register(nom, fournisseur)`.
- Pas d'emojis comme icônes : jeu SVG unique (sprite dans `index.html`).
- Langues : `js/i18n.js` (FR, EN, ES, DE, IT, AR avec RTL). Toute nouvelle chaîne = une clé dans les 6 langues.
- Design : fond nuit #0E1A24, accent or #D8B26E, Cormorant Garamond + Inter, cibles tactiles >= 44 px, respect de prefers-reduced-motion.
- Données d'exemple : `js/data.js`.

## À faire ensuite
- Vols avec prix/horaires (API Amadeus ou équivalent) dans `js/services/flights.js`
- Visa fiable dans `js/services/visa.js` ; vrai taux de change dans `js/services/fx.js`
- Vraies photos libres de droits (remplacer les SVG de `assets/photos/`, créditer les photographes)
- Comptes utilisateurs et synchronisation des voyages (backend) ; aujourd'hui, sauvegarde locale sur l'appareil
