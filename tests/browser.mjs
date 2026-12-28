import "./bootstrap.mjs";
import assert from "node:assert/strict";
import { chromium } from "playwright";
import fs from "node:fs";
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || "/usr/bin/chromium",
  args: ["--no-sandbox"],
});
try {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  });
  let p = await context.newPage();
  p.setDefaultTimeout(15000);
  const errors = [];
  p.on("pageerror", (e) => errors.push(e));
  p.on("requestfailed", (r) => console.log("failed", r.url(), r.failure()));
  p.on("console", (m) => {
    if (m.type() === "error") console.log(m.text());
  });
  const button = (name) =>
    p
      .getByRole("button", { name, exact: true })
      .filter({ visible: true })
      .first();
  const tap = (name) => button(name).tap();
  const shut = () => p.keyboard.press("Escape");
  await p.goto("http://localhost:3000");
  await tap("기초 완료");
  await tap("+1칸");
  await p.getByText("7 / 147코", { exact: true }).first().waitFor();
  await p.reload();
  await p.getByText("7 / 147코", { exact: true }).first().waitFor();
  console.log("position restored");
  await tap("뜨개 작업");
  await tap("+1코");
  await tap("편집");
  await tap("홈");
  await tap("새 도안 만들기");
  await tap("빈 도안");
  await tap("소스");
  await p
    .locator("input[type=file]")
    .first()
    .setInputFiles({
      name: "test.svg",
      mimeType: "image/svg+xml",
      buffer: Buffer.from(
        '<svg xmlns="http://www.w3.org/2000/svg" width="200" height="100"><rect width="100" height="100"/></svg>',
      ),
    });
  await p.locator("[role=dialog]").waitFor({ state: "hidden" });
  const file = async (name) => {
    const promise = p.waitForEvent("download");
    await tap(name);
    return fs.readFileSync(await (await promise).path());
  };
  await tap("내보내기");
  let item = JSON.parse(await file("JSON"));
  assert.equal(
    item.g.flat().reduce((a, b) => a + b),
    576,
  );
  assert.equal(item.g[0][0], 0);
  assert.equal(item.g[24][0], 1);
  assert.ok((await file("PNG")).length > 5000);
  assert.ok((await file("SVG")).toString().includes("<svg"));
  assert.equal((await file("CSV")).toString().split("\n").length, 48);
  assert.ok((await file("TXT")).toString().includes("R2 →"));
  console.log("transparent SVG sampling, PNG, SVG, CSV, TXT, JSON");
  await shut();
  await tap("홈");
  await p
    .locator('input[accept=".json"]')
    .setInputFiles({
      name: "backup.json",
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify(item)),
    });
  await p.locator("[role=dialog]").waitFor({ state: "hidden" });
  await tap("소스");
  await tap("텍스트");
  await p.locator("textarea:visible").fill("한글 ABC");
  await tap("글자만 사용");
  await shut();
  await tap("내보내기");
  item = JSON.parse(await file("JSON"));
  assert.equal(item.l[0].text, "한글 ABC");
  assert.ok(item.g.flat().some(Boolean));
  await p.evaluate(() => {
    window.print = () => {
      const q = document.querySelector("#pages");
      const copy = q.cloneNode(true);
      q.remove();
      document.body.append(copy);
    };
  });
  await tap("인쇄 / PDF 저장");
  await p.locator("#pages").waitFor({ state: "attached" });
  assert.ok((await p.locator(".sheet").count()) >= 2);
  await p.pdf({ path: "artifacts/print.pdf", preferCSSPageSize: true });
  console.log("JSON restore, text raster and split print");
  await p.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  await context.setOffline(true);
  await p.reload();
  await tap("뜨개 작업");
  await tap("+1코");
  console.log("offline reload and advance");
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
