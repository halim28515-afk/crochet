import "./bootstrap.mjs";
import { chromium } from "playwright";
const browser = await chromium.launch({
  executablePath: "/usr/bin/chromium",
  args: ["--no-sandbox"],
});
for (let [width, height, name] of [
  [390, 844, "phone"],
  [1194, 834, "pad"],
  [820, 1180, "portrait"],
  [844, 390, "wide"],
]) {
  const page = await browser.newPage({
    viewport: { width, height },
    hasTouch: true,
    isMobile: true,
  });
  page.on("pageerror", (e) => console.log(e));
  await page.goto("http://localhost:3000/", { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "장미", exact: true }).tap();
  await page
    .getByText("기초 완료", { exact: true })
    .filter({ visible: true })
    .first()
    .tap({ timeout: 15000 });
  await page
    .getByText("+1칸", { exact: true })
    .filter({ visible: true })
    .first()
    .tap({ timeout: 15000 });
  await page.locator(".toast").waitFor({ state: "hidden" });
  await page.screenshot({ path: "artifacts/" + name + ".png" });
  await page.close();
}
await browser.close();
