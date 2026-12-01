import { cp, mkdir, readFile, writeFile, rm } from "node:fs/promises";
const root = new URL("../", import.meta.url),
  out = new URL("dist/", root);
await rm(out, { force: true, recursive: true });
await mkdir(out, { recursive: true });
for (const f of [
  "index.html",
  "style.css",
  "mark.svg",
  "assets",
  "src",
  "examples",
])
  await cp(new URL(f, root), new URL(f, out), { recursive: true });
await writeFile(new URL(".nojekyll", out), "");
const html = await readFile(new URL("index.html", out), "utf8");
if (!html.includes("./src/ui/app.js")) throw Error("Missing application entry");
console.log("Production site built in dist/");
