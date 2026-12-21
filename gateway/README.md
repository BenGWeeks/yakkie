# Private speech gateway

Use Python 3.11+ and FFmpeg with the seekable fd protocol (tested on FFmpeg 6.1). Run `python3 -m unittest discover -s gateway` from the repository root. Tests use synthetic audio and stub AI responses.

Supply configuration in the process environment outside the repository. Start with `python3 gateway/server.py`.

| Setting                                | Value                                                                  |
| -------------------------------------- | ---------------------------------------------------------------------- |
| YAKKIE_TOKEN                           | Strong random bearer secret of at least 24 ASCII characters            |
| YAKKIE_STT_URL                         | Full Whisper transcription URL ending in /v1/audio/transcriptions      |
| YAKKIE_STT_MODEL                       | Installed model identifier, defaults to Systran/faster-whisper-small   |
| YAKKIE_DIARIZE_URL                     | Full diarization URL ending in /diarize                                |
| YAKKIE_TRANSLATE_URL                   | Full LibreTranslate URL ending in /translate                           |
| YAKKIE_OLLAMA_URL, YAKKIE_OLLAMA_MODEL | Optional /api/generate URL and installed model for French pairs        |
| YAKKIE_BIND, YAKKIE_PORT               | Loopback by default on port 8765, or a specific private IPv4 interface |
| YAKKIE_CERT, YAKKIE_KEY                | TLS chain and private key files, required for non-loopback binding     |

Set `YAKKIE_ALLOWED_CLIENTS` to a comma-separated list of exact IPv4 source addresses as seen by the host, accounting for VPN source translation. Unlisted clients are dropped before the TLS handshake. If unset, any routable peer can reach authentication.

Keep this single-user prototype private behind a VPN and firewall. Prefer a trusted TLS proxy forwarding POST /clip and POST /text to the loopback listener. Forward POST /pair for phone pairing and POST /session for signer access only when those features are enabled. The phone needs a trusted HTTPS certificate. Keep upstream connections on loopback or trusted HTTPS. Never expose raw AI services. Use existing models as some servers automatically download missing ones.

After obtaining consent, send one multipart request with a bearer token and Content-Length. Include a file field named `file`, a source `from` and a target `to`. Use en, hu, es or fr. Only the source accepts auto. Maximum 60 seconds and 12 MiB per request. Concurrent requests receive a busy response. The gateway uses an anonymous temporary file while decoding. Review retention settings on all upstream services.

The response contains `lines` with `text`, `start` in seconds, `id` and `translation`. By default speaker numbers apply within a clip. Overlap, missing speaker information and diarization outages produce an ID of -1. Auto-detection uses the dominant language of the whole clip.

### Testing speaker attribution

Send a synthetic clip through the actual diarization route. A positive health response only confirms that the service started. If an older pyannote adapter reports that DiarizeOutput has no itertracks method, update the adapter to read the speaker annotation from the result before iterating. During a version transition, support either result shape with `getattr(result, "speaker_diarization", result)`. Test the adapter against two speakers and a silent interval. The gateway does not modify external services.

For experimental matching within a single live session, set `YAKKIE_MATCH_VOICES=1` only with participants’ consent. The Android client sends a fresh random `X-Yakkie-Conversation` value each time listening starts. When the diarizer supplies clean voice embeddings, the gateway compares them in memory under that session and credential. It discards the session after five minutes of inactivity or earlier on cache eviction. Neither audio nor embeddings are written to disk by the matcher. Only compare IDs across clips with the same `voiceScope`. Ambiguous matches stay unassigned. The thresholds are experimental and speaker labels must never be used for authentication.

Without a scope, use speaker numbers within one clip only. Whole-file speaker matching can incorrectly assign every turn to the same person. Treat voice profiles and cross-session identification as separate features that require consent. For mixed-language conversations use shorter turns with explicit source selection until segment-level language detection is available.

## Local administration

The gateway works without a Yakkie account. Keep the original environment-only setup for a single private gateway, or install the optional portal on the same machine with Python 3.11 or newer.

```sh
python3 -m venv .venv
.venv/bin/pip install --only-binary=:all: -r gateway/requirements-portal.txt
export YAKKIE_CONFIG_DIR="$HOME/.config/yakkie-gateway"
export YAKKIE_PUBLIC_ORIGIN="https://gateway.example"
export YAKKIE_ACCESS="mixed"
.venv/bin/python gateway/portal.py
```

