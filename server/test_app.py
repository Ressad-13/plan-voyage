"""Tests du backend : python3 -m unittest server/test_app.py

Le « faux Amadeus » ci-dessous sert UNIQUEMENT aux tests (vérifier le proxy et la mise en forme) :
ses valeurs ne sont jamais affichées dans l'application.
"""
import json
import os
import sys
import tempfile
import threading
import unittest
import urllib.error
import urllib.request
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer


class FakeAmadeus(BaseHTTPRequestHandler):
    def log_message(self, *a):
        pass

    def _send(self, obj):
        b = json.dumps(obj).encode()
        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(b)))
        self.end_headers()
        self.wfile.write(b)

    def do_POST(self):
        self.rfile.read(int(self.headers.get("Content-Length") or 0))
        self._send({"access_token": "tok-test", "expires_in": 1799})

    def do_GET(self):
        assert self.headers.get("Authorization") == "Bearer tok-test"
        if self.path.startswith("/v1/reference-data/locations"):
            return self._send({"data": [{"iataCode": "DJE", "name": "DJERBA", "subType": "CITY", "address": {"countryCode": "TN"}}]})
        self._send({
            "data": [{"price": {"grandTotal": "321.00", "currency": "EUR"}, "itineraries": [
                {"duration": "PT5H10M", "segments": [
                    {"departure": {"iataCode": "DJE", "at": "2027-05-02T08:00:00"}, "arrival": {"iataCode": "TUN", "at": "2027-05-02T09:00:00"}, "carrierCode": "XX"},
                    {"departure": {"iataCode": "TUN", "at": "2027-05-02T10:00:00"}, "arrival": {"iataCode": "JTR", "at": "2027-05-02T13:10:00"}, "carrierCode": "XX"}]}]}],
            "dictionaries": {"carriers": {"XX": "TEST AIR"}}})


def serve(handler):
    srv = ThreadingHTTPServer(("127.0.0.1", 0), handler)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return srv


class BackendTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.fake = serve(FakeAmadeus)
        cls.tmp = tempfile.mkdtemp()
        os.environ.update({"PV_DB": os.path.join(cls.tmp, "t.db"), "AMADEUS_CLIENT_ID": "id", "AMADEUS_CLIENT_SECRET": "s",
                           "AMADEUS_BASE_URL": "http://127.0.0.1:%d" % cls.fake.server_port})
        sys.path.insert(0, os.path.dirname(__file__))
        import app
        app.PBKDF2_ITER = 1000
        app.init_db()
        cls.app = app
        cls.srv = serve(app.Handler)
        cls.base = "http://127.0.0.1:%d" % cls.srv.server_port

    @classmethod
    def tearDownClass(cls):
        cls.srv.shutdown()
        cls.fake.shutdown()

    def call(self, method, path, body=None, token=None):
        req = urllib.request.Request(self.base + path, method=method,
                                     data=None if body is None else json.dumps(body).encode())
        req.add_header("Content-Type", "application/json")
        if token:
            req.add_header("Authorization", "Bearer " + token)
        try:
            with urllib.request.urlopen(req) as r:
                return r.status, json.load(r)
        except urllib.error.HTTPError as e:
            return e.code, json.load(e)

    def test_health(self):
        s, j = self.call("GET", "/api/health")
        self.assertEqual((s, j["flights"]), (200, "test"))

    def test_accounts_and_sync(self):
        s, j = self.call("POST", "/api/auth/register", {"email": "A@exemple.com", "password": "motdepasse1"})
        self.assertEqual(s, 201)
        tok = j["token"]
        self.assertEqual(self.call("POST", "/api/auth/register", {"email": "a@exemple.com", "password": "motdepasse1"})[0], 409)
        self.assertEqual(self.call("POST", "/api/auth/login", {"email": "a@exemple.com", "password": "mauvais!!"})[0], 401)
        s, j = self.call("POST", "/api/auth/login", {"email": "a@exemple.com", "password": "motdepasse1"})
        self.assertEqual(s, 200)
        tok2 = j["token"]
        self.assertEqual(self.call("GET", "/api/trips")[0], 401)

        trip = {"id": "t1", "updatedAt": 100, "deleted": False, "data": {"dest": "lisbon", "trav": 2}}
        s, j = self.call("PUT", "/api/trips", {"trips": [trip]}, tok)
        self.assertEqual(j["trips"][0]["data"]["dest"], "lisbon")
        # Une version plus ancienne ne remplace pas la récente ; une plus récente oui (autre appareil).
        self.call("PUT", "/api/trips", {"trips": [dict(trip, updatedAt=50, data={"dest": "istanbul"})]}, tok2)
        self.assertEqual(self.call("GET", "/api/trips", token=tok)[1]["trips"][0]["data"]["dest"], "lisbon")
        self.call("PUT", "/api/trips", {"trips": [dict(trip, updatedAt=200, deleted=True, data={})]}, tok2)
        self.assertTrue(self.call("GET", "/api/trips", token=tok)[1]["trips"][0]["deleted"])

        self.call("POST", "/api/auth/logout", token=tok)
        self.assertEqual(self.call("GET", "/api/me", token=tok)[0], 401)
        self.assertEqual(self.call("DELETE", "/api/me", token=tok2)[0], 200)
        self.assertEqual(self.call("POST", "/api/auth/login", {"email": "a@exemple.com", "password": "motdepasse1"})[0], 401)

    def test_validation(self):
        self.assertEqual(self.call("POST", "/api/auth/register", {"email": "x", "password": "motdepasse1"})[1]["error"], "bad_email")
        self.assertEqual(self.call("POST", "/api/auth/register", {"email": "b@exemple.com", "password": "court"})[1]["error"], "bad_password")
        self.assertEqual(self.call("GET", "/api/flights/search?origin=DJ&destination=JTR&departureDate=2027-05-02")[0], 400)

    def test_email_verify_and_reset(self):
        sent = []
        m = self.app.MAILER
        old = (m.dev, m.send_async)
        m.dev, m.send_async = True, lambda to, subj, text: sent.append((to, subj, text))
        try:
            self.assertTrue(self.call("GET", "/api/health")[1]["mail"])
            s, j = self.call("POST", "/api/auth/register", {"email": "c@exemple.com", "password": "motdepasse1", "lang": "en"})
            tok = j["token"]
            self.assertFalse(j["user"]["verified"])
            to, subj, text = sent[-1]
            self.assertEqual((to, subj), ("c@exemple.com", "Plan Voyage: confirm your email"))
            vtok = text.split("#verify=")[1].split()[0]
            self.assertEqual(self.call("POST", "/api/auth/verify", {"token": vtok})[0], 200)
            self.assertEqual(self.call("POST", "/api/auth/verify", {"token": vtok})[1]["error"], "bad_token")  # usage unique
            self.assertTrue(self.call("GET", "/api/me", token=tok)[1]["user"]["verified"])

            # Mot de passe oublié : même réponse pour un e-mail inconnu, aucun e-mail envoyé.
            n = len(sent)
            self.assertEqual(self.call("POST", "/api/auth/forgot", {"email": "inconnu@exemple.com"}), (200, {"ok": True}))
            self.assertEqual(len(sent), n)
            self.assertEqual(self.call("POST", "/api/auth/forgot", {"email": "c@exemple.com", "lang": "fr"})[0], 200)
            rtok = sent[-1][2].split("#reset=")[1].split()[0]
            self.assertTrue(sent[-1][2].count("http://localhost:"))  # jamais l'en-tête Host
            self.assertEqual(self.call("POST", "/api/auth/reset", {"token": rtok, "password": "court"})[1]["error"], "bad_password")
            s, j = self.call("POST", "/api/auth/reset", {"token": rtok, "password": "nouveaumdp1"})
            self.assertEqual(s, 200)
            self.assertEqual(self.call("GET", "/api/me", token=tok)[0], 401)  # anciennes sessions fermées
            self.assertEqual(self.call("POST", "/api/auth/login", {"email": "c@exemple.com", "password": "nouveaumdp1"})[0], 200)
            self.assertEqual(self.call("POST", "/api/auth/reset", {"token": rtok, "password": "autremdp12"})[1]["error"], "bad_token")
        finally:
            m.dev, m.send_async = old

    def test_mail_disabled(self):
        self.assertEqual(self.call("POST", "/api/auth/forgot", {"email": "x@exemple.com"})[1]["error"], "mail_not_configured")

    def test_backup(self):
        dest = os.path.join(self.tmp, "sauvegarde.db")
        self.app.backup(dest)
        import sqlite3
        c = sqlite3.connect(dest)
        self.assertIn("users", [r[0] for r in c.execute("SELECT name FROM sqlite_master WHERE type='table'")])
        c.close()

    def test_flights_proxy(self):
        s, j = self.call("GET", "/api/flights/locations?keyword=Djerba")
        self.assertEqual(j["locations"][0]["iata"], "DJE")
        s, j = self.call("GET", "/api/flights/search?origin=DJE&destination=JTR&departureDate=2027-05-02&adults=2")
        self.assertEqual(s, 200)
        o = j["offers"][0]
        self.assertEqual((o["price"], o["currency"], j["env"]), ("321.00", "EUR", "test"))
        it = o["itineraries"][0]
        self.assertEqual((it["from"], it["to"], it["stops"], it["carriers"]), ("DJE", "JTR", 1, ["TEST AIR"]))

    def test_flights_not_configured(self):
        cid = self.app.AMADEUS.cid
        self.app.AMADEUS.cid = ""
        try:
            self.assertEqual(self.call("GET", "/api/flights/locations?keyword=Djerba")[1]["error"], "flights_not_configured")
        finally:
            self.app.AMADEUS.cid = cid

    def test_bad_content_length(self):
        import http.client
        c = http.client.HTTPConnection("127.0.0.1", self.srv.server_port, timeout=5)
        c.putrequest("POST", "/api/auth/login"); c.putheader("Content-Length", "-5"); c.endheaders()
        r = c.getresponse()
        self.assertEqual((r.status, json.load(r)["error"]), (400, "bad_length"))
        c.close()

    def test_sync_accepts_client_tombstones(self):
        s, j = self.call("POST", "/api/auth/register", {"email": "d@exemple.com", "password": "motdepasse1"})
        trips = [{"id": "x%d" % i, "updatedAt": i + 1, "deleted": i >= 200, "data": {} if i >= 200 else {"dest": "lisbon"}} for i in range(300)]
        self.assertEqual(self.call("PUT", "/api/trips", {"trips": trips}, j["token"])[0], 200)

    def test_static_and_private_files(self):
        with urllib.request.urlopen(self.base + "/index.html") as r:
            self.assertEqual(r.status, 200)
        for p in ("/server/app.py", "/%73erver/app.py", "/.git/config", "/server/../server/app.py"):
            with self.assertRaises(urllib.error.HTTPError, msg=p) as cm:
                urllib.request.urlopen(self.base + p)
            self.assertEqual(cm.exception.code, 404)


if __name__ == "__main__":
    unittest.main()
