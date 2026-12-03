# Plan Voyage — front-end premium

Application mobile-first (iPhone en priorité) : Explorer, Planifier (3 étapes), Mon voyage, Budget, Profil.
HTML / CSS / JavaScript pur, sans dépendance ni build. Langues : FR, EN, ES, DE, IT, AR (RTL).

## Lancer
```bash
python3 server/app.py           # front + backend (comptes, synchro, vols) → http://localhost:8080
python3 -m http.server 8080     # front seul : mode local, tout reste sur l'appareil
python3 -m unittest server/test_app.py   # tests du backend
```
Configuration du backend (clés Amadeus, base, CORS) : voir `server/README.md`.

## Structure
- `index.html` : écrans, navigation basse, fenêtre (bottom sheet), icônes SVG
- `css/styles.css` : design system (sombre/clair, verre dépoli, animations, RTL)
- `js/app.js` : navigation, transitions, formulaire, budget animé, fiche destination
- `js/i18n.js` : traductions (ajouter une langue = un bloc + son code dans `LANGS`)
- `js/data.js` : destinations et budget d'EXEMPLE
- `js/services/` : un fichier par service, tous remplaçables via `Services.register(nom, fournisseur)`
- `js/services/api.js` : client du backend ; détecte s'il est présent (`/api/health`), sinon mode local
- `server/app.py` : backend Python standard (SQLite) : comptes, synchronisation des voyages, proxy Amadeus
- `assets/photos/` : photos libres de droits + `CREDITS.md`

## Services
| Service | État actuel | Pour passer en réel |
|---|---|---|
| `weather` | Open-Meteo (réel, sans clé), repli « donnée d'exemple » | déjà branché |
| `stays` | liens de recherche réels Booking.com (hôtels) et Airbnb (villas) | API partenaires pour prix et disponibilités |
| `maps` | lien Google Maps + carte 3D intégrée (MapLibre, tuiles OpenStreetMap, usage léger) | style de carte dédié ou fournisseur de tuiles commercial en production |
| `fx` | vrais taux quotidiens : ExchangeRate-API (open.er-api.com, couvre le DZD), secours currency-api (jsDelivr), dernier taux en cache ; sinon valeur d'exemple étiquetée | déjà branché ; source payante ou banque centrale si besoin |
| `visa` | toujours « à vérifier », aucune donnée officielle embarquée | API visa ou base officielle |
| `flights` | prix et horaires via Amadeus (appelé par le backend, clés côté serveur) ; repli : lien Google Flights | accès Amadeus Enterprise (voir ci-dessous) |
| `account` | comptes + synchronisation via `server/app.py` ; sans backend, voyages sur l'appareil | HTTPS, e-mail de vérification |

Aucune donnée d'exemple n'est présentée comme officielle : chaque valeur affiche une étiquette « donnée d'exemple » ou « en direct ».
Les vols n'affichent que des résultats renvoyés par l'API : « En direct » (production) ou « Test Amadeus, non réel »
(environnement de test). Sans API, aucun prix n'est inventé : message clair + lien Google Flights.

**Amadeus** : le portail Self-Service (clés gratuites) a fermé le 17 juillet 2026 ; il faut un accès Enterprise.
L'URL de l'API est configurable (`AMADEUS_BASE_URL`) et la classe `Amadeus` de `server/app.py` peut être remplacée
par un autre fournisseur (même forme de réponse).

## Visuels
Photos réelles de Wikimedia Commons (licences CC BY-SA), redimensionnées à 1280 px. Le crédit (auteur, licence,
lien) est affiché sur chaque photo et dans Profil → Crédits photos ; détails dans `assets/photos/CREDITS.md`.
Pour changer une photo : déposer le `.jpg`, changer `photo` dans `js/data.js` et mettre à jour `PHOTO_CREDITS`.

## Prochaines étapes
- Obtenir un accès Amadeus Enterprise (ou autre fournisseur de vols) et le configurer côté serveur
- Fournisseur visa fiable
- Backend en production : HTTPS, vérification d'e-mail, mot de passe oublié, sauvegardes
