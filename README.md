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
| `maps` | lien Google Maps + carte 3D intégrée (MapLibre, tuiles OpenStreetMap, usage léger) | style de carte dédié ou fournisseur de tuiles commercial en production |
| `fx` | taux d'EXEMPLE, étiquetés (le DZD n'est pas couvert par les API gratuites) | source officielle ou API de change |
| `visa` | toujours « à vérifier », aucune donnée officielle embarquée | API visa ou base officielle |
| `flights` | lien de recherche réel Google Flights | API de vols (ex. Amadeus) pour prix et horaires |

Aucune donnée d'exemple n'est présentée comme officielle : chaque valeur affiche une étiquette « donnée d'exemple » ou « en direct ».

## Visuels
`assets/photos/*.svg` sont des illustrations de remplacement. Pour de vraies photos libres de droits
(Unsplash, Pexels) : déposer un `.jpg` dans `assets/photos/`, changer le chemin `photo` dans `js/data.js`
(et `hero.svg` / `trip.svg` dans `css/styles.css`), puis créditer le photographe.

## Prochaines étapes
- Vols avec prix et horaires, fournisseur visa fiable, vrai taux de change
- Comptes utilisateurs : les voyages sont sauvegardés localement sur l'appareil, un backend reste à ajouter
