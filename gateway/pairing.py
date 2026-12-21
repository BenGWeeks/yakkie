"""Optional private device registry and upstream configuration."""
import hashlib
import json
import os
import re
import secrets
import sqlite3
import time
from contextlib import closing
from pathlib import Path
from urllib.parse import urlsplit
import ipaddress

FIELDS = ("STT_URL", "STT_MODEL", "DIARIZE_URL", "TRANSLATE_URL", "OLLAMA_URL", "OLLAMA_MODEL")


def origin(value):
    url = urlsplit(value)
    if (url.scheme != "https" or not url.hostname or url.username is not None
            or url.path or url.query or url.fragment or not re.fullmatch(r'https://[A-Za-z0-9.:-]+', value)
            or len(value) > 255 or url.port == 0):
        raise ValueError("Use the HTTPS gateway origin without a path")
    return value


def validate(values):
    if not isinstance(values, dict) or not set(values).issubset(FIELDS):
        raise ValueError()
    for key in FIELDS:
        value = values.get(key, "")
        if not isinstance(value, str) or len(value) > 1024 or not value.isprintable():
            raise ValueError()
        if key.endswith("_URL") and (key != "OLLAMA_URL" or value):
            url = urlsplit(value)
            local = url.hostname == "localhost"
            if url.scheme == "http" and not local:
                local = ipaddress.ip_address(url.hostname).is_loopback
            if (not url.hostname or url.username is not None or url.query or url.fragment
                    or url.port == 0 or any(ch.isspace() for ch in value)
                    or not (url.scheme == "https" or (url.scheme == "http" and local))):
                raise ValueError()
    if bool(values.get("OLLAMA_URL")) != bool(values.get("OLLAMA_MODEL")):
        raise ValueError()
    return {k: v for k, v in values.items() if v}


def digest(value):
    return hashlib.sha256(value.encode("ascii")).hexdigest()


