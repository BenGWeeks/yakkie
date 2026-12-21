import json
import sqlite3
import unittest
from unittest.mock import patch

from lightning import InvoiceLedger


class TestInvoices(unittest.TestCase):
    def setUp(self):
        db = sqlite3.connect(":memory:")
        self.addCleanup(db.close)
        connection = patch("lightning.HTTPSConnection")
        self.conn = connection.start().return_value
        self.addCleanup(connection.stop)
        self.response = self.conn.getresponse.return_value
        self.response.status = 201
        self.ref = "a" * 64
        self.response.read.return_value = json.dumps({"payment_hash": self.ref, "bolt11": "lnbcfixture"})
        self.ledger = InvoiceLedger(db, "https://bank.invalid", "fixture")
        self.receipt, _ = self.ledger.issue(21)

    def test_invoice_only_and_duplicate_poll(self):
        method, path, body, headers = self.conn.request.call_args.args
        self.assertEqual((method, path), ("POST", "/api/v1/payments"))
        self.assertIs(json.loads(body)["out"], False)
        self.assertEqual(headers["X-Api-Key"], "fixture")
        self.response.status = 200
        self.response.read.return_value = '{"paid":false}'
        self.assertFalse(self.ledger.reconcile(self.receipt))
        self.response.read.return_value = json.dumps({"paid": True, "details": {
            "payment_hash": self.ref, "amount": 21000, "status": "success"}})
        for _ in range(2):
            self.assertTrue(self.ledger.reconcile(self.receipt))
        self.assertEqual(self.ledger.received_sats(self.receipt), 21)
        self.assertEqual(self.ledger.received_sats("X"*43), 0)

    def test_reject_mismatch(self):
        with self.assertRaises(LookupError):
            self.ledger.reconcile("X"*43)
        for details in [None, {"payment_hash": self.ref, "amount": 21, "status":"success"},
                        {"payment_hash":"b"*64, "amount":21000, "status":"success"}]:
            self.response.read.return_value = json.dumps({"paid":True, "details":details})
            with self.assertRaises(ValueError):
                self.ledger.reconcile(self.receipt)
        self.assertEqual(self.ledger.received_sats(self.receipt), 0)

    def test_no_redirect_or_invalid_amount(self):
        with self.assertRaises(ValueError):
            self.ledger.issue(-1)
        self.response.status = 302
        with self.assertRaises(RuntimeError):
            self.receipt, _ = self.ledger.issue(21)
        self.assertEqual(self.conn.request.call_count, 2)

    def test_guest_debits(self):
        guest = dict(guest_receipt=self.receipt)
        self.assertFalse(self.ledger.spend("clip", 1, **guest))
        self.response.read.return_value = json.dumps({"paid": True, "details": {
            "payment_hash": self.ref, "amount": 21000, "status": "success"}})
        self.ledger.reconcile(self.receipt)
        self.assertEqual(self.ledger.balance(**guest), 21)
        for _ in range(2):
            self.assertTrue(self.ledger.spend("clip", 8, **guest))
        self.assertFalse(self.ledger.spend("clip2", 14, **guest))
        self.assertEqual(self.ledger.balance(**guest), 13)

    def test_npub_credits(self):
        try:
            from nostr_sdk import Keys
        except ImportError:
            self.skipTest("Optional signer SDK")
        user = dict(verified_npub=Keys.generate().public_key().to_bech32())
        for value in ["b", "c"]:
            ref = value*64
            self.response.read.return_value = json.dumps({"payment_hash": ref, "bolt11": "lnbcfixture"})
            receipt,_ = self.ledger.issue(10, **user)
            self.response.read.return_value = json.dumps({"paid": True, "details": {
                "payment_hash": ref, "amount": 10000, "status":"success"}})
            self.ledger.reconcile(receipt)
            self.assertEqual(self.ledger.balance(guest_receipt=receipt),0)
        self.assertEqual(self.ledger.balance(**user),20)
        self.assertTrue(self.ledger.spend("order", 9, **user))
        self.assertEqual(self.ledger.balance(**user),11)
        self.assertEqual(self.ledger.balance(verified_npub=Keys.generate().public_key().to_bech32()),0)
