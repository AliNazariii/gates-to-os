import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { resolve, extname, sep } from "node:path";
import { fileURLToPath } from "node:url";
const root = resolve(
  fileURLToPath(new URL("../", import.meta.url)),
  process.env.SERVE_DIST ? "dist" : ".",
);
const port = Number(process.env.PORT ?? 4173),
  prefix = process.env.BASE_PATH ?? "/";
const mime = {
  ".html": "text/html",
  ".js": "text/javascript",
  ".css": "text/css",
  ".svg": "image/svg+xml",
  ".seed": "text/plain",
  ".asm": "text/plain",
  ".md": "text/plain",
  ".woff2": "font/woff2",
};
createServer(async (req, res) => {
  try {
    const path = decodeURIComponent(
      new URL(req.url, "http://localhost").pathname,
    );
    if (!path.startsWith(prefix)) throw Error();
    const relative = path.slice(prefix.length) || "index.html";
    if (
      relative.split("/").some((s) => s.startsWith(".")) ||
      (!["index.html", "style.css", "mark.svg"].includes(relative) &&
        !["src/", "examples/", "assets/"].some((dir) =>
          relative.startsWith(dir),
        ))
    )
      throw Error();
    const file = resolve(root, relative);
    if (!file.startsWith(root + sep)) throw Error();
    const data = await readFile(file);
    res.writeHead(200, {
      "Content-Type":
        (mime[extname(file)] ?? "application/octet-stream") + "; charset=utf-8",
      "Cache-Control": "no-cache",
    });
    res.end(data);
  } catch {
    res.writeHead(404);
    res.end("Not found");
  }
}).listen(port, "127.0.0.1", () =>
  console.log("Relay-16 at http://127.0.0.1:" + port + prefix),
);
