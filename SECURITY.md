# Sécurité

## Règles de sécurité du navigateur (CSP)

Elles sont dans `index.html` (balise `<meta http-equiv="Content-Security-Policy">`), donc actives partout :
avec `server/app.py`, sur un hébergement statique ou derrière Caddy. Le navigateur bloque tout ce qui n'est pas listé.

| Directive | Autorisé | Pourquoi |
|---|---|---|
| `default-src` | `'self'` | par défaut, uniquement les fichiers de l'app |
| `script-src` | `'self'`, `https://unpkg.com/maplibre-gl@4.7.1/dist/` | code de l'app + bibliothèque de la carte 3D (version figée) ; aucun script en ligne |
| `style-src` | `'self'`, `'unsafe-inline'`, unpkg (CSS MapLibre) | `'unsafe-inline'` : l'app pose des styles sur les éléments (animations) ; aucun risque d'exécution de code |
| `font-src` | `'self'` | Cormorant Garamond, Inter, Pinyon Script hébergées dans `assets/fonts/` (licence OFL) |
| `img-src` | `'self'`, `data:`, `blob:`, `tile.openstreetmap.org` | photos locales, tuiles de la carte |
| `connect-src` | `'self'`, `blob:`, `open.er-api.com`, `cdn.jsdelivr.net`, `api.open-meteo.com`, `tile.openstreetmap.org` | backend, textures du logo 3D décodées en mémoire (`blob:`, jamais un site extérieur), taux de change (+ secours), visa, météo, tuiles |
| `worker-src` / `child-src` | `'self'`, `blob:` | service worker (hors ligne), workers de la carte |
| `object-src` | `'none'` | aucun plugin |
| `base-uri`, `form-action` | `'self'` | empêche le détournement des liens et formulaires |

**Ajouter une API ou un CDN** : ajouter son origine dans la bonne directive de `index.html`, sinon elle est bloquée
(message « Content Security Policy » dans la console). Si le backend est sur un autre domaine (`window.PV_API_BASE`),
ajouter ce domaine à `connect-src`.

**Bibliothèque de la carte** : chargée avec une empreinte d'intégrité (SRI, `js/app.js`). Si le fichier publié sur
unpkg était modifié, le navigateur le refuserait et l'app continuerait sans la carte. Pour changer de version : mettre à
jour le numéro dans `js/app.js` **et** dans la CSP, puis recalculer les empreintes :
```bash
curl -s https://unpkg.com/maplibre-gl@VERSION/dist/maplibre-gl.js  | openssl dgst -sha384 -binary | openssl base64 -A
curl -s https://unpkg.com/maplibre-gl@VERSION/dist/maplibre-gl.css | openssl dgst -sha384 -binary | openssl base64 -A
```

## En-têtes envoyés par le serveur

`server/app.py` ajoute à toutes les réponses : `X-Frame-Options: DENY` et `frame-ancestors 'none'` (l'app ne peut pas
être intégrée dans une autre page, contre le détournement de clics), `X-Content-Type-Options: nosniff`,
`Referrer-Policy`, `Permissions-Policy` (caméra, micro, position, paiement désactivés), `Cross-Origin-Opener-Policy`.
Caddy ajoute `Strict-Transport-Security` (HTTPS obligatoire). Sur un hébergement statique, configurer au moins
`frame-ancestors 'none'` chez l'hébergeur (impossible dans une balise `<meta>`).

## Backend

- Mots de passe : PBKDF2-SHA256, 600 000 itérations, sel aléatoire. Jetons de session et liens d'e-mail aléatoires,
  stockés hachés, à durée limitée ; liens d'e-mail à usage unique, construits avec `PV_PUBLIC_URL` uniquement.
- Limitation des tentatives (connexion, mot de passe oublié, vérification) ; tailles de requête et nombre de voyages limités.
- Aucune clé d'API dans le front ni dans git : variables d'environnement (`.env`, ignoré par git).
- `server/`, `.git` et fichiers cachés ne sont jamais servis.

## Vérifié (décembre 2026)
- Avec ces règles : carte 3D, tuiles, polices, taux, visa, météo, comptes et mode hors ligne fonctionnent, sans violation.
- Un script injecté dans la page (balise ou attribut `onerror`) et un script d'un autre CDN sont bloqués.
- Une bibliothèque de carte modifiée est refusée ; la fiche destination reste utilisable.

## Signaler une faille
Ouvrir un ticket privé (GitHub → Security → Report a vulnerability) plutôt qu'un ticket public.
