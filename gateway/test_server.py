import http.client
import secrets
import subprocess
import tempfile
import threading
import unittest
from unittest.mock import patch

import server


def form(source="hu"):
    return (b'--unit\r\nContent-Disposition: form-data; name="from"\r\n\r\n'
            + source.encode()
            + b'\r\n--unit\r\nContent-Disposition: form-data; name="to"\r\n\r\nen'
            + b'\r\n--unit\r\nContent-Disposition: form-data; name="file"; '
              b'filename="sample.wav"\r\nContent-Type: audio/wav\r\n\r\naudio\r\n--unit--\r\n')


MIME = "multipart/form-data; boundary=unit"


class Gateway(unittest.TestCase):
    def test_peer_filter(self):
        with server.PrivateServer(("localhost", 0), server.Handler) as srv:
            srv.allowed = frozenset({"vpn-peer"})
            self.assertTrue(srv.verify_request(None, ("vpn-peer", 42)))
            self.assertFalse(srv.verify_request(None, ("untrusted", 42)))

    def test_media(self):
        for fmt in ("wav", "mp4"):
            with tempfile.NamedTemporaryFile() as f:
                subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "lavfi", "-i",
                                "sine=duration=1", "-f", fmt, f.name], check=True)
                with server.wave.open(server.io.BytesIO(server.convert(f.read()))) as wav:
                    self.assertEqual((wav.getframerate(), wav.getnchannels()), (16000, 1))

    def test_fields(self):
        self.assertEqual(server.parse(MIME, form()), (b"audio", "hu", "en"))
        with self.assertRaises(server.Invalid):
            server.parse(MIME, form("bad"))

    @patch("server.convert", return_value=b"wav")
    @patch("server.upload")
    @patch("server.post", return_value={"translatedText": "Cake"})
    def test_flow(self, post, upload, convert):
        upload.side_effect = [
            {"language": "Hungarian", "segments": [{"text": "Torta", "start": 0, "end": 1}]},
            {"segments": [{"speaker": 1, "start": 0, "end": 1}]},
        ]
        self.assertEqual(server.process(b"clip", "auto", "en"),
                         [{"id": 1, "text": "Torta", "translation": "Cake", "start": 0}])
        self.assertEqual(post.call_args.args[1]["source"], "hu")
        self.assertNotIn("language", upload.call_args_list[0].kwargs)

    def test_overlap(self):
        self.assertEqual(server.identify({"start": 1, "end": 2},
                         [{"start": 0, "end": 2, "speaker": i} for i in range(2)]), -1)

    @patch.dict("os.environ", YAKKIE_OLLAMA_URL="unused", YAKKIE_OLLAMA_MODEL="demo")
    @patch("server.post", return_value={"response": "Gâteau"})
    def test_french(self, post):
        self.assertEqual(server.translate("Cake", "en", "fr"), "Gâteau")
        self.assertEqual(post.call_args.args[0], "OLLAMA")

    @patch("server.process", return_value=[])
    def test_auth(self, process):
        with server.ThreadingHTTPServer(("localhost", 0), server.Handler) as srv:
            token = "Bearer " + secrets.token_urlsafe()
            srv.auth = token.encode()
            thread = threading.Thread(target=srv.serve_forever, daemon=True)
            thread.start()
            try:
                for auth, expected in (("", 401), ("Bearer invalid", 401), (token, 200)):
                    conn = http.client.HTTPConnection("localhost", srv.server_port, timeout=3)
                    conn.request("POST", "/clip", form(), {"Authorization": auth,
                                                            "Content-Type": MIME})
                    self.assertEqual(conn.getresponse().status, expected)
                    conn.close()
                process.assert_called_once_with(b"audio", "hu", "en")
            finally:
                srv.shutdown()
                thread.join()


if __name__ == "__main__":
    unittest.main()

class ReplyCue(unittest.TestCase):
    @patch("server.convert", return_value=b"wav")
    @patch("server.upload")
    @patch("server.translate", return_value="A kék")
    def test_reply(self, translate, upload, convert):
        for prefix in ["Yakkie, how do I say", "Yaki! How do I say", "How do I say"]:
            upload.return_value = {"language": "English", "segments": [
                {"text": prefix}, {"text": "blue?"}]}
            result = server.process(b"clip", "auto", "en", "hu")
            self.assertEqual(result[0]["reply"], "hu")
            translate.assert_called_with("blue", "en", "hu")
        self.assertIsNone(server.CUE.match("She asked how do I say blue"))

class Suggestions(unittest.TestCase):
    @patch.dict("os.environ", YAKKIE_OLLAMA_URL="unused", YAKKIE_OLLAMA_MODEL="demo")
    @patch("server.translate", side_effect=["Egy teát.", "Vizet."])
    @patch("server.post", return_value={"response": '{"answers":["Tea.","Water."]}'})
    def test_two_options(self, post, translate):
        lines = [{"text": "Mit kérsz?", "translation": "What do you want?"}]
        server.suggest(lines, "hu", "en", "warm")
        self.assertEqual(lines[0]["options"][1], {"text": "Vizet.", "meaning": "Water."})
        self.assertIn("warm", post.call_args.args[1]["system"])

    @patch.dict("os.environ", YAKKIE_OLLAMA_URL="unused", YAKKIE_OLLAMA_MODEL="demo")
    @patch("server.post", side_effect=TimeoutError())
    def test_slow_model_preserves_translation(self, post):
        lines = [{"text": "Mit kérsz?", "translation": "What do you want?"}]
        server.suggest(lines, "hu", "en", "brief")
        self.assertNotIn("options", lines[0])
        self.assertEqual(lines[0]["translation"], "What do you want?")

