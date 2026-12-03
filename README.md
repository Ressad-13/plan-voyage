# Plan Voyage — front-end premium

Application mobile-first (iPhone en priorité) : Explorer, Planifier (3 étapes), Mon voyage, Budget, Profil.
HTML / CSS / JavaScript pur, sans dépendance ni build. Langues : FR, EN, ES, DE, IT, AR (RTL).

## Lancer
```bash
python3 -m http.server 8080     # puis ouvrir http://localhost:8080
```

## Structure
- `index.html` : écrans, navigation basse, fenêtre (bottom sheet), icônes SVG
- `css/styles.css` : design system (sombre/clair, verre dépoli, animations, RTL)
- `js/app.js` : navigation, transitions, formulaire, budget animé, fiche destination
- `js/i18n.js` : traductions (ajouter une langue = un bloc + son code dans `LANGS`)
- `js/data.js` : destinations et budget d'EXEMPLE
- `js/services/` : un fichier par service, tous remplaçables via `Services.register(nom, fournisseur)`

## Services
| Service | État actuel | Pour passer en réel |
|---|---|---|
| `weather` | Open-Meteo (réel, sans clé), repli « donnée d'exemple » | déjà branché |
| `stays` | liens de recherche réels Booking.com (hôtels) et Airbnb (villas) | API partenaires pour prix et disponibilités |
| `maps` | lien Google Maps | Google Maps JS API ou MapLibre (carte 3D) |
| `fx` | taux d'EXEMPLE, étiquetés (le DZD n'est pas couvert par les API gratuites) | source officielle ou API de change |
| `visa` | toujours « à vérifier », aucune donnée officielle embarquée | API visa ou base officielle |
| vols | non branché | API de vols (ex. Amadeus) |

Aucune donnée d'exemple n'est présentée comme officielle : chaque valeur affiche une étiquette « donnée d'exemple » ou « en direct ».

## Visuels
`assets/photos/*.svg` sont des illustrations de remplacement. Pour de vraies photos libres de droits
(Unsplash, Pexels) : déposer un `.jpg` dans `assets/photos/`, changer le chemin `photo` dans `js/data.js`
(et `hero.svg` / `trip.svg` dans `css/styles.css`), puis créditer le photographe.

## Prochaines étapes
- Brancher le service vols et un fournisseur visa fiable
- Carte intégrée 3D
- Comptes utilisateurs et sauvegarde des voyages (backend à ajouter)
