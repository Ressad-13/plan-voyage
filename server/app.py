#!/usr/bin/env python3
"""Plan Voyage — backend simple (Python standard, sans dépendance).

Rôle :
  * sert les fichiers du front (remplace `python3 -m http.server`) ;
  * comptes utilisateurs (e-mail + mot de passe, PBKDF2) et jetons de session ;
  * synchronisation des voyages (fusion « dernière modification gagne ») ;
  * proxy vers l'API de vols Amadeus : les clés restent côté serveur, jamais dans le navigateur.

  * e-mails de vérification et de réinitialisation du mot de passe (SMTP).

Lancer :      python3 server/app.py                      (http://localhost:8080)
Sauvegarder : python3 server/app.py backup [fichier]     (copie cohérente de la base, même en marche)
Config (variables d'environnement, voir server/README.md) :
  PORT, PV_DB, PV_ALLOWED_ORIGIN, PV_PUBLIC_URL, PV_TRUST_PROXY, PV_SMTP_*, PV_MAIL_FROM, PV_DEV_MAIL,
  AMADEUS_CLIENT_ID, AMADEUS_CLIENT_SECRET, AMADEUS_BASE_URL, AMADEUS_ENV
"""
import hashlib
import hmac
import json
import os
import re
import secrets
import smtplib
import sqlite3
import sys
import threading
import time
import urllib.error
import urllib.parse
import urllib.request
from email.message import EmailMessage
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DB_PATH = os.environ.get("PV_DB", os.path.join(ROOT, "server", "data", "plan-voyage.db"))
PORT = int(os.environ.get("PORT", "8080"))
ALLOWED_ORIGIN = os.environ.get("PV_ALLOWED_ORIGIN", "")  # vide = même origine uniquement
PUBLIC_URL = os.environ.get("PV_PUBLIC_URL", "").rstrip("/")  # adresse publique, pour les liens des e-mails
TRUST_PROXY = os.environ.get("PV_TRUST_PROXY") == "1"         # derrière Caddy/nginx : IP réelle via X-Forwarded-For

TOKEN_TTL = 30 * 24 * 3600          # 30 jours
RESET_TTL = 3600                    # lien « mot de passe oublié » : 1 heure
VERIFY_TTL = 7 * 24 * 3600          # lien de vérification d'e-mail : 7 jours
PBKDF2_ITER = 600_000
MAX_BODY = 4_000_000                # 4 Mo (voyages avec itinéraire et dépenses)
MAX_TRIPS = 200
MAX_TRIP_BYTES = 40_000             # un voyage : itinéraire, documents, jusqu'à 150 dépenses
EMAIL_RE = re.compile(r"^[^@\s]{1,64}@[^@\s]{1,190}\.[^@\s]{2,}$")
IATA_RE = re.compile(r"^[A-Z]{3}$")
DATE_RE = re.compile(r"^\d{4}-\d{2}-\d{2}$")

# --------------------------------------------------------------------------- base de données
_local = threading.local()


def db():
    conn = getattr(_local, "conn", None)
    if conn is None:
        conn = sqlite3.connect(DB_PATH, timeout=10)
        conn.row_factory = sqlite3.Row
        conn.execute("PRAGMA foreign_keys = ON")
        _local.conn = conn
    return conn


def init_db():
    os.makedirs(os.path.dirname(DB_PATH), exist_ok=True)
    c = sqlite3.connect(DB_PATH)
    c.executescript(
        """
        PRAGMA journal_mode = WAL;
        CREATE TABLE IF NOT EXISTS users (
          id INTEGER PRIMARY KEY, email TEXT UNIQUE NOT NULL, pw_hash TEXT NOT NULL, created_at INTEGER NOT NULL);
        CREATE TABLE IF NOT EXISTS sessions (
          token_hash TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          expires_at INTEGER NOT NULL);
        CREATE TABLE IF NOT EXISTS trips (
          user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, id TEXT NOT NULL,
          updated_at INTEGER NOT NULL, deleted INTEGER NOT NULL DEFAULT 0, data TEXT NOT NULL,
          PRIMARY KEY (user_id, id));
        CREATE TABLE IF NOT EXISTS email_tokens (
          token_hash TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          kind TEXT NOT NULL, expires_at INTEGER NOT NULL);
        """
    )
    cols = [r[1] for r in c.execute("PRAGMA table_info(users)")]
    if "verified" not in cols:  # migration douce des bases existantes
        c.execute("ALTER TABLE users ADD COLUMN verified INTEGER NOT NULL DEFAULT 0")
    c.commit()
    c.close()


