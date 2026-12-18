# Backend Plan Voyage

Un seul fichier, `server/app.py`, en Python standard (3.9+, aucune dépendance). Il sert le front **et** l'API.

```bash
python3 server/app.py                  # http://localhost:8080
PORT=9000 python3 server/app.py        # autre port
PV_DEV_MAIL=1 python3 server/app.py    # e-mails affichés dans la console (développement)
python3 server/app.py backup           # sauvegarde de la base (possible pendant que le serveur tourne)
python3 -m unittest server/test_app.py # tests
```

Sans ce serveur (par ex. `python3 -m http.server`), l'app fonctionne en mode local : voyages sur l'appareil,
vols via le lien Google Flights uniquement.

## Configuration (variables d'environnement)

| Variable | Rôle | Défaut |
|---|---|---|
| `PORT` | port d'écoute | `8080` |
| `PV_DB` | fichier SQLite | `server/data/plan-voyage.db` (ignoré par git) |
| `PV_PUBLIC_URL` | adresse publique du site (ex. `https://plan-voyage.exemple.com`), utilisée dans les liens des e-mails ; **obligatoire** pour activer les e-mails en production | vide |
| `PV_TRUST_PROXY` | `1` derrière Caddy/nginx : l'IP réelle (limitation des tentatives) est lue dans `X-Forwarded-For` | vide |
| `PV_SMTP_HOST` / `PV_SMTP_PORT` | serveur d'envoi d'e-mails (STARTTLS sur 587, SSL sur 465) | vide = e-mails désactivés |
| `PV_SMTP_USER` / `PV_SMTP_PASSWORD` | identifiants SMTP (jamais dans git) | vide |
| `PV_MAIL_FROM` | expéditeur, ex. `Plan Voyage <no-reply@exemple.com>` | `PV_SMTP_USER` |
| `PV_DEV_MAIL` | `1` : écrit les e-mails dans la console au lieu de les envoyer (développement uniquement) | vide |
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
| GET | `/api/health` | | `{ ok, accounts, mail, flights: "production" \| "test" \| null }` |
| POST | `/api/auth/register` | `{ email, password }` (8 caractères min.) | `201 { token, user }` ou `409 email_taken` |
| POST | `/api/auth/login` | `{ email, password }` | `{ token, user }` ou `401 bad_credentials` |
| POST | `/api/auth/logout` | | `{ ok }` |
| POST | `/api/auth/forgot` | `{ email, lang }` | `{ ok }` (même réponse si l'e-mail est inconnu) ; envoie `{PV_PUBLIC_URL}/#reset=<jeton>`, valable 1 h |
| POST | `/api/auth/reset` | `{ token, password }` | `{ token, user }` ; ferme toutes les anciennes sessions |
| POST | `/api/auth/verify` | `{ token }` | `{ ok }` ; lien `/#verify=<jeton>` envoyé à l'inscription, valable 7 jours |
| POST | `/api/auth/resend-verification` | `{ lang }` (connecté) | `{ ok }` |
| GET | `/api/me` | | `{ user: { email, verified } }` |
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

- Liens d'e-mail à usage unique, stockés hachés, avec durée de validité ; jamais construits à partir de l'en-tête `Host`.
- Les e-mails sont rédigés dans la langue de l'utilisateur (6 langues).

## Mise en production

Fichiers prêts : `Dockerfile`, `.env.example`, `deploy/Caddyfile` (HTTPS automatique), `deploy/plan-voyage.service`
(systemd), `deploy/backup.sh` (sauvegarde quotidienne, 30 jours conservés).

**Avec Docker**
```bash
cp .env.example .env        # remplir : domaine, SMTP, Amadeus
docker build -t plan-voyage .
docker run -d --restart unless-stopped -p 127.0.0.1:8080:8080 -v pv-data:/data --env-file .env plan-voyage
caddy run --config deploy/Caddyfile   # après avoir mis votre domaine dans le fichier
```

**Sans Docker (serveur Linux)**
```bash
sudo mkdir -p /opt/plan-voyage && sudo cp -r . /opt/plan-voyage && cd /opt/plan-voyage
sudo cp .env.example .env && sudo nano .env
sudo cp deploy/plan-voyage.service /etc/systemd/system/ && sudo systemctl enable --now plan-voyage
# Caddy (HTTPS) : mettre le domaine dans deploy/Caddyfile, puis le copier en /etc/caddy/Caddyfile
# Sauvegardes : crontab -e  →  17 3 * * * PV_DB=/var/lib/plan-voyage/plan-voyage.db /opt/plan-voyage/deploy/backup.sh
```

Points à vérifier :
- `PV_PUBLIC_URL` = l'adresse HTTPS réelle, `PV_TRUST_PROXY=1` derrière Caddy.
- Le port 8080 ne doit pas être ouvert sur Internet (seul Caddy, en 443, l'est).
- Tester une restauration de sauvegarde (copier le `.db` à la place de la base, serveur arrêté).
- Plusieurs serveurs en parallèle : passer de SQLite à PostgreSQL.
- À chaque mise en production du front, augmenter `VERSION` dans `sw.js` (mode hors ligne).
