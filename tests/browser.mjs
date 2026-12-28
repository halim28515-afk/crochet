import "./bootstrap.mjs";
import assert from "node:assert/strict";
import { chromium } from "playwright";
import fs from "node:fs";
import { PDFDocument } from "pdf-lib";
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
  await tap("장미");
  await tap("기초 완료");
  await tap("+1칸");
  await p.getByText("7 / 147코", { exact: true }).first().waitFor();
  await p.reload();
  await p.locator(".openProject").first().tap();
  await p.getByText("7 / 147코", { exact: true }).first().waitFor();
  console.log("position restored");
  await tap("뜨개 작업");
  await tap("+1코");
  await tap("편집");
  await tap("프로젝트");
  await p.locator(".openProject").first().waitFor();
  await p.screenshot({ path: "artifacts/projects.png" });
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
  await p.locator(".projectTitle").tap();
  let item = JSON.parse(await file("JSON 백업"));
  assert.equal(
    item.g.flat().reduce((a, b) => a + b),
    576,
  );
  assert.equal(item.g[0][0], 0);
  assert.equal(item.g[24][0], 1);
  await shut();
  await tap("내보내기");
  const dialog = p.getByRole("dialog");
  assert.equal(await dialog.locator("select,input").count(), 0);
  await p.screenshot({ path: "artifacts/export.png" });
  const outputs = [];
  for (const [j, mode] of ["모눈 도안", "기호 도안"].entries()) {
    await dialog.getByRole("button", { name: mode }).tap();
    const image = await file("PNG");
    assert.ok(image.length > 5000);
    outputs.push(image);
    const pdf = await file("PDF");
    fs.writeFileSync("artifacts/chart" + j + ".pdf", pdf);
    assert.ok((await PDFDocument.load(pdf)).getPageCount() >= 2);
  }
  assert.ok(!outputs[0].equals(outputs[1]));
  console.log("PNG and PDF for both chart types passed");
  await shut();
  await tap("홈");
  await p.locator('input[accept=".json"]').setInputFiles({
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
  await p.locator(".projectTitle").tap();
  item = JSON.parse(await file("JSON 백업"));
  assert.equal(item.l[0].text, "한글 ABC");
  assert.ok(item.g.flat().some(Boolean));
  await shut();
  await tap("내보내기");
  await p.evaluate(() => {
    window.print = () => {
      const q = document.querySelector("#pages");
      const copy = q.cloneNode(true);
      q.remove();
      document.body.append(copy);
    };
  });
  await tap("인쇄");
  await p.locator("#pages").waitFor({ state: "attached" });
  assert.ok((await p.locator(".sheet").count()) >= 2);
  await p.pdf({ path: "artifacts/print.pdf", preferCSSPageSize: true });
  console.log("JSON restore, text raster and split print");
  await p.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  await context.setOffline(true);
  await p.reload();
  await p.locator(".openProject").first().tap();
  await tap("뜨개 작업");
  await tap("+1코");
  console.log("offline reload and advance");
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
