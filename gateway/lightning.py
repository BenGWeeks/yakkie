"""Optional cloud billing adapter. Never loaded by the private speech gateway."""

import hashlib
import secrets
import json
import re
from http.client import HTTPSConnection
from urllib.parse import urlsplit


class InvoiceLedger:
    """Pass a dedicated SQLite connection, trusted LNbits origin and invoice-only key."""

    def __init__(self, db, origin, invoice_key):
        server = urlsplit(origin)
        if (server.scheme != "https" or not server.hostname or server.username is not None
                or server.path not in ("", "/") or server.query or server.fragment
                or not invoice_key.strip()):
            raise ValueError("Invalid LNbits configuration")
        self._server = server
        self._key = invoice_key
        self.db = db
        self.db.execute("""CREATE TABLE IF NOT EXISTS passes (
            payment_hash TEXT PRIMARY KEY, receipt_hash TEXT NOT NULL UNIQUE,
            sats INTEGER NOT NULL, settled INTEGER NOT NULL DEFAULT 0)""")

        self.db.executescript("""
            CREATE TABLE IF NOT EXISTS owners(receipt_hash TEXT PRIMARY KEY, holder TEXT NOT NULL);
            CREATE TABLE IF NOT EXISTS usage(holder TEXT, reference TEXT, sats INTEGER NOT NULL,
                PRIMARY KEY(holder,reference));
        """)

    def _request(self, path, payload=None):
        conn = HTTPSConnection(self._server.hostname, self._server.port, timeout=10)
        try:
            conn.request("POST" if payload else "GET", "/api/v1/payments" + path,
                         json.dumps(payload) if payload else None,
                         {"X-Api-Key": self._key, "Content-Type": "application/json"})
            response = conn.getresponse()
            if response.status not in (200, 201):
                raise RuntimeError("Invoice service unavailable")
            data = json.loads(response.read(65537))
            if not isinstance(data, dict):
                raise ValueError("Invalid invoice service response")
            return data
        finally:
            conn.close()

    def issue(self, sats, *, verified_npub=None):
        """Price comes from the server. The client retains a random receipt, no login."""
        if type(sats) is not int or not 0 < sats <= 2**63 // 1000:
            raise ValueError("Invalid order")
        receipt = secrets.token_urlsafe(32)
        receipt_hash = self._receipt_hash(receipt)
        holder = "guest:" + receipt_hash
        if verified_npub is not None:
            from identity import public_id
            holder = public_id(verified_npub)
        result = self._request("", {"out": False, "amount": sats, "unit": "sat",
                                   "memo": "Yakkie Cloud"})
        ref = result.get("payment_hash")
        invoice = result.get("bolt11") or result.get("payment_request")
        if (not isinstance(ref, str) or not re.fullmatch("[0-9a-f]{64}", ref)
                or not isinstance(invoice, str) or not invoice.lower().startswith("lnbc")):
            raise ValueError("Invalid Lightning invoice")
        with self.db:
            self.db.execute("INSERT INTO passes(payment_hash, receipt_hash, sats) VALUES(?,?,?)",
                            (ref, receipt_hash, sats))
            self.db.execute("INSERT INTO owners VALUES(?,?)", (receipt_hash, holder))
        return receipt, invoice

    @staticmethod
    def _receipt_hash(receipt):
        if not isinstance(receipt, str) or not re.fullmatch("[A-Za-z0-9_-]{43}", receipt):
            raise LookupError("Unknown receipt")
        return hashlib.sha256(receipt.encode("ascii")).hexdigest()

    def reconcile(self, receipt):
        """Count a wallet-confirmed receipt once, even with concurrent pollers."""
        receipt_hash = self._receipt_hash(receipt)
        order = self.db.execute(
            "SELECT payment_hash, sats, settled FROM passes WHERE receipt_hash=?",
            (receipt_hash,)).fetchone()
        if not order:
            raise LookupError("Unknown invoice")
        ref, sats, settled = order
        if settled:
            return True
        status = self._request("/" + ref)
        if status.get("paid") is not True:
            return False
        payment = status.get("details")
        if (not isinstance(payment, dict) or payment.get("payment_hash") != ref
                or payment.get("amount") != sats * 1000 or payment.get("status") != "success"):
            raise ValueError("Unverified payment")
        with self.db:
            self.db.execute("UPDATE passes SET settled=1 WHERE payment_hash=? AND receipt_hash=? AND settled=0",
                            (ref, receipt_hash))
        return True

    def received_sats(self, receipt):
        receipt_hash = self._receipt_hash(receipt)
        return self.db.execute(
            "SELECT COALESCE(SUM(sats),0) FROM passes WHERE receipt_hash=? AND settled=1",
            (receipt_hash,)).fetchone()[0]

    def holder(self, *, verified_npub=None, guest_receipt=None):
        """Use only the npub resolved from the session by the gateway."""
        if verified_npub is not None and guest_receipt is None:
            from identity import public_id
            return public_id(verified_npub)
        if guest_receipt is not None and verified_npub is None:
            return "guest:" + self._receipt_hash(guest_receipt)
        raise ValueError("Supply one verified identity")

    def balance(self, **identity):
        holder = self.holder(**identity)
        return self.db.execute("""
            SELECT COALESCE((SELECT SUM(sats) FROM passes JOIN owners USING(receipt_hash)
                WHERE settled=1 AND holder=?),0) -
                COALESCE((SELECT SUM(sats) FROM usage WHERE holder=?),0)
        """, (holder, holder)).fetchone()[0]

    def spend(self, reference, sats, **identity):
        """The server chooses a stable reference per billable action and computes the charge."""
        if type(sats) is not int or sats <= 0 or not reference:
            raise ValueError("Invalid debit")
        holder = self.holder(**identity)
        with self.db:
            self.db.execute("BEGIN IMMEDIATE")
            existing = self.db.execute("SELECT sats FROM usage WHERE holder=? AND reference=?",
                                       (holder, reference)).fetchone()
            if existing:
                if existing != (sats,):
                    raise ValueError("Different charge for same action")
                return True
            if self.balance(**identity) < sats:
                return False
            self.db.execute("INSERT INTO usage VALUES(?,?,?)", (holder, reference, sats))
        return True
