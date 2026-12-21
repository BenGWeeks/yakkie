/* global __dirname */
const {
  withAndroidManifest,
  withDangerousMod,
} = require("expo/config-plugins");
const { variants, themed } = require("./variants.cjs");
const { cp, readFile, writeFile } = require("node:fs/promises");
const path = require("node:path");
module.exports = function withWordWidget(config) {
  withAndroidManifest(config, (mod) => {
    const m = mod.modResults.manifest;
    const app = m.application[0];
    for (const { provider: name, suffix } of variants) {
      app.receiver = (app.receiver || []).filter(
        (r) => r.$["android:name"] !== name,
      );
      app.receiver.push({
        $: {
          "android:name": name,
          "android:label": "@string/yak_widget_label" + suffix,
          "android:exported": "false",
        },
        "intent-filter": [
          {
            action: [
              {
                $: {
                  "android:name": "android.appwidget.action.APPWIDGET_UPDATE",
                },
              },
            ],
          },
        ],
        "meta-data": [
          {
            $: {
              "android:name": "android.appwidget.provider",
              "android:resource": "@xml/yak_widget_info" + suffix,
            },
          },
        ],
      });
    }
    m.queries ||= [{}];
    const q = m.queries[0];
    q.intent ||= [];
    const tts = "android.intent.action.TTS_SERVICE";
    if (
      !q.intent.some((i) => i.action?.some((a) => a.$["android:name"] === tts))
    )
      q.intent.push({ action: [{ $: { "android:name": tts } }] });
    return mod;
  });
  return withDangerousMod(config, [
    "android",
    async (mod) => {
      const main = path.join(
        mod.modRequest.platformProjectRoot,
        "app/src/main",
      );
      await cp(path.join(__dirname, "native"), main, { recursive: true });
      for (const spec of variants.slice(1)) {
        for (const resource of [
          "xml/yak_widget_info",
          "layout/yak_widget",
          "layout/yak_large",
          "layout/yak_compact",
          "drawable/yak_speaker",
          "drawable/yak_arrow",
          "drawable/yak_disk",
          "drawable/yak_footer",
          "drawable/yak_surface",
        ]) {
          const prefix = path.join(main, "res", resource);
          // Only constant resource paths and suffixes defined above are used.
          // eslint-disable-next-line security/detect-non-literal-fs-filename
          const xml = await readFile(prefix + ".xml", "utf8");
          // eslint-disable-next-line security/detect-non-literal-fs-filename
          await writeFile(prefix + spec.suffix + ".xml", themed(xml, spec));
        }
      }
      return mod;
    },
  ]);
};
