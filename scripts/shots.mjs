import { chromium } from "playwright";
const BASE = "http://localhost:3005";
const pages = [["/", "dashboard"], ["/pos", "pos"], ["/inventory", "inventory"], ["/jobs", "jobs"], ["/reports", "reports"]];
const browser = await chromium.launch();
for (const theme of ["light", "dark"]) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: theme });
  const page = await ctx.newPage();
  for (const [path, name] of pages) {
    await page.goto(`${BASE}${path}`, { waitUntil: "networkidle" });
    await page.waitForTimeout(400);
    await page.screenshot({ path: `scripts/shot-${name}-${theme}.png` });
    console.log(`shot-${name}-${theme}.png`);
  }
  await ctx.close();
}
await browser.close();
