import test from "node:test";
import assert from "node:assert/strict";
import { destination, translate } from "../website/translate.js";
const endpoint = "https://model.invalid/v1/chat/completions";
const fields = {
  endpoint,
  model: "demo",
  source: "",
  target: "Spanish",
  input: "Cake?",
};
test("only direct HTTPS completions URLs", () => {
  assert.equal(destination(endpoint), endpoint);
  for (const bad of [
    endpoint.replace("https", "http"),
    endpoint + "?key=example",
    endpoint + "#data",
    endpoint.replace("//", "//name@"),
    "invalid",
    endpoint + "/other",
  ])
    assert.throws(() => destination(bad));
});
test("auto detection and explicit languages", async (t) => {
  const send = t.mock.method(globalThis, "fetch", async () =>
    Response.json({ choices: [{ message: { content: "¿Tarta?" } }] }),
  );
  for (const source of ["", "English"]) {
    assert.equal(await translate({ ...fields, source }), "¿Tarta?");
    const [url, options] = send.mock.calls.at(-1).arguments;
    assert.equal(url, endpoint);
    assert.equal(options.redirect, "error");
    assert.equal(options.credentials, "omit");
    const { messages } = JSON.parse(options.body);
    assert.ok(messages[0].content.includes(source || "detected language"));
    assert.equal(messages[1].content, fields.input);
  }
});
test("malformed responses and empty input fail", async (t) => {
  t.mock.method(globalThis, "fetch", async () =>
    Response.json({ choices: [] }),
  );
  await assert.rejects(translate(fields), /No translation/);
  await assert.rejects(translate({ ...fields, input: " " }), /Missing input/);
});
