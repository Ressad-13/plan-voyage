# Plan Voyage — front-end premium

Application mobile-first (iPhone en priorité) : Explorer, Planifier (3 étapes), Mon voyage, Budget, Profil.
HTML / CSS / JavaScript pur, sans dépendance ni build. Langues : FR, EN, ES, DE, IT, AR (RTL).

## Lancer
```bash
python3 server/app.py           # front + backend (comptes, synchro, vols) → http://localhost:8080
python3 -m http.server 8080     # front seul : mode local, tout reste sur l'appareil
python3 -m unittest server/test_app.py   # tests du backend
```
**En ligne (front seul) :** https://ressad-13.github.io/plan-voyage/ — publié automatiquement à chaque mise à jour de `main`
(`.github/workflows/pages.yml`). Une seule fois avant : Settings → Pages → Source : « GitHub Actions ».
Mise en ligne complète avec backend (HTTPS, e-mails, sauvegardes, Docker) : voir `server/README.md`. Règles de sécurité : `SECURITY.md`.
Configuration du backend (clés Amadeus, base, CORS) : voir `server/README.md`.

## Structure
- `index.html` : écrans, navigation basse, fenêtre (bottom sheet), icônes SVG
- `presentation.html` + `css/landing.css` + `js/landing.js` : page vitrine (6 langues), liée depuis Profil
- `css/styles.css` : design system (sombre/clair, verre dépoli, animations, RTL)
- `js/app.js` : navigation, transitions, formulaire, budget animé, fiche destination
- `js/i18n.js` : traductions (ajouter une langue = un bloc + son code dans `LANGS`)
- `js/data.js` : destinations, crédits photos, liens visa officiels, liste des pays
- `js/places.js` : lieux réels de chaque destination (6 langues), pour l'itinéraire
- `js/airports.js` : aéroports (codes IATA) pour les suggestions du champ Départ
- `js/combobox.js` : champs avec suggestions (recherche, destination, nationalité, départ, devise, lieux)
- `js/services/` : un fichier par service, tous remplaçables via `Services.register(nom, fournisseur)`
- `js/services/api.js` : client du backend ; détecte s'il est présent (`/api/health`), sinon mode local
- `server/app.py` : backend Python standard (SQLite) : comptes, synchronisation des voyages, proxy Amadeus
- `assets/photos/` : photos libres de droits + `CREDITS.md` ; `assets/icons/` : icônes de l'app
- `sw.js` + `manifest.webmanifest` : installation sur l'écran d'accueil et ouverture hors connexion
- `Dockerfile`, `deploy/` : mise en production (HTTPS avec Caddy, systemd, sauvegardes)

## Services
| Service | État actuel | Pour passer en réel |
|---|---|---|
| `weather` | Open-Meteo (réel, sans clé), repli « donnée d'exemple » | déjà branché |
| `stays` | liens de recherche réels Booking.com (hôtels) et Airbnb (villas) | API partenaires pour prix et disponibilités |
| `maps` | lien Google Maps + carte 3D intégrée (MapLibre, tuiles OpenStreetMap, usage léger) | style de carte dédié ou fournisseur de tuiles commercial en production |
| `fx` | vrais taux quotidiens : ExchangeRate-API (open.er-api.com, couvre le DZD), secours currency-api (jsDelivr), dernier taux en cache ; sinon valeur d'exemple étiquetée | déjà branché ; source payante ou banque centrale si besoin |
| `visa` | jeu de données ouvert Passport Index Data (fév. 2026, non officiel) étiqueté « Indicatif » + lien vers le site officiel du pays | API visa payante si besoin |
| `flights` | prix et horaires via Amadeus (appelé par le backend, clés côté serveur) ; repli : lien Google Flights | accès Amadeus Enterprise (voir ci-dessous) |
| `account` | comptes + synchronisation via `server/app.py` ; sans backend, voyages sur l'appareil | HTTPS, e-mail de vérification |

Aucune donnée d'exemple n'est présentée comme officielle : chaque valeur affiche une étiquette « donnée d'exemple » ou « en direct ».
Les vols n'affichent que des résultats renvoyés par l'API : « En direct » (production) ou « Test Amadeus, non réel »
(environnement de test). Sans API, aucun prix n'est inventé : message clair + lien Google Flights.

**Amadeus** : le portail Self-Service (clés gratuites) a fermé le 17 juillet 2026 ; il faut un accès Enterprise.
L'URL de l'API est configurable (`AMADEUS_BASE_URL`) et la classe `Amadeus` de `server/app.py` peut être remplacée
par un autre fournisseur (même forme de réponse).

## Page vitrine
`presentation.html` présente l'app : hero à faisceaux lumineux, sources de données réelles, fonctionnalités
au défilement (la capture suit l'étape lue), bandeau « voyageurs d'Algérie », confiance, FAQ, appel final.
Style inspiré des sites produit sombres, aux couleurs de Plan Voyage. Aucun logo de client ni témoignage :
rien d'inventé. Les captures (`assets/landing/`) sont celles de la vraie app, données réelles du jour de
la capture ; à refaire quand l'interface change. Version d'avant la refonte : commit `1baeb67` de `main`.

## Visuels
Photos réelles de Wikimedia Commons (licences CC BY-SA), redimensionnées à 1280 px. Le crédit (auteur, licence,
lien) est affiché sur chaque photo et dans Profil → Crédits photos ; détails dans `assets/photos/CREDITS.md`.
Pour changer une photo : déposer le `.jpg`, changer `photo` dans `js/data.js` et mettre à jour `PHOTO_CREDITS`.

## Itinéraire et budget
L'itinéraire compte un jour par date du séjour (14 au maximum) : arrivée, visites choisies parmi 8 lieux réels par
destination selon les centres d'intérêt, journées libres, départ. Aucun horaire ni tarif n'est inventé.
Le budget affiche le montant par personne et par jour et son équivalent dans la devise de la destination ;
la répartition par poste reste indicative (étiquetée).

- **Itinéraire modifiable** (« Modifier ») : monter, descendre (y compris vers le jour voisin), retirer un lieu,
  ajouter un lieu suggéré ou un lieu de votre choix. Enregistré dans le voyage et synchronisé.
- **Documents et dossier visa** : pour une destination Schengen avec visa requis, la liste des pièces du code des
  visas de l'UE (source officielle et date affichées), la période de dépôt (6 mois à 15 jours avant le départ),
  les frais (90 € par adulte) convertis en DA au taux officiel, le rendez-vous et le voyage exportables en `.ics`.
- **Dépenses** (écran Budget) : montant dans n'importe quelle devise, converti en DA au taux officiel du jour
  de la saisie (taux d'exemple étiqueté hors ligne), anneau = part du budget dépensée, et « qui doit quoi »
  entre voyageurs.

## Hors ligne
Après une première visite, l'app s'ouvre sans réseau (service worker) ; taux de change et visa utilisent leur
dernier résultat, toujours affiché avec sa date. Les comptes et la recherche de vols demandent le réseau.

## Prochaines étapes
- Obtenir un accès Amadeus Enterprise (ou un autre fournisseur de vols) et le configurer côté serveur
- Mettre en ligne : domaine, serveur, compte SMTP (voir `server/README.md`)
- Ajouter des destinations : une entrée dans `js/data.js`, ses lieux dans `js/places.js`, sa photo créditée
