from contextlib import closing
import base64
import http.client
import json
import tempfile
import threading
import unittest
from unittest.mock import patch

import server
from pairing import Registry
from portal import origin
try:
    from nostr_sdk import Keys, Kind, EventBuilder, Tag
except ImportError:
    Keys = None


@unittest.skipIf(Keys is None, "Optional signer SDK")
class TestLogin(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.registry = Registry(folder.name)
        self.keys = Keys.generate()
        self.npub = self.keys.public_key().to_bech32()
        self.url = origin("https://gateway.invalid") + "/session"
        self.registry.set_allowed([self.npub])

    def header(self, method="POST"):
        tags = [Tag.parse(["u",self.url]), Tag.parse(["method",method])]
        event = EventBuilder(Kind(27235), "").tags(tags).finalize(self.keys)
        return "Nostr " + base64.b64encode(event.as_json().encode()).decode()

    def test_signature_and_revocation(self):
        with self.assertRaises(ValueError):
            self.registry.login(self.npub, self.url)
        with self.assertRaises(ValueError):
            self.registry.login(self.header("GET"), self.url)
        header = self.header()
        with self.assertRaises(ValueError):
            self.registry.login(header, self.url + "/elsewhere")
        with patch("identity.time.time",return_value=0), self.assertRaises(ValueError):
            self.registry.login(header, self.url)
        token, owner = self.registry.login(header,self.url)
        self.assertEqual(self.registry.owner(token),self.npub)
        self.assertEqual(owner, self.npub)
        with self.assertRaises(ValueError):
            self.registry.login(header,self.url)
        self.registry.set_allowed([])
        self.assertIsNone(self.registry.owner(token))
        with self.assertRaises(ValueError):
            self.registry.login(self.header(), self.url)

    def test_strict_gateway(self):
        with server.PrivateServer(("localhost",0),server.Handler) as srv:
            srv.only_signer = True
            srv.registry = self.registry
            srv.login_url = self.url
            srv.auth = b"Bearer original"
            thread = threading.Thread(target=srv.serve_forever,daemon=True)
            thread.start()
            def post(path, header):
                with closing(http.client.HTTPConnection("localhost",srv.server_port, timeout=3)) as conn:
                    conn.request("POST",path,body=b"",headers={"Authorization":header})
                    result = conn.getresponse()
                    return result.status, json.loads(result.read())
            try:
                self.assertEqual(post("/pair","Bearer "+self.registry.issue())[0],404)
                self.assertEqual(post("/clip","Bearer original")[0],401)
                status,result=post("/session",self.header())
                self.assertEqual(status,200)
                self.assertEqual(result["owner"],self.keys.public_key().to_hex())
                self.assertEqual(post("/clip","Bearer "+result["token"])[0],413)
            finally:
                srv.shutdown()
                thread.join()