class LiveAudio(unittest.TestCase):
    @patch("server.transcribe")
    def test_hungarian_overlap(self, transcribe):
        # Synthetic speech about a market mixed with a question about coffee.
        false_text = "Köszönöm, hogy megtaláltad!"
        genuine = {"text": "Köszönöm szépen!", "avg_logprob": -0.615}
        transcribe.return_value = {"language": "hu", "segments": [
            {"text": false_text, "avg_logprob": -0.906}, genuine,
            {"text": false_text, "avg_logprob": -0.966}]}
        for lang in ("auto", "hu"):
            self.assertEqual(server.recognise(b"wav", lang, "en", None), ("hu", [genuine]))
        self.assertTrue(server.plausible({"text": false_text, "avg_logprob": -0.35}, "hu"))
        self.assertTrue(server.plausible({"text": "Merci", "avg_logprob": -0.85}, "fr"))
        self.assertTrue(server.plausible({"text": "Köszönöm!"}, "hu"))

    def test_repetition(self):
        for bad in ["3" * 54, "ლ" * 25, "no, " * 12, "a b " * 9, "bad\ufffd", "..."]:
            self.assertFalse(server.plausible({"text": bad}))
        for good in ["Igen, igen!", "33", "Köszönöm szépen!"]:
            self.assertTrue(server.plausible({"text": good}))

    @patch("server.upload")
    def test_weak_auto(self, upload):
        upload.side_effect = [
            {"language": "en", "segments": [{"text": "Cussing them seep in.", "avg_logprob": -1.1}]},
            {"segments": [{"text": "Köszönöm szépen!", "avg_logprob": -0.37}]}]
        source, lines = server.recognise(b"wav", "auto", "en", "hu")
        self.assertEqual(source, "hu")
        self.assertEqual(lines[0]["text"], "Köszönöm szépen!")
        self.assertEqual(upload.call_args.kwargs["language"], "hu")

    @patch("server.upload", return_value={"language": "ko", "segments": [{"text": "안녕"}]})
    def test_unsupported(self, upload):
        self.assertEqual(server.recognise(b"wav", "auto", "en", None)[1], [])

    @patch.dict("os.environ", YAKKIE_OLLAMA_URL="unused", YAKKIE_OLLAMA_MODEL="demo")
    @patch("server.translate", side_effect=["Értem.", "Mi történt?"])
    @patch("server.post", return_value={"response": '{"answers":["I see.","What happened?"]}'})
    def test_statement(self, post, translate):
        lines = [{"text": "Késtem.", "translation": "I was late."}]
        server.suggest(lines, "hu", "en", "mixed")
        self.assertEqual(len(lines[0]["options"]), 2)

class TimedTurns(unittest.TestCase):
    def test_overlapping_words_do_not_get_an_identity(self):
        turns = [{"start": 0, "end": 1.3, "speaker": 0},
                 {"start": 1.1, "end": 2, "speaker": 1}]
        segment = {"start": 0, "end": 2, "text": "Igen de nem",
                   "words": [{"start": 0, "end": 1, "word": "Igen"},
                             {"start": 1.1, "end": 1.3, "word": " de"},
                             {"start": 1.4, "end": 2, "word": " nem"}]}
        self.assertEqual(server.speaker_parts(segment, turns),
                         [(0, 0, "Igen"), (1.1, -1, "de"), (1.4, 1, "nem")])
        segment["words"].pop()
        self.assertEqual(server.speaker_parts(segment, turns), [(0, -1, "Igen de nem")])

    @patch.dict("os.environ", YAKKIE_DIARIZE_FORMAT="wav")
    @patch("server.convert", return_value=b"wave")
    @patch("server.recognise", return_value=("hu", [{"text": "Szia", "start": 0, "end": 1}]))
    @patch("server.post", side_effect=[{"segments":[{"start":0,"end":1,"speaker":2}]},TimeoutError()])
    def test_raw_audio_and_fallback(self, post, recognise, convert):
        self.assertEqual(server.process(b"", "hu", "hu")[0]["id"], 2)
        post.assert_called_with("DIARIZE", b"wave", "audio/wav", timeout=2)
        self.assertEqual(server.process(b"", "hu", "hu")[0]["id"], -1)

class SpeechFallback(unittest.TestCase):
    @patch.dict("os.environ", YAKKIE_STT_SOCKET="unavailable")
    @patch("server.SpeechSocket")
    @patch("server.upload", return_value={"segments": []})
    def test_timeout_retries_existing_service(self, upload, socket):
        socket.return_value.request.side_effect = TimeoutError()
        server.transcribe(b"wav", language="hu")
        upload.assert_called_once_with("STT", b"wav", language="hu")
        socket.return_value.close.assert_called_once()
