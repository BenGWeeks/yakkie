/* global document, innerWidth, window */
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { chromium, webkit } from "playwright";
import { createRequire } from "node:module";
import { once } from "node:events";
const types = {
  html: "text/html",
  js: "text/javascript",
  css: "text/css",
  svg: "image/svg+xml",
};
const server = createServer(async (req, res) => {
  req.url = req.url.split("?")[0];
  const file = req.url === "/" ? "/index.html" : req.url;
  if (!/^\/[A-Za-z0-9_/.~-]+$/.test(file) || file.includes(".."))
    return res.writeHead(404).end();
  try {
    res.setHeader("Content-Type", types[file.split(".").at(-1)]);
    res.end(await readFile("website/out" + file));
  } catch {
    res.writeHead(404).end();
  }
});
server.listen(0, "localhost");
await once(server, "listening");
const origin = "http://localhost:" + server.address().port;
let browser;
try {
  browser = await (process.argv[2] === "webkit" ? webkit : chromium).launch();
  for (const width of [320, 768, 1440]) {
    const page = await browser.newPage({ viewport: { width, height: 900 } });
    page.setDefaultTimeout(5000);
    const errors = [],
      external = [];
    page.on("pageerror", (e) => errors.push(e));
    const target = "https://model.invalid/v1/chat/completions";
    await page.route("**/*", async (route) => {
      const url = route.request().url();
      if (new URL(url).origin === origin) return route.continue();
      external.push(url);
      if (url !== target) return route.abort();
      await route.fulfill({
        headers: { "Access-Control-Allow-Origin": origin },
        json: { choices: [{ message: { content: "<b>Cake</b>" } }] },
      });
    });
    await page.goto(origin, { waitUntil: "networkidle" });
    for (const [i, lang] of ["en", "hu", "es", "fr", "en"].entries()) {
      await page.selectOption("#ui", String(i % 4));
      await page.waitForSelector("html[lang=" + lang + "]");
      assert.ok(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      );
    }
    assert.deepEqual(await page.locator("#language option").allTextContents(), [
      "English",
      "Hungarian",
      "Spanish",
      "French",
    ]);
    assert.equal(await page.getAttribute(".site", "data-theme"), "dark");
    await page.click("#theme");
    await page.reload({ waitUntil: "networkidle" });
    await page.waitForSelector('[data-theme="light"]');
    await page.click("#theme");
    await page.waitForSelector('[data-theme="dark"]');
    await page.selectOption("#language", "Spanish");
    assert.equal(
      await page.textContent("#reply"),
      "¡Sí! Ya he conseguido perderme.",
    );
    await page.selectOption("#situation", "1");
    assert.match(await page.textContent("#reply"), /mapa/);
    await page.selectOption("#situation", "2");
    assert.match(await page.textContent("#reply"), /café/);
    await page.selectOption("#situation", "3");
    await page.click("#tones button:first-child");
    assert.equal(await page.textContent("#reply"), "Sí, por favor.");
    assert.ok(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    assert.deepEqual(external, []);
    await page.evaluate(
      await readFile(
        createRequire(import.meta.url).resolve("axe-core/axe.min.js"),
        "utf8",
      ),
    );
    const issues = await page.evaluate(async () =>
      (await window.axe.run()).violations.map((v) => [
        v.id,
        v.nodes.map((n) => n.target),
      ]),
    );
    assert.deepEqual(issues, []);
    await page.fill("#endpoint", target);
    await page.fill("#model", "demo");
    await page.fill("#input", "Tarta");
    await page.click("[type=submit]");
    await page.getByText("<b>Cake</b>", { exact: true }).waitFor();
    assert.deepEqual(external, [target]);
    assert.equal(await page.locator("output b").count(), 0);
    await page.click("[type=reset]");
    assert.equal(await page.inputValue("#endpoint"), "");
    assert.equal(await page.textContent("output"), "");
    await page.fill("#endpoint", target);
    await page.fill("#model", "demo");
    await page.fill("#input", "Cancel me");
    await page.evaluate(() => {
      const form = document.querySelector("form");
      form.requestSubmit();
      form.reset();
    });
    assert.equal(await page.textContent("output"), "");
    assert.equal(await page.isEnabled("[type=submit]"), true);
    assert.deepEqual(errors, []);
    console.log("Passed at", width);
    await page.close();
  }
} finally {
  await browser?.close();
  server.close();
}
