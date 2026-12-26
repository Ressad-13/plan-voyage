# Plan Voyage — guide pour Claude Code

Application mobile-first (iPhone en priorité), HTML/CSS/JS pur, sans build. Lancer : `python3 server/app.py` (front + backend) ou `python3 -m http.server 8080` (front seul, mode local). Tests backend : `python3 -m unittest server/test_app.py`.

## Règles du projet
- Aucune fausse donnée présentée comme officielle : toute valeur d'exemple porte l'étiquette « donnée d'exemple ».
- Services séparés et remplaçables : `js/services/*.js`, enregistrés via `Services.register(nom, fournisseur)`.
- Pas d'emojis comme icônes : jeu SVG unique (sprite dans `index.html`).
- Langues : `js/i18n.js` (FR, EN, ES, DE, IT, AR avec RTL). Toute nouvelle chaîne = une clé dans les 6 langues.
- Design : fond nuit #0E1A24, accent or #D8B26E, Cormorant Garamond (marque, chiffres de la vitrine) + Inter (titres en gras, textes), polices hébergées dans `assets/fonts/` (aucune requête vers Google Fonts) ; mise en page en cartes arrondies, pilules et listes à chevrons (style appli de voyage, sans reprendre de marque), cibles tactiles >= 44 px, respect de prefers-reduced-motion ; téléphone en paysage : bloc `@media (orientation:landscape) and (max-height:520px)` en fin de `css/styles.css` (menu en colonne sur le côté, toute la largeur).
- Données d'exemple : `js/data.js` ; lieux réels de l'itinéraire : `js/places.js` (6 langues, aucun horaire ni tarif).
- Champs avec suggestions : composant `js/combobox.js` (ARIA combobox) ; aéroports du champ Départ : `js/airports.js` (codes IATA réels).
- Écrans immersifs : Explorer s'ouvre sur « Destination à la une » (`#feat`, jusqu'à 4 destinations de saison avec photo, choix du jour, défilement auto sauf mouvement réduit, glisser du doigt) ; fiche destination avec nom posé sur la photo, 3 repères (période, aéroport, monnaie) et « À voir » (3 premiers lieux de `js/places.js`) ; Mon voyage avec jours en pilules (collées en haut), lieux en frise et carte budget ; menu du bas en pilule flottante en portrait. Version précédente : commit `155b976` (annuler la fusion pour y revenir).
- Page vitrine : `presentation.html`, `css/landing.css`, `js/landing.js` (textes `lp_*` dans `js/i18n.js`, titres avec `*mot*` en italique doré) ; captures de la vraie app dans `assets/landing/` (dont `desktop.jpg`) ; photo plein écran + logo 3D en haut, bandeau « Destination à la une », ordinateur + téléphone, destinations de saison (données de `js/data.js`, crédit de chaque photo), jamais de logo de client ni de témoignage inventé.
- Film au défilement (haut de `presentation.html`) : `js/film.js` + `css/film.css`, la position de défilement fait avancer le film (logo 3D puis photos créditées de `js/data.js`, textes `lp_film_h`, `lp_scroll`), image fixe si mouvement réduit ; dans l'app, la photo « à la une » suit le défilement.
- Dossier visa Schengen : `VISA_DOCS` et `SCHENGEN` dans `js/data.js` (code des visas de l'UE, source officielle et date affichées).
- Voyage courant (`current` dans `js/app.js`) : itinéraire modifié, documents cochés et dépenses sont enregistrés dans le voyage et synchronisés.
- Backend : `server/app.py` (Python standard, SQLite, aucune dépendance). Les clés d'API restent côté serveur (variables d'environnement), jamais dans le front ni dans git.
- Le front doit toujours fonctionner sans backend (mode local, repli Google Flights).
- Vols : n'afficher que des résultats d'API, étiquetés « En direct » ou « Test Amadeus, non réel » ; jamais de prix inventé.
- Change : taux officiels (ExchangeRate-API, secours currency-api), source et date affichées ; pour le DZD, toujours signaler que le marché parallèle peut différer.
- Visa : jeu de données non officiel → étiquette « Indicatif », date des données et lien vers le site officiel.
- Hors ligne : `sw.js` ne met jamais en cache /api/ ni les API externes ; augmenter `VERSION` à chaque mise en production.
- Sécurité : CSP dans `index.html` (voir `SECURITY.md`). Toute nouvelle API ou nouveau CDN doit y être ajouté ; bibliothèques externes avec empreinte SRI.
- E-mails : liens construits avec `PV_PUBLIC_URL`, jamais avec l'en-tête Host.
- Photos : chaque photo a son crédit dans `PHOTO_CREDITS` (`js/data.js`) et `assets/photos/CREDITS.md`. Chaque photo a aussi une miniature (600 px de haut) dans `assets/photos/thumb/`, utilisée par les vignettes et miniatures (mémoire iPhone) ; pas de `backdrop-filter` ni de `filter` répété sur chaque carte (fait planter Safari iOS) ; photos des vignettes chargées à l'approche de l'écran (`lazyRow` dans `js/app.js`, attribut `data-src`).

- Logo 3D (globe, orbite dorée, avion, repère) : modèle `assets/logo3d/plan-voyage-logo.glb` fabriqué par `tools/logo3d/` (voir `assets/logo3d/README.md`), affiché par `js/logo3d.js` (Three.js local dans `js/vendor/three/`, chargé à la demande). Animation d'ouverture `js/intro.js` (chargé dans `<head>`, démarre seul dès que la page existe et précharge la 3D) + `css/intro.css` (nuée d'avions dorés, logo 3D, cercle ivoire, « Plan Voyage » + devise, avion `assets/intro/plane.webp` qui dévoile l'app) : une fois par jour (date locale du téléphone, rejouée aussi quand on revient dans l'app un nouveau jour), jamais avec prefers-reduced-motion, image fixe `assets/brand/logo-3d.webp` si pas de WebGL ; contexte WebGL libéré à la fin (mémoire iPhone). Barre du haut : `assets/brand/logo-mark.png`. Textes `intro_tag` / `intro_skip`.

## À faire ensuite
- Accès Amadeus Enterprise (portail Self-Service fermé le 17/07/2026) ou autre fournisseur de vols : remplacer la classe `Amadeus` de `server/app.py`
- Mise en ligne réelle : domaine, serveur, SMTP (tout est prêt dans `Dockerfile`, `deploy/`, `server/README.md`)
- Photos manquantes (dégradé en attendant, `photo: ""`) : Abou Dhabi (auteur à retrouver), Édimbourg, Penang, Arusha ; Wikimedia limite fortement les téléchargements depuis l'environnement cloud
- Nouvelles destinations : `js/data.js` + `js/places.js` + photo créditée + région dans `REGIONS` (`js/app.js`)