# --------------------------------------------------------------------------- mots de passe et jetons
def hash_password(pw):
    salt = secrets.token_bytes(16)
    dk = hashlib.pbkdf2_hmac("sha256", pw.encode(), salt, PBKDF2_ITER)
    return "pbkdf2_sha256$%d$%s$%s" % (PBKDF2_ITER, salt.hex(), dk.hex())


def check_password(pw, stored):
    try:
        _, it, salt, dk = stored.split("$")
        got = hashlib.pbkdf2_hmac("sha256", pw.encode(), bytes.fromhex(salt), int(it))
        return hmac.compare_digest(got.hex(), dk)
    except Exception:
        return False


_DUMMY_HASH = hash_password(secrets.token_hex(8))  # temps constant si l'e-mail est inconnu


def token_hash(tok):
    return hashlib.sha256(tok.encode()).hexdigest()


def new_session(user_id):
    tok = secrets.token_urlsafe(32)
    db().execute("INSERT INTO sessions VALUES (?,?,?)", (token_hash(tok), user_id, int(time.time()) + TOKEN_TTL))
    db().execute("DELETE FROM sessions WHERE expires_at < ?", (int(time.time()),))
    db().commit()
    return tok


# --------------------------------------------------------------------------- limitation simple (connexion)
_attempts = {}
_attempts_lock = threading.Lock()


def rate_limited(key, limit=10, window=600):
    now = time.time()
    with _attempts_lock:
        lst = [t for t in _attempts.get(key, []) if now - t < window]
        lst.append(now)
        _attempts[key] = lst
        if len(_attempts) > 10000:  # la mémoire ne grossit pas sans fin : clés inactives depuis 1 h purgées
            for k in [k for k, v in _attempts.items() if now - v[-1] > 3600]:
                del _attempts[k]
        return len(lst) > limit


# --------------------------------------------------------------------------- e-mails (SMTP)
class Mailer:
    """Envoi SMTP (STARTTLS, ou SSL sur le port 465). Actif si PV_SMTP_HOST, PV_MAIL_FROM (ou PV_SMTP_USER)
    et PV_PUBLIC_URL sont définis. Sinon désactivé, sauf PV_DEV_MAIL=1 qui écrit les e-mails dans la
    console (développement uniquement)."""

    def __init__(self):
        self.host = os.environ.get("PV_SMTP_HOST", "")
        self.port = int(os.environ.get("PV_SMTP_PORT", "587"))
        self.user = os.environ.get("PV_SMTP_USER", "")
        self.password = os.environ.get("PV_SMTP_PASSWORD", "")
        self.sender = os.environ.get("PV_MAIL_FROM", self.user)
        self.dev = os.environ.get("PV_DEV_MAIL") == "1"

    @property
    def enabled(self):
        # En production, PV_PUBLIC_URL est obligatoire : les liens ne doivent jamais dépendre de l'en-tête Host.
        return bool(self.host and self.sender and PUBLIC_URL) or self.dev

    def send(self, to, subject, text):
        if not self.host:
            if self.dev:
                sys.stderr.write("\n--- e-mail (PV_DEV_MAIL) à %s ---\n%s\n\n%s\n---\n" % (to, subject, text))
            return
        msg = EmailMessage()
        msg["From"], msg["To"], msg["Subject"] = self.sender, to, subject
        msg.set_content(text)
        smtp_cls = smtplib.SMTP_SSL if self.port == 465 else smtplib.SMTP
        with smtp_cls(self.host, self.port, timeout=20) as smtp:
            if self.port != 465:
                smtp.starttls()
            if self.user:
                smtp.login(self.user, self.password)
            smtp.send_message(msg)

    def send_async(self, *a):
        def run():
            try:
                self.send(*a)
            except Exception as e:  # l'échec d'envoi ne doit pas casser la requête
                sys.stderr.write("Échec d'envoi d'e-mail : %r\n" % e)
        threading.Thread(target=run, daemon=True).start()


