import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { readFileSync, lstatSync } from "node:fs";
import { isIP } from "node:net";
import { resolve, dirname } from "node:path";
const files = execFileSync(
  "git",
  ["ls-files", "--cached", "--others", "--exclude-standard", "-z"],
  { encoding: "utf8" },
)
  .split("\0")
  .filter(Boolean);
const blocked =
  /(^|\/)(\.env.*|.*\.(pem|key|sqlite|db|wav|mp3|m4a|webm|wallet|log|p12))$/i;
const personal =
  /\/(?:home|Users)\/[^/\s]+\/|[a-z]:\\Users\\|[\w.+-]+@[\w-]+\.[a-z]{2,}\b|\b[\w-]+\.(?:lan|internal|local)\b/i;
const reviewedImages = new Map(
  Object.entries({
    "docs/screens/oldgap.jpg":
      "67275be304c892c4269b777f0cd08458dbe60f2f1892453622c03fb2fd04bf56",
    "docs/screens/newgap.jpg":
      "481f098322dec09e4cc0e43de3e5f0f668491c476cf86e3ffbc9451a066f0bf4",
    "docs/screens/portalbefore.jpg":
      "0849d540ed60e0279740249f825eb80b12a39bf04112abe0e7a36543da29e56e",
    "docs/screens/portalafter.jpg":
      "a3f8325ad2d4545e0c5216f23700309b01f27043228dc787bb48877fd28cf602",
    "docs/screens/homeshare.jpg":
      "5d97d492da8b68bd634cc7d01a7e84351504c642a6736d728ac5b35aee5dd148",
    "docs/screens/typed.jpg":
      "15fd5fb8102fed5cadc0408f72a4a186df0e0833b76d678fdac63a48fb4bb7e4",
    "docs/screens/result.jpg":
      "52825e5f51e8223c76d3b411d62323231b149e10730c8eb243dd66fcdfb48234",
    "docs/screens/setbefore.jpg":
      "fd92a35e06056605c8ba730dd679851a9ded47a798885c95f1dcb0fa6582ef26",
    "docs/screens/setafter.jpg":
      "df293459f764edbc79b66c141fe96b02aab107a80b17d2b25483eb9f158faca3",
    "docs/screens/suggestions.jpg":
      "b5d6664cbec29808b97063e8491ab87a3f50c4da8fc40d15d121c1a10b4fbe37",
    "docs/screens/own.jpg":
      "aa36e9874734c8b293b07e11a02f0aac07f707b8d2b00f42dbaf971cdd9f6cf5",
    "docs/screens/offline.jpg":
      "11a189bfee8342d83ed862bcece48149055a70c454892470ee41d0bc14834ce5",
    "docs/screens/listening.jpg":
      "f72858f8492b4112c4f45d0747b50d9e9041ac44fe5efa6cc608d923dde7b1b3",
    "docs/screens/langs.jpg":
      "b88246488d8f77de4609b3d81ea5d1ba2a819b3fb15da6292d9e7e5b2682d65c",
    "docs/screens/landscape.jpg":
      "9471c321103541396e94f78677c3baf69e0eb4b11a14d2eed95f42e3c06e6887",
    "docs/screens/hu.jpg":
      "b1e94bbe948cc01bc80094080c4170c218f2e886bbc4575ed4be4c4cd2c25277",
    "docs/screens/homehu.jpg":
      "735d2573c94da6f2fc40c46c283a89098ee8e3d6c576cda9867fbcbad0099724",
    "docs/screens/drawer.jpg":
      "0242bce19528503f5a0a98579cc6d23cbc4b3a8a219cde343bf549635d04e40e",
    "docs/screens/oldmenu.jpg":
      "fdf0c218a8602ecf732573096d6da8010810ec21f803b964793670c553b69c06",
    "docs/screens/before.jpg":
      "1f62c447e826101c8665082d59b7613d0d3d786f584dd2fe07de13c146852ffd",
    "mobile/assets/yak-adaptive.png":
      "164a6c3c916e5042b4248b472500d444c388315223e54c5dec4681e82493e87c",
    "mobile/assets/yak-ios.png":
      "2026a8e1f8fbb72d296b9b438dde19080a5909d71effd0e9af4b3520a173ac60",
    "mobile/assets/yak.png":
      "c8efb6c7a4c6ef4e3d1fcbdc87661bafd242ac016c14e29548b037a0dd8d21b3",
  }),
);
for (const file of files) {
  const stat = lstatSync(file);
  if (!stat.isFile() || blocked.test(file) || stat.size > 512000)
    throw new Error("Blocked file or size limit: " + file);
  if (reviewedImages.has(file)) {
    if (
      createHash("sha256").update(readFileSync(file)).digest("hex") !==
      reviewedImages.get(file)
    )
      throw Error("Review image before updating its checksum: " + file);
    continue;
  }
  const text = readFileSync(file, "utf8");
  const addresses =
    (file + " " + text).match(
      /\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}|(?<![a-z0-9_])[a-f0-9:]*:[a-f0-9:]+(?![a-z0-9_])/gi,
    ) || [];
  if (
    personal.test(file) ||
    personal.test(text) ||
    addresses.some((x) => isIP(x)) ||
    text.includes("\0")
  )
    throw new Error("Check for private data in " + file);
  if (file.endsWith(".md")) {
    for (const [, link] of text.matchAll(/\]\(([^)#:\s]+)\)/g)) {
      if (
        !files.some(
          (f) =>
            resolve(f) === resolve(dirname(file), link) ||
            resolve(f).startsWith(resolve(dirname(file), link) + "/"),
        )
      )
        throw new Error("Broken link in " + file);
    }
  }
}
console.log("Checked files and documentation links:", files.length);
