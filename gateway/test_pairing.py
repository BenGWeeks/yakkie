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
