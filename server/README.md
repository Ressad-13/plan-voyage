# Backend Plan Voyage

Un seul fichier, `server/app.py`, en Python standard (3.9+, aucune dépendance). Il sert le front **et** l'API.

```bash
python3 server/app.py                  # http://localhost:8080
PORT=9000 python3 server/app.py        # autre port
```

Sans ce serveur (par ex. `python3 -m http.server`), l'app fonctionne en mode local : voyages sur l'appareil,
vols via le lien Google Flights uniquement.

## Configuration (variables d'environnement)

| Variable | Rôle | Défaut |
|---|---|---|
| `PORT` | port d'écoute | `8080` |
| `PV_DB` | fichier SQLite | `server/data/plan-voyage.db` (ignoré par git) |
| `PV_ALLOWED_ORIGIN` | origine autorisée en CORS si le front est hébergé ailleurs (ex. `https://app.exemple.com`) | vide = même origine |
| `AMADEUS_CLIENT_ID` / `AMADEUS_CLIENT_SECRET` | identifiants Amadeus (jamais dans le front, jamais dans git) | vide = vols désactivés, repli Google Flights |
| `AMADEUS_ENV` | `production` (données réelles, étiquette « En direct ») ou `test` (étiquette « Test Amadeus, non réel ») | `test` |
| `AMADEUS_BASE_URL` | URL de l'API Amadeus | `https://api.amadeus.com` (production) ou `https://test.api.amadeus.com` (test) |

> **Amadeus, important.** Amadeus a fermé le portail *Self-Service* (clés gratuites) le 17 juillet 2026 :
> les anciennes clés ne fonctionnent plus. Il faut un accès **Enterprise** (contrat commercial). Une fois l'accès
> obtenu, renseigner les identifiants et, si Amadeus fournit une autre adresse, `AMADEUS_BASE_URL`. Le code
> utilise les API standard *Flight Offers Search* (`/v2/shopping/flight-offers`) et *Airport & City Search*
> (`/v1/reference-data/locations`) ; si votre contrat expose d'autres chemins, adapter la classe `Amadeus`.
> Pour un autre fournisseur (Duffel, Kiwi…), remplacer cette classe en gardant la même forme de réponse.

## API

Toutes les réponses sont en JSON. Authentification : en-tête `Authorization: Bearer <jeton>`.

| Méthode | Chemin | Corps / paramètres | Réponse |
|---|---|---|---|
| GET | `/api/health` | | `{ ok, accounts, flights: "production" \| "test" \| null }` |
| POST | `/api/auth/register` | `{ email, password }` (8 caractères min.) | `201 { token, user }` ou `409 email_taken` |
| POST | `/api/auth/login` | `{ email, password }` | `{ token, user }` ou `401 bad_credentials` |
| POST | `/api/auth/logout` | | `{ ok }` |
| GET | `/api/me` | | `{ user }` |
| DELETE | `/api/me` | | supprime le compte et ses voyages |
| GET | `/api/trips` | | `{ trips, serverTime }` |
| PUT | `/api/trips` | `{ trips: [{ id, updatedAt, deleted, data }] }` | état fusionné `{ trips, serverTime }` |
| GET | `/api/flights/locations` | `?keyword=Djerba` | `{ locations: [{ iata, name, type, country }], env }` |
| GET | `/api/flights/search` | `?origin=DJE&destination=JTR&departureDate=2027-05-02&returnDate=…&adults=2&currency=EUR` | `{ offers, env, fetchedAt }` ; `503 flights_not_configured` sans clés |

**Synchronisation** : le client envoie tous ses voyages (suppressions comprises, `deleted: true`) ; pour chaque `id`,
la version au `updatedAt` le plus récent gagne. Le client refait la même fusion avec la réponse.

## Sécurité (déjà en place)
- Mots de passe hachés PBKDF2-SHA256 (600 000 itérations, sel aléatoire) ; jetons aléatoires stockés hachés, valables 30 jours.
- Limitation des tentatives de connexion (par IP et par e-mail) ; taille des requêtes et nombre de voyages limités.
- `server/`, `.git` et fichiers cachés ne sont jamais servis comme fichiers statiques.

## Avant la production
- Servir derrière HTTPS (Caddy, nginx…) : les jetons ne doivent jamais circuler en clair.
- Sauvegarder le fichier SQLite ; passer à PostgreSQL si plusieurs instances.
- Ajouter la vérification d'e-mail et la réinitialisation du mot de passe (nécessitent un service d'envoi d'e-mails).
