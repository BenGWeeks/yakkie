import http.client
import json
import secrets
import threading
import unittest
from unittest.mock import patch

import server


class TypedReplies(unittest.TestCase):
    def setUp(self):
        self.srv = server.PrivateServer(("localhost", 0), server.Handler)
        self.auth = "Bearer " + secrets.token_urlsafe()
        self.srv.auth = self.auth.encode()
        thread = threading.Thread(target=self.srv.serve_forever, args=(0.02,), daemon=True)
        thread.start()
        self.addCleanup(self.srv.server_close)
        self.addCleanup(thread.join)
        self.addCleanup(self.srv.shutdown)
        self.data = {"text": "  Köszönöm! ", "from": "hu", "to": "en"}

    def send(self, body, expected, auth=None, mime="application/json"):
        conn = http.client.HTTPConnection("localhost", self.srv.server_port, timeout=3)
        try:
            headers = {"Authorization": self.auth if auth is None else auth, "Content-Type": mime}
            raw = body if isinstance(body, bytes) else json.dumps(body).encode()
            conn.request("POST", "/text", raw, headers)
            response = conn.getresponse()
            self.assertEqual(response.status, expected)
            self.assertEqual(response.getheader("Cache-Control"), "no-store")
            return json.loads(response.read())
        finally:
            conn.close()

    @patch("server.translate", return_value="Thank you!")
    def test_live_clip_can_continue(self, translate):
        with server.BUSY:
            result = self.send(self.data, 200, mime="application/json; charset=utf-8")
        self.assertEqual(result, {"lines": [{"id": -1, "start": 0, "reply": "en",
                                             "text": "Köszönöm!", "translation": "Thank you!"}]})
        translate.assert_called_once_with("Köszönöm!", "hu", "en")

    @patch("server.translate")
    def test_auth_and_validation(self, translate):
        self.send(self.data, 401, auth="")
        self.send(self.data, 401, auth="Bearer invalid")
        self.send(self.data, 415, mime="text/plain")
        self.send(b"x" * (server.MAX_TEXT_SIZE + 1), 413)
        for invalid in [b"{", b"\xff", [], {}, dict(self.data, extra=True)]:
            self.send(invalid, 400)
        for field, value in [("from", "auto"), ("to", "hu"), ("to", "unknown"),
                             ("from", []), ("text", None), ("text", "   "),
                             ("text", "x" * 501), ("text", "\ud800"), ("text", "\x00")]:
            self.send({**self.data, field: value}, 400)
        with server.TEXT_BUSY:
            self.send(self.data, 429)
        self.srv.only_signer = True
        self.send(self.data, 401)
        translate.assert_not_called()

    @patch("server.translate", side_effect=ValueError("private content"))
    def test_backend_failure_redacts_text(self, translate):
        self.assertEqual(self.send(self.data, 502), {"error": "Processing failed"})