MAILER = Mailer()

# Textes des e-mails dans les 6 langues de l'app. {link} = lien à ouvrir.
MAILS = {
    "verify": {
        "fr": ("Plan Voyage : confirmez votre e-mail", "Bonjour,\n\nConfirmez votre adresse en ouvrant ce lien (valable 7 jours) :\n{link}\n\nSi vous n'avez pas créé de compte, ignorez ce message."),
        "en": ("Plan Voyage: confirm your email", "Hello,\n\nConfirm your address by opening this link (valid for 7 days):\n{link}\n\nIf you did not create an account, ignore this message."),
        "es": ("Plan Voyage: confirma tu correo", "Hola:\n\nConfirma tu dirección abriendo este enlace (válido 7 días):\n{link}\n\nSi no has creado una cuenta, ignora este mensaje."),
        "de": ("Plan Voyage: E-Mail bestätigen", "Hallo,\n\nbestätige deine Adresse über diesen Link (7 Tage gültig):\n{link}\n\nWenn du kein Konto erstellt hast, ignoriere diese Nachricht."),
        "it": ("Plan Voyage: conferma la tua e-mail", "Ciao,\n\nconferma il tuo indirizzo aprendo questo link (valido 7 giorni):\n{link}\n\nSe non hai creato un account, ignora questo messaggio."),
        "ar": ("Plan Voyage: أكّد بريدك الإلكتروني", "مرحبًا،\n\nأكّد عنوانك بفتح هذا الرابط (صالح 7 أيام):\n{link}\n\nإذا لم تنشئ حسابًا، تجاهل هذه الرسالة."),
    },
    "reset": {
        "fr": ("Plan Voyage : nouveau mot de passe", "Bonjour,\n\nPour choisir un nouveau mot de passe, ouvrez ce lien (valable 1 heure) :\n{link}\n\nSi vous n'avez rien demandé, ignorez ce message : votre mot de passe ne change pas."),
        "en": ("Plan Voyage: new password", "Hello,\n\nTo choose a new password, open this link (valid for 1 hour):\n{link}\n\nIf you did not ask for this, ignore this message: your password stays the same."),
        "es": ("Plan Voyage: nueva contraseña", "Hola:\n\nPara elegir una nueva contraseña, abre este enlace (válido 1 hora):\n{link}\n\nSi no lo has pedido, ignora este mensaje: tu contraseña no cambia."),
        "de": ("Plan Voyage: neues Passwort", "Hallo,\n\num ein neues Passwort zu wählen, öffne diesen Link (1 Stunde gültig):\n{link}\n\nWenn du das nicht angefordert hast, ignoriere diese Nachricht: dein Passwort bleibt gleich."),
        "it": ("Plan Voyage: nuova password", "Ciao,\n\nper scegliere una nuova password, apri questo link (valido 1 ora):\n{link}\n\nSe non l'hai richiesto, ignora questo messaggio: la password non cambia."),
        "ar": ("Plan Voyage: كلمة مرور جديدة", "مرحبًا،\n\nلاختيار كلمة مرور جديدة، افتح هذا الرابط (صالح لمدة ساعة):\n{link}\n\nإذا لم تطلب ذلك، تجاهل هذه الرسالة: كلمة مرورك لا تتغير."),
    },
}


def mail_link(h, kind, user_id, email, lang):
    """Crée un jeton à usage unique et envoie le lien {PUBLIC_URL}/#<kind>=<jeton>."""
    tok = secrets.token_urlsafe(32)
    ttl = RESET_TTL if kind == "reset" else VERIFY_TTL
    db().execute("DELETE FROM email_tokens WHERE (user_id=? AND kind=?) OR expires_at<?", (user_id, kind, int(time.time())))
    db().execute("INSERT INTO email_tokens VALUES (?,?,?,?)", (token_hash(tok), user_id, kind, int(time.time()) + ttl))
    db().commit()
    base = PUBLIC_URL or "http://localhost:%d" % PORT  # jamais l'en-tête Host (falsifiable)
    subject, text = MAILS[kind].get(lang) or MAILS[kind]["fr"]
    MAILER.send_async(email, subject, text.format(link="%s/#%s=%s" % (base, kind, tok)))


