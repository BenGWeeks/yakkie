from concurrent.futures import ThreadPoolExecutor
from tempfile import TemporaryDirectory
from unittest import TestCase
from unittest.mock import patch
from urllib.parse import parse_qs, urlsplit

from pairing import Registry
from portal import pairing_url


class PairingTest(TestCase):
    def setUp(self):
        folder = TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.registry = Registry(folder.name)

    def test_redeem_once_and_revoke(self):
        link = pairing_url(self.registry, "https://gateway.invalid")
        params = parse_qs(urlsplit(link).query)
        self.assertEqual(set(params), {"gateway", "pair"})
        code = params["pair"][0]
        self.assertFalse(self.registry.accepts(code))
        with ThreadPoolExecutor(max_workers=2) as pool:
            tokens = [v for v in pool.map(self.registry.redeem, [code]*2) if v]
        self.assertEqual(len(tokens), 1)
        self.assertTrue(self.registry.accepts(tokens[0]))
        self.registry.revoke_all()
        self.assertFalse(self.registry.accepts(tokens[0]))

    def test_expiry_and_refresh(self):
        old = self.registry.issue()
        with patch("pairing.time.time", return_value=10):
            current = self.registry.issue()
        self.assertIsNone(self.registry.redeem(old))
        self.assertIsNone(self.registry.redeem(current))

    def test_only_service_fields(self):
        values = dict.fromkeys(["STT_URL", "DIARIZE_URL", "TRANSLATE_URL"], "https://model.invalid")
        self.registry.save(values)
        for bad in [{"TOKEN":"x"}, {"STT_URL":"http://model.invalid"},
                    {"TRANSLATE_URL":"https://name%40user@localhost"}]:
            with self.assertRaises(ValueError):
                self.registry.save({**values, **bad})
        self.assertEqual(self.registry.settings(), values)

    def test_revoke_newest_only_and_hide_credentials(self):
        from pairing import digest
        first = self.registry.redeem(self.registry.issue())
        second = self.registry.redeem(self.registry.issue())
        report = self.registry.dashboard()
        self.assertEqual(len(report["phones"]), 2)
        for token in (first, second):
            self.assertNotIn(token, str(report))
            self.assertNotIn(digest(token), str(report))
        alias = report["phones"][0]
        self.registry.revoke_phone(alias)
        self.assertTrue(self.registry.accepts(first))
        self.assertFalse(self.registry.accepts(second))
        with self.assertRaises(ValueError):
            self.registry.revoke_phone(alias)

    def test_bounded_activity_and_clear_without_revoking(self):
        token = self.registry.redeem(self.registry.issue())
        for _ in range(22):
            self.registry.issue()
        self.assertEqual(len(self.registry.dashboard()["activity"]), 20)
        self.registry.observe("STT", False)
        self.registry.clear_history()
        self.assertTrue(self.registry.accepts(token))
        self.assertEqual(self.registry.dashboard()["activity"], [])
        self.assertEqual(self.registry.dashboard()["services"], {})

    def test_service_status_only_exposes_last_result(self):
        import server
        with patch.object(server, "observations", self.registry):
            with patch.object(server, "_post", return_value={"text": "private"}):
                server.post("TRANSLATE", {})
            self.assertTrue(self.registry.dashboard()["services"]["TRANSLATE"][1])
            with patch.object(server, "_post", side_effect=OSError("private")):
                with self.assertRaises(OSError):
                    server.post("TRANSLATE", {})
            self.assertFalse(self.registry.dashboard()["services"]["TRANSLATE"][1])
        self.assertNotIn("private", str(self.registry.dashboard()))
