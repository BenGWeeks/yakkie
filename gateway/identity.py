"""Optional NIP-98 verification. No relay, profile lookup or private key import."""
import base64
import json
import time
from nostr_sdk import PublicKey, Event


def public_id(value):
    if not isinstance(value, str) or len(value) != 63 or not value.startswith("npub1"):
        raise ValueError("Expected npub")
    try:
        canonical = PublicKey.parse(value).to_bech32()
    except Exception as exc:
        raise ValueError("Invalid public key") from exc
    if canonical != value:
        raise ValueError()
    return canonical


def verify_login(header, endpoint):
    if not header.startswith("Nostr ") or len(header) > 8192:
        raise ValueError()
    try:
        raw = base64.b64decode(header[6:], validate=True).decode("utf-8")
        event = Event.from_json(raw)
        if not event.verify():
            raise ValueError()
        fields = json.loads(event.as_json())
    except Exception as exc:
        raise ValueError("Invalid event") from exc
    if (fields["kind"] != 27235 or fields["content"] or
            abs(time.time() - fields["created_at"]) > 60 or
            sorted(fields["tags"]) != [["method", "POST"], ["u", endpoint]]):
        raise ValueError("Wrong request")
    return event.author().to_bech32(), fields["id"]
