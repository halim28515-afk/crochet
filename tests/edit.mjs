import { chromium } from "playwright";
import assert from "node:assert/strict";
import fs from "node:fs";
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || "/usr/bin/chromium",
  args: ["--no-sandbox"],
});
try {
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e));
  page.setDefaultTimeout(15000);
  const btn = (name) =>
    page
      .getByRole("button", { name, exact: true })
      .filter({ visible: true })
      .first();
  const tap = (name) => btn(name).tap();
  const close = () => page.keyboard.press("Escape");
  const read = async () => {
    await page.locator(".projectTitle").tap();
    const promise = page.waitForEvent("download");
    await tap("JSON 백업");
    const item = JSON.parse(fs.readFileSync(await (await promise).path()));
    await close();
    return item;
  };
  await page.goto("http://localhost:3000");

  await tap("새 도안 만들기");
  await tap("빈 도안");
  const { x, y, width, height } = await page.locator("canvas").boundingBox(),
    u = Math.min((width - 80) / 48, (height - 60) / 48);
  const cell = (i, j) => [
    x + width / 2 + (i - 23.5) * u,
    y + height / 2 + (j - 23.5) * u,
  ];
  await page.touchscreen.tap(...cell(4, 6));
  assert.equal((await read()).g[6][4], 1);
  await tap("실행 취소");
  assert.equal((await read()).g[6][4], 0);
  await tap("다시 실행");
  await page.mouse.move(...cell(4, 6));
  await page.mouse.down();
  await page.mouse.move(...cell(18, 6), { steps: 4 });
  await page.mouse.up();
  assert.equal(
    (await read()).g[6].reduce((s, v) => s + v),
    15,
  );
  await tap("추가 편집");
  await tap("좌우 반전");
  assert.equal((await read()).g[6][43], 1);
  await tap("추가 편집");
  await tap("상하 반전");
  assert.equal((await read()).g[41][43], 1);
  await tap("추가 편집");
  await tap("행 추가");
  assert.equal((await read()).g.length, 49);
  await tap("추가 편집");
  await tap("행 삭제");
  assert.equal((await read()).g.length, 48);
  await tap("추가 편집");
  await tap("열 추가");
  assert.equal((await read()).g[0].length, 49);
  await tap("추가 편집");
  await tap("열 삭제");
  assert.equal((await read()).g[0].length, 48);
  await tap("선택");
  await page.mouse.move(...cell(29, 41));
  await page.mouse.down();
  await page.mouse.move(...cell(43, 41));
  await page.mouse.up();
  await tap("추가 편집");
  await tap("복사");
  await page.touchscreen.tap(...cell(0, 0));
  await tap("추가 편집");
  await tap("붙여넣기");
  assert.equal(
    (await read()).g[0].reduce((s, v) => s + v),
    15,
  );
  console.log(
    "tap, drag, selection, copy/paste, resize, undo, redo and reflections passed",
  );
  await tap("연필");
  await tap("기초 완료");
  await tap("+1칸");
  await page.touchscreen.tap(...cell(47, 47));
  await page.getByText("이미 뜬 부분을 확인해 주세요.").waitFor();
  await tap("기록 유지");
  let v = await read();
  assert.equal(v.g[47][47], 1);
  assert.ok(v.p.done[0].includes("1"));
  assert.deepEqual(v.history.past, []);
  await tap("실행 취소");
  assert.equal((await read()).g[47][47], 0);
  assert.deepEqual(errors, []);
  console.log("conflict warning and session undo passed");
} finally {
  await browser.close();
}