def use_email_token(tok, kind):
    """Consomme un jeton d'e-mail valide ; renvoie l'id utilisateur."""
    th = token_hash(str(tok))
    row = db().execute("SELECT user_id FROM email_tokens WHERE token_hash=? AND kind=? AND expires_at>?",
                       (th, kind, int(time.time()))).fetchone()
    if not row:
        raise ApiError(400, "bad_token")
    db().execute("DELETE FROM email_tokens WHERE token_hash=?", (th,))
    return row["user_id"]


# --------------------------------------------------------------------------- sauvegarde
def backup(dest=None):
    """Copie cohérente de la base (API de sauvegarde SQLite), utilisable pendant que le serveur tourne."""
    dest = dest or os.path.join(os.path.dirname(DB_PATH), "backup-%s.db" % time.strftime("%Y%m%d-%H%M%S"))
    src = sqlite3.connect(DB_PATH)
    out = sqlite3.connect(dest)
    with out:
        src.backup(out)
    out.close()
    src.close()
    return dest


# --------------------------------------------------------------------------- Amadeus (vols)
class Amadeus:
    """Client minimal : jeton OAuth2 (client_credentials) mis en cache + Flight Offers Search.

    Le portail Self-Service d'Amadeus a fermé le 17/07/2026 : il faut désormais un accès Enterprise
    (contrat). Son URL de base se règle avec AMADEUS_BASE_URL. AMADEUS_ENV=test signale des données
    de test (non réelles) : le front les étiquette comme telles.
    """

    def __init__(self):
        self.cid = os.environ.get("AMADEUS_CLIENT_ID", "")
        self.secret = os.environ.get("AMADEUS_CLIENT_SECRET", "")
        self.env = "production" if os.environ.get("AMADEUS_ENV", "test") == "production" else "test"
        default = "https://api.amadeus.com" if self.env == "production" else "https://test.api.amadeus.com"
        self.base = os.environ.get("AMADEUS_BASE_URL", default).rstrip("/")
        self._tok, self._exp, self._lock = None, 0, threading.Lock()
        self._cache = {}

    @property
    def enabled(self):
        return bool(self.cid and self.secret)

    def _token(self):
        with self._lock:
            if self._tok and time.time() < self._exp - 60:
                return self._tok
            body = urllib.parse.urlencode(
                {"grant_type": "client_credentials", "client_id": self.cid, "client_secret": self.secret}).encode()
            req = urllib.request.Request(self.base + "/v1/security/oauth2/token", data=body,
                                         headers={"Content-Type": "application/x-www-form-urlencoded"})
            with urllib.request.urlopen(req, timeout=15) as r:
                j = json.load(r)
            self._tok, self._exp = j["access_token"], time.time() + int(j.get("expires_in", 1799))
            return self._tok

    def _get(self, path, params, ttl=600):
        key = path + "?" + urllib.parse.urlencode(sorted(params.items()))
        hit = self._cache.get(key)
        if hit and time.time() - hit[0] < ttl:
            return hit[1]
        req = urllib.request.Request(self.base + key, headers={"Authorization": "Bearer " + self._token()})
        with urllib.request.urlopen(req, timeout=25) as r:
            j = json.load(r)
        if len(self._cache) > 500:
            self._cache.clear()
        self._cache[key] = (time.time(), j)
        return j

    def locations(self, keyword):
        j = self._get("/v1/reference-data/locations",
                      {"keyword": keyword[:40], "subType": "CITY,AIRPORT", "page[limit]": "5", "view": "LIGHT"}, ttl=86400)
        return [{"iata": x.get("iataCode"), "name": x.get("name"), "type": x.get("subType"),
                 "country": (x.get("address") or {}).get("countryCode")} for x in j.get("data", []) if x.get("iataCode")]

    def offers(self, origin, dest, d1, d2, adults, currency):
        p = {"originLocationCode": origin, "destinationLocationCode": dest, "departureDate": d1,
             "adults": str(adults), "currencyCode": currency, "max": "6"}
        if d2:
            p["returnDate"] = d2
        j = self._get("/v2/shopping/flight-offers", p)
        carriers = (j.get("dictionaries") or {}).get("carriers", {})
        out = []
        for o in j.get("data", []):
            its = []
            for it in o.get("itineraries", []):
                segs = it.get("segments", [])
                if not segs:
                    continue
                its.append({
                    "from": segs[0]["departure"]["iataCode"], "to": segs[-1]["arrival"]["iataCode"],
                    "dep": segs[0]["departure"]["at"], "arr": segs[-1]["arrival"]["at"],
                    "duration": it.get("duration"), "stops": len(segs) - 1,
                    "carriers": sorted({carriers.get(s.get("carrierCode"), s.get("carrierCode")) for s in segs}),
                })
            price = o.get("price") or {}
            out.append({"price": price.get("grandTotal") or price.get("total"), "currency": price.get("currency"),
                        "itineraries": its, "lastTicketingDate": o.get("lastTicketingDate")})
        return out


