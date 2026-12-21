import test from "node:test";
import assert from "node:assert/strict";
import { serviceWarning } from "../mobile/serviceStatus.js";
import { liveQueue } from "../mobile/liveQueue.js";

test("offline, setup, certificate, token and service errors are distinct and localized", () => {
  for (let ui = 0; ui < 4; ui++) {
    const codes = [
      "SETUP",
      "TLS",
      "HTTP_401",
      "HTTP_502",
      "HTTP_429",
      "HTTP_404",
      "TIMEOUT",
      "CONNECT",
    ];
    const warnings = codes.map((code) => serviceWarning(code, ui));
    assert.ok(warnings.every(Boolean));
    assert.equal(new Set(warnings).size, codes.length);
    assert.equal(serviceWarning("OK", ui), "");
    assert.equal(
      serviceWarning("private details", ui),
      serviceWarning("CONNECT", ui),
    );
  }
});
test("the final live service error reaches the warning without the server response", async () => {
  const errors = [];
  const q = liveQueue(
    async () => {
      throw { code: "HTTP_502", message: "private" };
    },
    () => {},
    () => {},
    (...args) => errors.push(args),
    () => {},
  );
  for (let i = 0; i < 3; i++) {
    q.add({ offset: i });
    await Promise.resolve();
  }
  await q.end();
  assert.deepEqual(errors, [["connection", "HTTP_502"]]);
});
