import "./bootstrap.mjs";
import { chromium, webkit } from "playwright";
import { PDFDocument, rgb } from "pdf-lib";
import assert from "node:assert/strict";
const doc = await PDFDocument.create();
for (let k = 1; k <= 2; k++) {
  const page = doc.addPage([450, 520]);
  page.drawText("Round " + k, { x: 180, y: 480, size: 18 });
  for (let i = 0; i < k + 3; i++)
    for (let j = 0; j < 8 * (i + 1); j++) {
      const angle = (j * Math.PI * 2) / (8 * (i + 1)),
        r = (i + 1) * 33;
      const x = 225 + Math.cos(angle) * r,
        y = 250 + Math.sin(angle) * r;
      if (i % 2 === 0)
        page.drawEllipse({
          x,
          y,
          xScale: 5,
          yScale: 5,
          borderWidth: 1,
          borderColor: rgb(0, 0, 0),
        });
      else
        for (const d of [-1, 1])
          page.drawLine({
            start: { x: x - 5, y: y - 5 * d },
            end: { x: x + 5, y: y + 5 * d },
            thickness: 1,
          });
    }
}
const pdf = Buffer.from(await doc.save());
const b = process.env.WEBKIT
  ? await webkit.launch()
  : await chromium.launch({
      executablePath: "/usr/bin/chromium",
      args: ["--no-sandbox"],
    });
try {
  const p = await b.newPage({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  });
  p.on("pageerror", (e) => console.error(e));
  p.on("console", (m) => {
    if (m.type() !== "debug") console.log(m.text().slice(0, 180));
  });
  p.setDefaultTimeout(12000);
  const btn = (name) => p.getByRole("button", { name, exact: true }).first();
  const tap = (name) => btn(name).tap();
  const check = async (text) =>
    p.getByText(text, { exact: true }).first().waitFor();
  await p.goto(
    "http://localhost:3000/" + (process.env.SINGLE ? "StitchStudio.html" : ""),
  );
  await tap("기존 도안 불러오기");
  const picker = () => p.locator(".patternImport input[type=file]").first();
  await picker().setInputFiles({
    name: "원형 모티브.pdf",
    mimeType: "application/pdf",
    buffer: pdf,
  });
  const canvas = p.locator(".readerSheet canvas");
  await canvas.waitFor();
  await tap("다음 페이지");
  await canvas.waitFor();
  const box = await canvas.boundingBox();
  await p.touchscreen.tap(box.x + box.width * 0.5, box.y + box.height * 0.35);
  await btn("작업 위치 표시").waitFor();
  await tap("+1코");
  await check("1코");
  await tap("메모");
  await p.locator("textarea").fill("코너에서 실 교체");
  await tap("확인");
  await p.screenshot({ path: "artifacts/pattern-reader.png" });
  const ink = p.locator('select[aria-label="기호 색칠"]');
  const dots = p.locator(".chartInks i");
  for (const [i, k] of ["ch", "sc", "dc"].entries()) {
    await ink.selectOption(k);
    await canvas.tap({ position: { x: 195 + (i + 1) * 28.6, y: 234 } });
  }
  assert.equal(await dots.count(), 3);
  await p.screenshot({ path: "artifacts/color-reader.png" });
  await ink.selectOption("erase");
  await canvas.tap({ position: { x: 224, y: 234 } });
  assert.equal(await dots.count(), 2);
  await tap("실행 취소");
  await tap("색칠 끝");
  await check("1코");
  await tap("단 완료");
  await check("2단");
  await check("0코");
  await tap("단 이동");
  await p.locator(".roundLink").first().tap();
  await check("1코");
  await check("자동 저장됨");
  await p.reload();
  await p.locator(".openProject").first().tap();
  await canvas.waitFor();
  assert.equal(await p.getByLabel("페이지", { exact: true }).inputValue(), "2");
  await check("코너에서 실 교체");
  await check("1코");
  await btn("작업 위치 표시").waitFor();
  assert.equal(await dots.count(), 3);
  await p.getByLabel("탭할 때 +1코").check();
  await canvas.tap({ position: { x: 75, y: 80 } });
  await check("2코");
  const image = await canvas.screenshot();
  await tap("내 프로젝트");
  await tap("기존 도안 불러오기");
  await picker().setInputFiles({
    name: "기호.png",
    mimeType: "image/png",
    buffer: image,
  });
  await canvas.waitFor();
  await canvas.tap();
  await btn("작업 위치 표시").waitFor();
  await tap("내 프로젝트");
  await p.locator(".openProject").nth(1).waitFor();
  await p.screenshot({ path: "artifacts/pattern-home.png" });
  if (!process.env.WEBKIT) {
    const downloading = p.waitForEvent("download");
    await p.getByTitle("JSON 백업").nth(1).tap();
    const file = await downloading;
    await p.locator('input[accept=".json"]').setInputFiles({
      name: "backup.json",
      mimeType: "application/json",
      buffer: await (
        await import("node:fs/promises")
      ).readFile(await file.path()),
    });
    await canvas.waitFor();
    await check("코너에서 실 교체");
    await check("2코");
    await btn("작업 위치 표시").waitFor();
  }
  console.log("image and PDF, pin, page, note, counts and resume passed");
} finally {
  await b.close();
}
