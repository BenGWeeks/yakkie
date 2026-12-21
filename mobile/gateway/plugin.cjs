/* global __dirname */
const {
  withMainApplication,
  withAndroidManifest,
  withDangerousMod,
} = require("expo/config-plugins");
const { copyFile } = require("node:fs/promises");
const path = require("node:path");
module.exports = (config) => {
  withAndroidManifest(config, (mod) => {
    const manifest = mod.modResults.manifest;
    const permissions = (manifest["uses-permission"] ??= []);
    for (const name of [
      "FOREGROUND_SERVICE",
      "FOREGROUND_SERVICE_MICROPHONE",
      "POST_NOTIFICATIONS",
    ]) {
      const permission = "android.permission." + name;
      if (!permissions.some((p) => p.$["android:name"] === permission))
        permissions.push({ $: { "android:name": permission } });
    }
    const services = (manifest.application[0].service ??= []);
    if (!services.some((s) => s.$["android:name"] === ".ListeningService"))
      services.push({
        $: {
          "android:name": ".ListeningService",
          "android:exported": "false",
          "android:foregroundServiceType": "microphone",
        },
      });
    return mod;
  });
  withMainApplication(config, (mod) => {
    const marker = "PackageList(this).packages.apply {";
    if (!mod.modResults.contents.includes("add(GatewayPackage())")) {
      if (!mod.modResults.contents.includes(marker))
        throw Error("Missing Android packages");
      mod.modResults.contents = mod.modResults.contents.replace(
        marker,
        marker + "\n          add(GatewayPackage())",
      );
    }
    return mod;
  });
  return withDangerousMod(config, [
    "android",
    async (mod) => {
      for (const name of [
        "GatewayPackage.kt",
        "Amber.kt",
        "Headphones.kt",
        "LiveAudio.kt",
        "ListeningService.kt",
      ])
        await copyFile(
          path.join(__dirname, name),
          path.join(
            mod.modRequest.platformProjectRoot,
            "app/src/main/java/ie/getyakk/yakkie",
            name,
          ),
        );
      return mod;
    },
  ]);
};
