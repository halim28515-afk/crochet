import "./bootstrap.mjs";
import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || "/usr/bin/chromium",
  args: ["--no-sandbox"],
});
try {
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  });
  page.on("pageerror", console.error);
  await page.goto("http://localhost:3000/", { waitUntil: "networkidle" });
  const names = ["원본", "모눈 도안", "흑백", "기호 도안"];
  assert.deepEqual(
    await page.locator(".touchBar .viewPicker button").allInnerTexts(),
    names,
  );
  const screenshots = new Set();
  for (const [j, name] of names.entries()) {
    await page
      .locator(".touchBar")
      .getByRole("button", { name, exact: true })
      .tap();
    assert.ok(
      await page.evaluate(
        () =>
          document
            .querySelector(".touchCounter .countBar")
            .getBoundingClientRect().bottom <=
          document.querySelector(".touchNav").getBoundingClientRect().top,
      ),
    );
    screenshots.add(
      await page.locator("canvas").evaluate((c) => c.toDataURL()),
    );
    await page.screenshot({ path: "artifacts/view" + j + ".png" });
  }
  assert.equal(screenshots.size, 4);
  console.log("Four distinct modes rendered");
} finally {
  await browser.close();
}
