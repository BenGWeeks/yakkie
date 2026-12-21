import test from "node:test";
import assert from "node:assert/strict";
import { signerKey, loginEvent } from "../mobile/nostr.js";
test("signer login accepts only public keys and requests one empty HTTP auth event", () => {
  const key = "aa".repeat(32),
    url = "https://gateway.invalid/session";
  assert.throws(() => signerKey("nsec1invalid"));
  const event = loginEvent(key, url);
  assert.equal(event.kind, 27235);
  assert.deepEqual(event.tags, [
    ["u", url],
    ["method", "POST"],
  ]);
  assert.equal(event.content, "");
  assert.equal(event.pubkey, key);
});
