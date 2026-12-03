# Plan Voyage — front-end premium

Application mobile-first (iPhone en priorité) : Explorer, Planifier (3 étapes), Mon voyage, Budget, Profil.
HTML / CSS / JavaScript pur, sans dépendance ni build.

## Lancer
```bash
cd plan-voyage
python3 -m http.server 8080     # puis ouvrir http://localhost:8080
```
Ou ouvrir `index.html` directement.

## Structure
- `index.html` : écrans, navigation basse, bottom sheet, icônes SVG (sprite)
- `css/styles.css` : design system (thème sombre/clair, verre dépoli, animations, RTL)
- `js/data.js` : destinations et budget d'EXEMPLE (à remplacer par de vraies sources)
- `js/i18n.js` : FR / EN / AR (ajouter ES, DE, IT sur le même modèle)
- `js/app.js` : navigation, transitions, chips, sheet avec geste, formulaire, budget animé, skeleton, toast

## Photos
Déposer dans `assets/photos/` : `hero.jpg`, `trip.jpg`, `santorin.jpg`, `marrakech.jpg`, `istanbul.jpg`, `lisbonne.jpg`
(libres de droits : Unsplash / Pexels, crédit à afficher). Sans fichier, un dégradé s'affiche.

## À brancher (non inclus)
Visa, vols, hôtels (Booking), locations (Airbnb), météo, change, carte 3D / Google Maps :
chacun doit être un service séparé et remplaçable. Aucune donnée d'exemple n'est présentée comme officielle.

## Prompt à donner à Claude Code pour la suite
« Lis ce projet. Ajoute une couche services (src/services/*) pour visa, vols, hôtels, météo, change, carte, chacune avec une interface claire et un mock. Garde le design et les animations. Ajoute ES/DE/IT et teste le RTL arabe. »
