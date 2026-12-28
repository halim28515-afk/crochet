import { appendFile } from "node:fs";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
const types = {
  html: "text/html; charset=utf-8",
  js: "text/javascript",
  css: "text/css",
  woff2: "font/woff2",
  png: "image/png",
  svg: "image/svg+xml",
  webmanifest: "application/manifest+json",
};
createServer(async (req, res) => {
  const path = req.url.split("?")[0] || "/";
  const file = path === "/" ? "index.html" : path.slice(1);
  const type = types[file.split(".").pop()];
  try {
    if (!/^(assets\/)?[a-zA-Z0-9_-]+\.[a-z0-9]+$/.test(file) || !type)
      throw Error();
    const data = await readFile("dist/" + file);
    res.writeHead(200, {
      "Content-Type": type,
      "Cache-Control": "no-store",
      "Content-Length": data.length,
    });
    res.end(data);
    if (type.startsWith("text/"))
      appendFile(
        "preview.log",
        new Date().toISOString() + " " + file + " 200\n",
        () => {},
      );
  } catch {
    res.writeHead(404);
    res.end("Not found");
  }
}).listen(3000, "0.0.0.0");