AMADEUS = Amadeus()


# --------------------------------------------------------------------------- serveur HTTP
class Handler(SimpleHTTPRequestHandler):
    server_version = "PlanVoyage/1.0"

    def __init__(self, *a, **kw):
        super().__init__(*a, directory=ROOT, **kw)

    # Les fichiers internes (base de données, code serveur) ne sont jamais servis.
    def translate_path(self, path):
        full = os.path.realpath(super().translate_path(path))
        rel = os.path.relpath(full, ROOT).replace(os.sep, "/")
        first = rel.split("/")[0]
        if rel.startswith("..") or first in ("server", ".git", ".claude") or first.startswith(".env"):
            return os.path.join(ROOT, "__introuvable__")
        return full

    def end_headers(self):
        # En-têtes de sécurité (la liste des origines autorisées est dans la CSP de index.html ; voir SECURITY.md).
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Referrer-Policy", "strict-origin-when-cross-origin")
        self.send_header("X-Frame-Options", "DENY")
        self.send_header("Content-Security-Policy", "frame-ancestors 'none'; object-src 'none'; base-uri 'self'")
        self.send_header("Permissions-Policy", "camera=(), microphone=(), geolocation=(), payment=(), usb=()")
        self.send_header("Cross-Origin-Opener-Policy", "same-origin")
        if self.path.startswith("/api/"):
            self.send_header("Cache-Control", "no-store")
            origin = self.headers.get("Origin")
            if ALLOWED_ORIGIN and origin == ALLOWED_ORIGIN:
                self.send_header("Access-Control-Allow-Origin", origin)
                self.send_header("Access-Control-Allow-Headers", "Authorization, Content-Type")
                self.send_header("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS")
                self.send_header("Vary", "Origin")
        super().end_headers()

    def log_message(self, fmt, *args):  # pas de jetons dans les journaux
        sys.stderr.write("%s %s\n" % (self.log_date_time_string(), fmt % args))

    # -- utilitaires
    def json(self, status, obj):
        body = json.dumps(obj, ensure_ascii=False).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def body(self):
        try:
            n = int(self.headers.get("Content-Length") or 0)
        except ValueError:
            raise ApiError(400, "bad_length")
        if n < 0:
            raise ApiError(400, "bad_length")
        if n > MAX_BODY:
            raise ApiError(413, "too_large")
        try:
            return json.loads(self.rfile.read(n) or b"{}")
        except ValueError:
            raise ApiError(400, "bad_json")

    def user(self):
        h = self.headers.get("Authorization", "")
        if not h.startswith("Bearer "):
            raise ApiError(401, "auth_required")
        row = db().execute(
            "SELECT u.id, u.email, u.verified FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash=? AND s.expires_at>?",
            (token_hash(h[7:].strip()), int(time.time()))).fetchone()
        if not row:
            raise ApiError(401, "auth_required")
        return row

    def ip(self):
        if TRUST_PROXY:
            fwd = self.headers.get("X-Forwarded-For", "")
            if fwd:
                return fwd.split(",")[-1].strip()
        return self.client_address[0]

    # -- routage
    def do_OPTIONS(self):
        self.send_response(204)
        self.end_headers()

    def do_GET(self):
        if self.path.startswith("/api/"):
            return self.api("GET")
        return super().do_GET()

    def do_HEAD(self):
        if self.path.startswith("/api/"):
            return self.json(405, {"error": "method"})
        return super().do_HEAD()

    def do_POST(self):
        self.api("POST")

    def do_PUT(self):
        self.api("PUT")

    def do_DELETE(self):
        self.api("DELETE")

    def api(self, method):
        url = urllib.parse.urlparse(self.path)
        route = (method, url.path.rstrip("/"))
        qs = {k: v[0] for k, v in urllib.parse.parse_qs(url.query).items()}
        fn = ROUTES.get(route)
        if not fn:
            return self.json(404, {"error": "not_found"})
        try:
            status, obj = fn(self, qs)
            self.json(status, obj)
        except ApiError as e:
            self.json(e.status, {"error": e.code})
        except Exception as e:  # pragma: no cover
            sys.stderr.write("Erreur API %s %s : %r\n" % (method, url.path, e))
            self.json(500, {"error": "server"})
        finally:
            conn = getattr(_local, "conn", None)  # une connexion par requête : jamais de transaction laissée ouverte
            if conn is not None:
                if conn.in_transaction:
                    conn.rollback()
                conn.close()
                _local.conn = None


