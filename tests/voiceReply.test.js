import test from "node:test";
import assert from "node:assert/strict";
import {
  voiceTranslation,
  voiceError,
  voiceMessage,
} from "../mobile/voiceReply.js";
import { entry } from "../mobile/diagnosticEntry.js";

test("a successful voice note combines translated segments in order", () => {
  assert.equal(
    voiceTranslation([{ translation: "  Jó " }, { translation: "reggelt!  " }]),
    "Jó reggelt!",
  );
});
test("an empty gateway response produces a recoverable no speech result", () => {
  for (const lines of [[], [{ translation: " " }], [{}]]) {
    assert.throws(
      () => voiceTranslation(lines),
      (err) => voiceError(err) === "NO_AUDIO",
    );
  }
});
test("voice diagnostics and warnings use fixed codes even when the exception contains private data", () => {
  for (const code of [
    "HTTP_401",
    "CERT_EXPIRED",
    "TIMEOUT",
    "MIC_ERROR",
    "SETUP",
    "NO_AUDIO",
    "VOICE_ERROR",
  ]) {
    assert.equal(voiceError({ code }), code);
    assert.ok(entry(false, code, 72, true).includes(code));
    for (let ui = 0; ui < 4; ui++) assert.ok(voiceMessage(code, ui).length);
  }
  assert.match(voiceMessage("CERT_EXPIRED", 0), /Pair again/);
  assert.equal(voiceError({ code: "IO" }, true), "TIMEOUT");
  for (const code of ["private", "HTTP_401 private", null, undefined, {}])
    assert.equal(voiceError({ code, message: "private" }), "VOICE_ERROR");
});
