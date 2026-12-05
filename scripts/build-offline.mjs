import { createHash } from "node:crypto";
import { readdir, readFile, writeFile } from "node:fs/promises";
import { join, relative, sep } from "node:path";

const output = process.argv[2] ?? "dist";
const worker = await readFile(new URL("./service-worker.js", import.meta.url), "utf8");
const files = (await readdir(output, { recursive: true, withFileTypes: true }))
  .filter((entry) => entry.isFile())
  .map((entry) => join(entry.parentPath, entry.name))
  .sort();
const assets = [];

for (const file of files) {
  if (file === join(output, "sw.js")) continue;
  const url = relative(output, file).split(sep).map(encodeURIComponent).join("/");
  const digest = createHash("sha256").update(await readFile(file)).digest("base64");
  assets.push([url, `sha256-${digest}`]);
}

if (!assets.some(([url]) => url === "index.html")) {
  throw new Error(`Missing index.html in ${output}. Build Tonnetz before generating the service worker.`);
}

const inventory = JSON.stringify(assets);
const version = createHash("sha256").update(inventory).update(worker).digest("hex");
await writeFile(join(output, "sw.js"), `const version = "${version}";\nconst assets = ${inventory};\n${worker}`);