class ApiError(Exception):
    def __init__(self, status, code):
        super().__init__(code)
        self.status, self.code = status, code


# --------------------------------------------------------------------------- routes
def r_health(h, qs):
    return 200, {"ok": True, "accounts": True, "mail": MAILER.enabled,
                 "flights": AMADEUS.env if AMADEUS.enabled else None}


def _lang(b):
    lang = str(b.get("lang", "fr"))[:2]
    return lang if lang in MAILS["verify"] else "fr"


def _new_password(b):
    pw = str(b.get("password", ""))
    if not (8 <= len(pw) <= 200):
        raise ApiError(400, "bad_password")
    return pw


def _credentials(h, b):
    email = str(b.get("email", "")).strip().lower()
    if not EMAIL_RE.match(email):
        raise ApiError(400, "bad_email")
    pw = _new_password(b)
    if rate_limited("auth:" + h.ip()) or rate_limited("auth:" + email, limit=8):
        raise ApiError(429, "too_many")
    return email, pw


def r_register(h, qs):
    b = h.body()
    email, pw = _credentials(h, b)
    try:
        cur = db().execute("INSERT INTO users (email, pw_hash, created_at) VALUES (?,?,?)",
                           (email, hash_password(pw), int(time.time())))
        db().commit()
    except sqlite3.IntegrityError:
        raise ApiError(409, "email_taken")
    if MAILER.enabled:
        mail_link(h, "verify", cur.lastrowid, email, _lang(b))
    return 201, {"token": new_session(cur.lastrowid), "user": {"email": email, "verified": False}}


def r_login(h, qs):
    email, pw = _credentials(h, h.body())
    row = db().execute("SELECT id, pw_hash, verified FROM users WHERE email=?", (email,)).fetchone()
    if not row:
        check_password(pw, _DUMMY_HASH)
        raise ApiError(401, "bad_credentials")
    if not check_password(pw, row["pw_hash"]):
        raise ApiError(401, "bad_credentials")
    return 200, {"token": new_session(row["id"]), "user": {"email": email, "verified": bool(row["verified"])}}


