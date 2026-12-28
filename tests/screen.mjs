import "./bootstrap.mjs";
import { chromium } from "playwright";
const browser = await chromium.launch({
  executablePath: "/usr/bin/chromium",
  args: ["--no-sandbox"],
});
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
page.on("pageerror", (e) => console.log(e));
await page.goto("http://localhost:3000/", { waitUntil: "networkidle" });
await page.screenshot({ path: "artifacts/studio.png" });
await browser.close();
