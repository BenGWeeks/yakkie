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


class VoiceMatching(unittest.TestCase):
    def test_returning_and_uncertain_voices(self):
        anchors = []

        def match(*vectors):
            lines = [{"id": i} for i in range(len(vectors))] + [{"id": -1}]
            profiles = [{"speaker": i, "embedding": vector, "cleanSeconds": 2}
                        for i, vector in enumerate(vectors)]
            server.match_voices(lines, profiles, anchors)
            return [line["id"] for line in lines]

        self.assertEqual(match([1, 0], [0, 1]), [0, 1, -1])
        self.assertEqual(match([0.1, 0.9], [1, 0]), [1, 0, -1])
        self.assertEqual(match([1, 1], None), [-1, -1, -1])
        self.assertEqual(match([1, 0], [1, 0]), [-1, -1, -1])
        self.assertEqual(len(anchors), 2)
        self.assertIsNone(server.clean_vector({"embedding": [1], "cleanSeconds": 1}))

    def test_isolation(self):
        session = "abcd1234-1234-1234-1234-123456789abc"
        with patch.dict(server.os.environ, {"YAKKIE_MATCH_VOICES": "0"}):
            self.assertIsNone(server.voice_key(b"a", session))
        with patch.dict(server.os.environ, {"YAKKIE_MATCH_VOICES": "1"}):
            self.assertIsNone(server.voice_key(b"a", ""))
            self.assertNotEqual(server.voice_key(b"a", session), server.voice_key(b"b", session))
            self.assertNotEqual(server.voice_key(b"a", session), server.voice_key(b"a", session.replace("a", "b")))

    @patch("server.convert", return_value=b"wav")
    @patch("server.recognise", return_value=("hu", [{"start": 0, "end": 2, "text": "Szia"}]))
    @patch("server.translate", return_value="Hello")
    @patch("server.suggest")
    @patch("server.upload")
    def test_live_scope(self, upload, *_):
        with patch.dict(server.os.environ, {"YAKKIE_DIARIZE_FORMAT": "multipart"}), \
                patch.object(server, "_voice_sessions", {}), patch("server.threading.Timer"):
            def clip(local, vector):
                upload.return_value = {
                    "segments": [{"speaker": local, "start": 0, "end": 2}],
                    "speakers": [{"speaker": local, "embedding": vector, "cleanSeconds": 2}],
                }
                return server.process(b"clip", "hu", "en", style="mixed", conversation=b"test")[0]

            first = clip(3, [1, 0])
            other = clip(3, [0, 1])
            again = clip(7, [1, 0])
            self.assertEqual([first["id"], other["id"], again["id"]], [0, 1, 0])
            self.assertEqual(first["voiceScope"], again["voiceScope"])
            self.assertNotIn("embedding", first)
            self.assertEqual(clip(0, None)["id"], -1)
            server._voice_sessions.clear()
            self.assertNotEqual(first["voiceScope"], clip(3, [1, 0])["voiceScope"])