def r_forgot(h, qs):
    """Toujours la même réponse, que l'e-mail existe ou non (pas de divulgation des comptes)."""
    if not MAILER.enabled:
        raise ApiError(503, "mail_not_configured")
    b = h.body()
    email = str(b.get("email", "")).strip().lower()
    if not EMAIL_RE.match(email):
        raise ApiError(400, "bad_email")
    if rate_limited("forgot:" + h.ip(), limit=5) or rate_limited("forgot:" + email, limit=3):
        raise ApiError(429, "too_many")
    row = db().execute("SELECT id FROM users WHERE email=?", (email,)).fetchone()
    if row:
        mail_link(h, "reset", row["id"], email, _lang(b))
    return 200, {"ok": True}


def r_reset(h, qs):
    b = h.body()
    if rate_limited("reset:" + h.ip(), limit=10):
        raise ApiError(429, "too_many")
    pw = _new_password(b)
    uid = use_email_token(b.get("token", ""), "reset")
    # Nouveau mot de passe : toutes les sessions sont fermées ; le lien prouve aussi l'e-mail.
    db().execute("UPDATE users SET pw_hash=?, verified=1 WHERE id=?", (hash_password(pw), uid))
    db().execute("DELETE FROM sessions WHERE user_id=?", (uid,))
    db().commit()
    email = db().execute("SELECT email FROM users WHERE id=?", (uid,)).fetchone()["email"]
    return 200, {"token": new_session(uid), "user": {"email": email, "verified": True}}


def r_verify(h, qs):
    b = h.body()
    if rate_limited("verify:" + h.ip(), limit=20):
        raise ApiError(429, "too_many")
    uid = use_email_token(b.get("token", ""), "verify")
    db().execute("UPDATE users SET verified=1 WHERE id=?", (uid,))
    db().commit()
    return 200, {"ok": True}


def r_resend(h, qs):
    u = h.user()
    if not MAILER.enabled:
        raise ApiError(503, "mail_not_configured")
    if u["verified"]:
        return 200, {"ok": True}
    if rate_limited("resend:%d" % u["id"], limit=3, window=3600):
        raise ApiError(429, "too_many")
    mail_link(h, "verify", u["id"], u["email"], _lang(h.body()))
    return 200, {"ok": True}


def r_logout(h, qs):
    auth = h.headers.get("Authorization", "")
    if auth.startswith("Bearer "):
        db().execute("DELETE FROM sessions WHERE token_hash=?", (token_hash(auth[7:].strip()),))
        db().commit()
    return 200, {"ok": True}


def r_me(h, qs):
    u = h.user()
    return 200, {"user": {"email": u["email"], "verified": bool(u["verified"])}}


def r_delete_me(h, qs):
    u = h.user()
    db().execute("DELETE FROM users WHERE id=?", (u["id"],))
    db().commit()
    return 200, {"ok": True}


def _all_trips(uid):
    rows = db().execute("SELECT id, updated_at, deleted, data FROM trips WHERE user_id=? ORDER BY updated_at DESC", (uid,))
    return [{"id": r["id"], "updatedAt": r["updated_at"], "deleted": bool(r["deleted"]), "data": json.loads(r["data"])}
            for r in rows]


def r_trips(h, qs):
    return 200, {"trips": _all_trips(h.user()["id"]), "serverTime": int(time.time() * 1000)}


def r_sync(h, qs):
    """Reçoit les voyages du client, garde pour chacun la version la plus récente, renvoie l'état fusionné."""
    uid = h.user()["id"]
    incoming = h.body().get("trips", [])
    # Le client garde jusqu'à 200 voyages + 100 suppressions : la limite d'envoi en tient compte.
    if not isinstance(incoming, list) or len(incoming) > MAX_TRIPS * 2:
        raise ApiError(400, "bad_trips")
    conn = db()
    for t in incoming:
        if not isinstance(t, dict):
            raise ApiError(400, "bad_trips")
        tid, upd = str(t.get("id", ""))[:64], t.get("updatedAt")
        data = json.dumps(t.get("data") or {}, ensure_ascii=False)
        if not tid or not isinstance(upd, (int, float)) or len(data) > MAX_TRIP_BYTES:
            raise ApiError(400, "bad_trips")
        conn.execute(
            """INSERT INTO trips (user_id, id, updated_at, deleted, data) VALUES (?,?,?,?,?)
               ON CONFLICT(user_id, id) DO UPDATE SET updated_at=excluded.updated_at, deleted=excluded.deleted,
               data=excluded.data WHERE excluded.updated_at > trips.updated_at""",
            (uid, tid, int(upd), 1 if t.get("deleted") else 0, data))
    count = conn.execute("SELECT COUNT(*) FROM trips WHERE user_id=? AND deleted=0", (uid,)).fetchone()[0]
    if count > MAX_TRIPS:
        conn.rollback()
        raise ApiError(400, "too_many_trips")
    conn.commit()
    return 200, {"trips": _all_trips(uid), "serverTime": int(time.time() * 1000)}


