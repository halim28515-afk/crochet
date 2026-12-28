import { readFileSync, writeFileSync } from "node:fs";
const read = (name) => readFileSync("dist/" + name, "utf8");
const icon =
  "data:image/svg+xml;base64," +
  readFileSync("dist/yarn.svg").toString("base64");
const index = read("index.html");
const js = read(index.match(/src="\/(assets\/[^"]+.js)"/)[1])
  .replaceAll("/yarn.svg", icon)
  .replace(/<\/script/gi, "<\\/script");
const css = read(index.match(/href="\/(assets\/[^"]+.css)"/)[1]).replace(
  /\/assets\/([\w.-]+\.woff2)/g,
  (_, file) =>
    "data:font/woff2;base64," +
    readFileSync("dist/assets/" + file).toString("base64"),
);
writeFileSync(
  "dist/StitchStudio.html",
  '<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>Stitch Studio</title><style>' +
    css +
    '</style><div id="root"></div><script type="module">' +
    js +
    "</script></html>",
);
