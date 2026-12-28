import { chromium } from "playwright";
import assert from "node:assert/strict";
const b = await chromium.launch({
  executablePath: process.env.CHROMIUM || "/usr/bin/chromium",
  args: ["--no-sandbox"],
});
try {
  const p = await b.newPage({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  });
  p.setDefaultTimeout(15000);
  await p.goto("http://localhost:3000");
  const button = (name) =>
    p
      .getByRole("button", { name, exact: true })
      .filter({ visible: true })
      .first();
  const tap = (name) => button(name).tap();
  await tap("장미");
  await tap("기초 완료");
  assert.deepEqual(
    await p.locator(".touchCounter .countBar button").allInnerTexts(),
    ["+1코", "+1칸", "단 완료", "단 이동"],
  );
  await tap("+1칸");
  const amount = () => p.locator(".touchCounter .between strong").innerText();
  const before = await amount();
  await tap("단 이동");
  await tap("8");
  assert.equal(await amount(), before);
  await tap("단 완료");
  assert.notEqual(await amount(), before);
  await button("+1코").click({ delay: 850 });
  assert.equal(await amount(), before);
  await tap("뜨개 작업");
  assert.deepEqual(await p.locator(".work .countBar button").allInnerTexts(), [
    "+1코",
    "+1칸",
    "단 완료",
    "단 이동",
  ]);
  console.log("four controls, jump without completion, long press undo passed");
} finally {
  await b.close();
}
