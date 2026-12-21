import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import ts from "typescript";

const source = ts.transpileModule(readFileSync("mobile/speech.ts", "utf8"), {
  compilerOptions: {
    module: ts.ModuleKind.CommonJS,
    target: ts.ScriptTarget.ES2022,
  },
}).outputText;

function speech(os, playLocal) {
  const api = {},
    alerts = [],
    expo = [];
  const modules = {
    "react-native": {
      Platform: { OS: os },
      NativeModules: { YakkieHeadphones: { playLocal } },
      ToastAndroid: { show: (message) => alerts.push(message) },
    },
    "expo-speech": {
      speak: (text, options) => expo.push([text, options.language]),
    },
    "./copy": {
      languageNames: [["English", "Hungarian", "Spanish", "French"]],
    },
  };
  runInNewContext(source, { exports: api, require: (id) => modules[id] });
  return { api, alerts, expo };
}
test("Android sends the original phrase to local playback and resumes listening", async () => {
  const calls = [];
  const { api, expo } = speech("android", async (...args) => calls.push(args));
  await new Promise((done) => api.speak("Köszönöm!", 1, false, 0, done));
  assert.deepEqual(calls, [["Köszönöm!", 1, false]]);
  assert.deepEqual(expo, []);
});
test("a missing Hungarian voice warns instead of falling back to the default language", async () => {
  const { api, expo, alerts } = speech("android", async () => {
    throw { code: "NO_VOICE" };
  });
  await new Promise((done) => api.speak("Köszönöm!", 1, true, 0, done));
  assert.match(alerts[0], /offline Hungarian voice/);
  assert.deepEqual(expo, []);
});
test("iOS still receives the regional language tag", () => {
  const { api, expo } = speech("ios");
  api.speak("Köszönöm!", 1, false, 0);
  assert.deepEqual(expo, [["Köszönöm!", "hu-HU"]]);
});
