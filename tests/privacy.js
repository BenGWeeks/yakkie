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