Replace the example origin with the exact phone-facing HTTPS origin, including any custom port, without a trailing slash. Use the same settings, directory and operating system user for the portal and gateway. The directory must be private to its owner. Keep it outside the repository. For Android with private TLS, set `YAKKIE_PAIR_CERT` to the single PEM public leaf certificate before launching the portal. Never use a private key here.

1. Open the private URL printed in the terminal on the same machine. It grants administrator access. Do not forward this port, log that URL or publish the portal. Stop it after setup.
2. Supply all three upstream URLs. Saved values override matching environment variables on gateway startup. Optional blank fields use environment defaults. Keep credentials, client allowlists and TLS files in the service environment.
3. Start or restart the gateway with `.venv/bin/python gateway/server.py`. A TLS proxy must forward the required POST routes without logging authorization headers. Keep the same network restrictions as the clip endpoint.
4. Use **Create pairing code** or **Invite a guest**. Each new code replaces the previous pending code. Anyone holding the one-use link can claim it within two minutes. Prefer the in-app scanner. A device token remains valid until revoked. **Revoke all pairings and sessions** clears device tokens, pending tickets and signed sessions, leaving the separate environment token unchanged.

### Access modes

| YAKKIE_ACCESS   | Accepted authorization                                                           |
| --------------- | -------------------------------------------------------------------------------- |
| local (default) | Private token and optional paired phones. No Nostr requirement.                  |
| mixed           | Private token, invited devices and approved Nostr public keys.                   |
| nostr           | Only signed sessions from approved keys. Static tokens and pairing are disabled. |

The portal can edit approved public keys in mixed and nostr modes. Use one npub per line. Removing an npub ends its sessions immediately. Guests in mixed mode scan an invitation and receive a device credential without creating a profile. Guest access remains until revocation. Use strict mode if every caller must be individually approved. Keep `YAKKIE_TOKEN` configured except in strict mode. All clients remain subject to the same network allowlist.

Android users can select Amber as the [NIP-55 signer](https://nips.nostr.com/55). The gateway accepts a signed [NIP-98 HTTP event](https://nips.nostr.com/98) for an empty POST to `/session`. It verifies the signature, URL, method, freshness, approved public key and one-time event ID, then issues a 12-hour session. An npub by itself cannot sign in. The gateway never needs an nsec, a relay or a profile lookup. A stable public key can link sessions. For privacy use a separate key or guest access.

### Lightning integration preview

The optional `lightning.py` adapter has no public checkout route. No real wallet or pricing is configured. For a future deployment use a dedicated LNbits invoice-only key on the server, HTTPS and a shared persistent SQLite database with a dedicated connection per worker. Never put payment keys in mobile builds.

Call `issue(sats)` with a server-set price for a guest or supply `verified_npub` from the gateway's authenticated session. Never accept a client-supplied npub as proof of ownership. Return the invoice and random receipt to the device. Guest receipts are bearer credentials and need secure local storage. Reconcile the receipt using wallet-confirmed incoming payment details. Multiple payments accumulate per npub. Each guest receipt is separate. Use `balance` and `spend` with the verified npub or guest receipt. Pass a unique server-generated reference per charge, reused on retry. The ledger stores public keys, invoice identifiers, hashed receipts, amounts and charge references. Keep audio and transcripts out of billing data.

Before activating Cloud, implement hosted checkout, guest receipt storage, invoice expiry, retries and metering. Verify against the actual wallet before accepting money. Self-hosted translation does not require payment.

### Administration dashboard

Use **Refresh status** after pairing a phone. Pairings appear newest first with opaque identifiers. Revoke one pairing or end all pairings and signed sessions. The latter also invalidates pending pairing codes. An approved signer can sign in again until you remove their public key. The separately configured gateway token remains valid.

The private registry retains up to 20 access and configuration events with timestamps. To see service connectivity, start the gateway with `YAKKIE_SERVICE_STATUS=1` and the same private configuration directory as the portal. Only the latest timestamp and outcome for each service are stored. Refresh reads the registry without probing the services. A successful response can still contain a poor translation. Use **Clear history and service status** to delete both sets of metadata. These records exclude credentials, addresses, speech and transcripts.

The Lightning calculator uses example amounts in the browser. Invoice creation stays disabled and the calculator has no connection to a wallet.
