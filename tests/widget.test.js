import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import widget from "../mobile/widget/variants.cjs";
const resource = (name) =>
  readFileSync("mobile/widget/native/res/" + name + ".xml", "utf8");
test("all nine widget layouts retain play, language and launch controls", () => {
  const { variants, themed } = widget;
  assert.equal(new Set(variants.map((v) => v.provider)).size, 3);
  for (const style of variants) {
    assert.ok(
      themed(resource("xml/yak_widget_info"), style).includes(
        "@layout/yak_widget" + style.suffix + '"',
      ),
    );
    assert.ok(
      themed(resource("drawable/yak_surface"), style).includes(
        style.surface || "#020617",
      ),
    );
    for (const layout of ["compact", "widget", "large"]) {
      const xml = themed(resource("layout/yak_" + layout), style);
      for (const id of ["from", "to", "open", "speak", "word", "meaning"])
        assert.ok(xml.includes("@+id/yak_" + id + '"'));
      for (const name of ["speaker", "arrow", "disk", "surface"])
        assert.ok(xml.includes("@drawable/yak_" + name + style.suffix + '"'));
      assert.ok(
        xml.includes(
          'android:textColor="' + (style.suffix ? "#0f172a" : "#f8fafc") + '"',
        ),
      );
    }
  }
});
test("a full monthly word rotation has four nonempty translations per entry", () => {
  const kotlin = readFileSync(
    "mobile/widget/native/java/ie/getyakk/yakkie/WordWidget.kt",
    "utf8",
  );
  const rows = Array.from(
    kotlin.matchAll(/^\s*"([^"]+\|[^"]+)",?$/gm),
    (match) => match[1].split("|"),
  );
  assert.equal(new Set(rows.map((row) => row[0])).size, 31);
  assert.ok(
    rows.every((row) => row.length === 4 && row.every((word) => word.trim())),
  );
});

test("the speaker stays visible against its disk in every widget theme", () => {
  for (const style of widget.variants) {
    const disk = widget.themed(resource("drawable/yak_disk"), style);
    const speaker = widget.themed(resource("drawable/yak_speaker"), style);
    const lime = style.label === "Lime";
    assert.ok(
      disk.includes(`android:color="${lime ? "#0f172a" : "#9dff0a"}"`),
      style.label,
    );
    const strokes = Array.from(
      speaker.matchAll(/android:strokeColor="([^"]+)"/g),
      (match) => match[1],
    );
    assert.ok(strokes.length > 0);
    assert.deepEqual(
      [...new Set(strokes)],
      [lime ? "#9dff0a" : "#0f172a"],
      style.label,
    );
  }
});