class Registry:
    def __init__(self, directory):
        folder = Path(directory).expanduser()
        folder.mkdir(mode=0o700, parents=True, exist_ok=True)
        if folder.stat().st_uid != os.getuid() or folder.stat().st_mode & 0o077:
            raise ValueError("Use a private directory owned by the gateway user")
        self.path = folder / "devices.sqlite"
        with closing(sqlite3.connect(self.path)) as db:
            db.executescript("""
                CREATE TABLE IF NOT EXISTS activity (ts INTEGER, action TEXT);
                CREATE TABLE IF NOT EXISTS observations (service TEXT PRIMARY KEY, ts INTEGER, ok INTEGER);
                CREATE TABLE IF NOT EXISTS ticket (digest TEXT PRIMARY KEY, expiry REAL);
                CREATE TABLE IF NOT EXISTS allowed (npub TEXT PRIMARY KEY);
                CREATE TABLE IF NOT EXISTS sessions (digest TEXT PRIMARY KEY, npub TEXT, expiry REAL);
                CREATE TABLE IF NOT EXISTS used (event TEXT PRIMARY KEY, expires REAL);
                CREATE TABLE IF NOT EXISTS device (digest TEXT PRIMARY KEY);
                CREATE TABLE IF NOT EXISTS settings (id INTEGER PRIMARY KEY, data TEXT);
            """)

    def settings(self):
        with closing(sqlite3.connect(self.path)) as db:
            row = db.execute("SELECT data FROM settings WHERE id=1").fetchone()
            return validate(json.loads(row[0])) if row else {}

    def save(self, values):
        with closing(sqlite3.connect(self.path)) as db, db:
            self._record(db, "Settings saved")
            db.execute("INSERT OR REPLACE INTO settings VALUES(1,?)", (json.dumps(validate(values)),))

    def issue(self):
        code = secrets.token_urlsafe(32)
        with closing(sqlite3.connect(self.path)) as db, db:
            db.execute("DELETE FROM ticket")
            self._record(db, "Pairing code created")
            db.execute("INSERT INTO ticket VALUES(?,?)", (digest(code), time.time()+120))
        return code

    def redeem(self, code):
        if not re.fullmatch(r"[A-Za-z0-9_-]{43}", code):
            return None
        with closing(sqlite3.connect(self.path)) as db, db:
            if not db.execute("DELETE FROM ticket WHERE digest=? AND expiry>?",
                              (digest(code), time.time())).rowcount:
                return None
            token = secrets.token_urlsafe(32)
            self._record(db, "Phone paired")
            db.execute("INSERT INTO device VALUES(?)", (digest(token),))
            return token

    def accepts(self, token):
        if not re.fullmatch(r"[A-Za-z0-9_-]{43}", token):
            return False
        with closing(sqlite3.connect(self.path)) as db:
            return bool(db.execute("SELECT 1 FROM device WHERE digest=?", (digest(token),)).fetchone())

    def revoke_all(self):
        with closing(sqlite3.connect(self.path)) as db, db:
            self._record(db, "All pairings and sessions revoked")
            db.execute("DELETE FROM device")
            db.execute("DELETE FROM sessions")
            db.execute("DELETE FROM ticket")

    def allowed(self):
        with closing(sqlite3.connect(self.path)) as db:
            return [row[0] for row in db.execute("SELECT npub FROM allowed ORDER BY npub")]

    def set_allowed(self, values):
        from identity import public_id
        if not isinstance(values, list):
            raise ValueError()
        approved = {public_id(v) for v in values}
        with closing(sqlite3.connect(self.path)) as db, db:
            self._record(db, "Approved keys updated")
            db.execute("DELETE FROM allowed")
            db.executemany("INSERT INTO allowed VALUES(?)", [(k,) for k in approved])
            db.execute("DELETE FROM sessions WHERE npub NOT IN (SELECT npub FROM allowed)")

    def login(self, header, endpoint):
        from identity import verify_login
        owner, event_id = verify_login(header, endpoint)
        token = secrets.token_urlsafe(32)
        with closing(sqlite3.connect(self.path)) as db, db:
            db.execute("DELETE FROM used WHERE expires<=?", (time.time(),))
            db.execute("DELETE FROM sessions WHERE expiry<=?", (time.time(),))
            if not db.execute("SELECT 1 FROM allowed WHERE npub=?", (owner,)).fetchone():
                raise ValueError()
            if not db.execute("INSERT OR IGNORE INTO used VALUES(?,?)", (event_id, time.time()+130)).rowcount:
                raise ValueError()
            self._record(db, "Signed session started")
            db.execute("INSERT INTO sessions VALUES(?,?,?)", (digest(token), owner, time.time()+43200))
        return token, owner

    def owner(self, token):
        if not re.fullmatch(r"[A-Za-z0-9_-]{43}", token):
            return None
        with closing(sqlite3.connect(self.path)) as db:
            row = db.execute("SELECT npub FROM sessions JOIN allowed USING(npub) WHERE digest=? AND expiry>?",
                             (digest(token), time.time())).fetchone()
            return row[0] if row else None

    @staticmethod
    def _record(db, action):
        db.execute("INSERT INTO activity VALUES(?,?)", (int(time.time()), action))
        db.execute("DELETE FROM activity WHERE rowid NOT IN "
                   "(SELECT rowid FROM activity ORDER BY rowid DESC LIMIT 20)")

    @staticmethod
    def _alias(stored):
        # Never return a stored credential hash. This alias only identifies a pairing.
        return digest("phone:" + stored)[:12]

    def revoke_phone(self, alias):
        if not isinstance(alias, str) or not re.fullmatch("[0-9a-f]{12}", alias):
            raise ValueError()
        with closing(sqlite3.connect(self.path)) as db, db:
            db.execute("BEGIN IMMEDIATE")
            matches = [key for key, in db.execute("SELECT digest FROM device")
                       if self._alias(key) == alias]
            if len(matches) != 1:
                raise ValueError()
            db.execute("DELETE FROM device WHERE digest=?", (matches[0],))
            self._record(db, "Phone revoked")

    def observe(self, service, ok):
        # Best effort. Avoid delaying translation if an admin operation holds a lock.
        if service not in ("STT", "DIARIZE", "TRANSLATE", "OLLAMA"):
            return
        try:
            with closing(sqlite3.connect(self.path, timeout=0)) as db, db:
                db.execute("INSERT OR REPLACE INTO observations VALUES(?,?,?)",
                           (service, int(time.time()), int(bool(ok))))
        except sqlite3.Error:
            pass

    def clear_history(self):
        with closing(sqlite3.connect(self.path)) as db, db:
            db.execute("DELETE FROM observations")
            db.execute("DELETE FROM activity")

    def dashboard(self):
        with closing(sqlite3.connect(self.path)) as db:
            db.execute("BEGIN")
            return {
                "phones": [self._alias(key) for key, in db.execute(
                    "SELECT digest FROM device ORDER BY rowid DESC")],
                "sessions": db.execute("SELECT COUNT(*) FROM sessions WHERE expiry>?",
                                       (time.time(),)).fetchone()[0],
                "activity": db.execute("SELECT ts,action FROM activity ORDER BY rowid DESC").fetchall(),
                "services": {key: [ts, bool(ok)] for key, ts, ok in db.execute(
                    "SELECT service,ts,ok FROM observations")},
            }