def _amadeus_call(fn, *a):
    if not AMADEUS.enabled:
        raise ApiError(503, "flights_not_configured")
    try:
        return fn(*a)
    except urllib.error.HTTPError as e:
        sys.stderr.write("Amadeus HTTP %s : %s\n" % (e.code, e.read()[:300]))
        raise ApiError(502, "flights_upstream")
    except (urllib.error.URLError, TimeoutError, OSError):
        raise ApiError(504, "flights_unreachable")


def _flights_quota(h):
    # Chaque recherche consomme le quota du fournisseur : limite par adresse IP.
    if rate_limited("flights:" + h.ip(), limit=60):
        raise ApiError(429, "too_many")


def r_locations(h, qs):
    _flights_quota(h)
    kw = qs.get("keyword", "").strip()
    if len(kw) < 2:
        raise ApiError(400, "bad_keyword")
    return 200, {"locations": _amadeus_call(AMADEUS.locations, kw), "env": AMADEUS.env}


def r_flights(h, qs):
    o, d = qs.get("origin", "").upper(), qs.get("destination", "").upper()
    d1, d2 = qs.get("departureDate", ""), qs.get("returnDate", "")
    cur = qs.get("currency", "EUR").upper()
    try:
        adults = max(1, min(9, int(qs.get("adults", "1"))))
    except ValueError:
        adults = 1
    if not (IATA_RE.match(o) and IATA_RE.match(d) and DATE_RE.match(d1) and (not d2 or DATE_RE.match(d2))
            and re.match(r"^[A-Z]{3}$", cur)):
        raise ApiError(400, "bad_params")
    _flights_quota(h)
    offers = _amadeus_call(AMADEUS.offers, o, d, d1, d2, adults, cur)
    return 200, {"offers": offers, "env": AMADEUS.env, "fetchedAt": int(time.time() * 1000)}


ROUTES = {
    ("GET", "/api/health"): r_health,
    ("POST", "/api/auth/register"): r_register,
    ("POST", "/api/auth/login"): r_login,
    ("POST", "/api/auth/logout"): r_logout,
    ("POST", "/api/auth/forgot"): r_forgot,
    ("POST", "/api/auth/reset"): r_reset,
    ("POST", "/api/auth/verify"): r_verify,
    ("POST", "/api/auth/resend-verification"): r_resend,
    ("GET", "/api/me"): r_me,
    ("DELETE", "/api/me"): r_delete_me,
    ("GET", "/api/trips"): r_trips,
    ("PUT", "/api/trips"): r_sync,
    ("GET", "/api/flights/locations"): r_locations,
    ("GET", "/api/flights/search"): r_flights,
}


def main():
    if len(sys.argv) > 1 and sys.argv[1] == "backup":
        print("Sauvegarde : " + backup(sys.argv[2] if len(sys.argv) > 2 else None))
        return
    init_db()
    srv = ThreadingHTTPServer(("0.0.0.0", PORT), Handler)
    print("Plan Voyage : http://localhost:%d  (vols Amadeus : %s ; e-mails : %s)" %
          (PORT, AMADEUS.env if AMADEUS.enabled else "non configuré, repli Google Flights",
           "SMTP" if MAILER.host else "console (PV_DEV_MAIL)" if MAILER.dev else "désactivés"))
    try:
        srv.serve_forever()
    except KeyboardInterrupt:
        pass


if __name__ == "__main__":
    main()
