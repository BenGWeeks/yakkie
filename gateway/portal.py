"""Run locally as the same OS user as the gateway, only during setup."""
import base64
import hmac
import io
import json
import os
from pathlib import Path
import secrets
import ssl
from http.server import BaseHTTPRequestHandler, HTTPServer
from urllib.parse import urlencode

from pairing import Registry, origin


def pairing_url(registry, gateway, cert=None):
    query = {"gateway": origin(gateway), "pair": registry.issue()}
    if cert:
        der = ssl.PEM_cert_to_DER_cert(Path(cert).read_text())
        query["cert"] = base64.urlsafe_b64encode(der).decode().rstrip("=")
    return "yakkie://setup?" + urlencode(query)


class Portal(BaseHTTPRequestHandler):
    timeout = 5

    def log_message(self, *args):
        pass

    def reply(self, status, data, mime="application/json"):
        body = data if isinstance(data, bytes) else json.dumps(data).encode()
        self.send_response(status)
        self.send_header("Content-Type", mime)
        self.send_header("Cache-Control", "no-store")
        self.send_header("Referrer-Policy", "no-referrer")
        self.send_header("Content-Security-Policy", "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self'; img-src data:; frame-ancestors 'none'; base-uri 'none'; form-action 'none'")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        if self.path != "/" or self.headers.get("Host") != self.server.host:
            return self.reply(404, {})
        self.reply(200, Path(__file__).with_name("portal.html").read_bytes(), "text/html; charset=utf-8")

    def do_POST(self):
        if (self.headers.get("Host") != self.server.host
                or self.headers.get("Origin") != "http://" + self.server.host
                or not hmac.compare_digest(self.headers.get("Authorization", "").encode(),
                                           self.server.auth)):
            return self.reply(403, {})
        registry = self.server.registry
        try:
            size = int(self.headers.get("Content-Length", "0"))
            if not 0 < size <= 8192 or self.headers.get("Transfer-Encoding"):
                raise ValueError()
            data = json.loads(self.rfile.read(size))
            if self.path == "/load":
                return self.reply(200, {"settings": registry.settings(), "gateway": self.server.gateway,
                                        "mode": os.getenv("YAKKIE_ACCESS", "local"),
                                        "approved": registry.allowed()})
            if self.path == "/dashboard":
                return self.reply(200, registry.dashboard())
            if self.path == "/revoke-phone":
                registry.revoke_phone(data)
            elif self.path == "/clear-history":
                registry.clear_history()
            elif self.path == "/save":
                registry.save(data)
            elif self.path == "/allow" and os.getenv("YAKKIE_ACCESS") in ("mixed","nostr"):
                registry.set_allowed(data)
            elif self.path == "/pair" and os.getenv("YAKKIE_ACCESS") != "nostr":
                import qrcode
                import qrcode.image.svg
                link = pairing_url(registry, self.server.gateway, self.server.cert)
                output = io.BytesIO()
                qrcode.make(link, image_factory=qrcode.image.svg.SvgPathImage).save(output)
                return self.reply(200, {"link": link, "qr": base64.b64encode(output.getvalue()).decode()})
            elif self.path == "/revoke":
                registry.revoke_all()
            else:
                return self.reply(404, {})
        except (ValueError, TypeError, OSError, OverflowError):
            return self.reply(400, {})
        self.reply(200, {})


def main():
    with HTTPServer(("localhost", 0), Portal) as server:
        server.host = f"localhost:{server.server_port}"
        server.registry = Registry(os.environ["YAKKIE_CONFIG_DIR"])
        server.gateway = origin(os.environ["YAKKIE_PUBLIC_ORIGIN"])
        server.cert = os.getenv("YAKKIE_PAIR_CERT")
        secret = secrets.token_urlsafe(32)
        server.auth = ("Bearer " + secret).encode()
        print(f"Open locally, keep private and stop after setup\nhttp://{server.host}/#{secret}", flush=True)
        server.serve_forever()


if __name__ == "__main__":
    main()
