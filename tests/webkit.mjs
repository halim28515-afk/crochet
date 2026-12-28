import "./bootstrap.mjs";
import { webkit, devices } from "playwright";
import assert from "node:assert/strict";
const browser = await webkit.launch();
try {
  for (const device of ["iPhone 13", "iPad Pro 11"]) {
    const p = await browser.newPage({
      ...devices[device],
      deviceScaleFactor: 1,
    });
    p.setDefaultTimeout(15000);
    p.on("pageerror", console.error);
    await p.goto("http://localhost:3000/");
    const tap = (name) =>
      p
        .getByRole("button", { name, exact: true })
        .filter({ visible: true })
        .first()
        .tap();
    await tap("장미");
    await tap("기초 완료");
    await tap("+1칸");
    await tap("뜨개 작업");
    await tap("+1코");
    await p.getByText("8 / 147코", { exact: true }).first().waitFor();
    await p.locator(".toast").waitFor({ state: "hidden" });
    await p.screenshot({
      path: "artifacts/" + device.split(" ")[0] + "-work.png",
    });
    await tap("편집");
    await p.reload();
    await p.locator(".openProject").first().tap();
    await p.getByText("8 / 147코", { exact: true }).first().waitFor();
    const box = await p.locator("canvas").boundingBox();
    assert.ok(box.width > 300 && box.height > 200);
    const { width, height } = p.viewportSize();
    await p.setViewportSize({ width: height, height: width });
    await tap("+1코");
    await tap("+1코");
    await p.getByText("10 / 147코", { exact: true }).first().waitFor();
    console.log(device, "touch, focus, restore and rotate passed");
    await p.close();
  }
} finally {
  await browser.close();
}
