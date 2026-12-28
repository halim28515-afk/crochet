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
  await page.locator(".templates").waitFor();
  await page.screenshot({ path: "artifacts/home.png" });
  await page.getByRole("button", { name: "장미", exact: true }).tap();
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
  await page.locator(".touchNav").getByText("설명서").tap();
  const guide = page.getByRole("dialog");
  await guide.waitFor();
  assert.equal(await guide.locator("select").count(), 0);
  assert.match(await guide.innerText(), /\(ch2 sk2 dc\)\*48/);
  await page.screenshot({ path: "artifacts/guide.png" });
  await page.keyboard.press("Escape");
  const desktop = await browser.newPage({
    viewport: { width: 1440, height: 900 },
  });
  await desktop.goto("http://localhost:3000");
  await desktop.getByRole("button", { name: "장미", exact: true }).click();
  const panel = desktop.locator("aside.right");
  await panel.waitFor();
  assert.equal(await panel.locator("select").count(), 0);
  assert.match(await panel.innerText(), /\(ch2 sk2 dc\)\*48/);
  console.log("Four chart views and compact-only instructions passed");
} finally {
  await browser.close();
}
