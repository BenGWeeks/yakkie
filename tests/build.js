import { readdir, readFile } from "node:fs/promises";
const root = "website/out/";
let total = 0;
for (const file of await readdir(root, {
  recursive: true,
  withFileTypes: true,
})) {
  if (file.isDirectory()) continue;
  if (!file.isFile() || file.name.endsWith(".map") || file.name.startsWith("."))
    throw Error("Unexpected build output");
  const data = await readFile(file.parentPath + "/" + file.name);
  if (data.includes(process.cwd())) throw Error("Local build path detected");
  total += data.length;
}
if (!total || total > 2000000) throw Error("Unexpected site size");
console.log("Website bytes:", total);
