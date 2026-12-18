// Renders the still posters for the landing page's 3D frames from the real 3D layer, so the fallback shows the
// same objects. Run against a running app (dev or start):  npm run render:posters -- http://localhost:3000
// For each [data-3d] slot: scroll it to the middle of the screen, let it settle, hide every pixel of the page
// except the 3D canvas, and screenshot the frame with a transparent background → public/media/3d/<kind>.webp.
// Browser: installed Chrome by default; set CHROME_PATH to use another Chromium build.
import { chromium } from "playwright-core";
import sharp from "sharp";
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const base = (process.argv[2] || "http://localhost:3000").replace(/\/$/, "");
const out = fileURLToPath(new URL("../public/media/3d/", import.meta.url));
fs.mkdirSync(out, { recursive: true });

const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: "chrome" });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1.5 });
await page.goto(`${base}/?3d=gl`, { waitUntil: "load" });
await page.mouse.move(10, 10);
await page.waitForFunction(() => document.documentElement.dataset.portal === "on", null, { timeout: 90_000 });

const kinds = await page.$$eval("[data-3d]", (els) => els.filter((e) => e.offsetWidth).map((e) => e.dataset["3d"]));
for (const kind of kinds) {
  const sel = `[data-3d="${kind}"]`;
  await page.$eval(sel, (el) => el.scrollIntoView({ block: "center" }));
  await page.waitForTimeout(2500);
  await page.addStyleTag({ content: "html,body,main{background:transparent!important} body *{visibility:hidden!important} canvas{visibility:visible!important}" }).then((h) => h.evaluate((s) => (s.id = "poster-hide")));
  // the frame (the slot's parent) plus overflow room for objects that leave it
  const box = await page.$eval(sel, (el) => {
    const r = el.getBoundingClientRect();
    const pad = el.dataset.clip === "false" ? 0.12 : 0;
    return { x: r.left - r.width * pad, y: r.top - r.height * pad, width: r.width * (1 + pad * 2), height: r.height * (1 + pad * 2) };
  });
  await page.waitForTimeout(150);
  const png = await page.screenshot({ clip: box, omitBackground: true, timeout: 60_000 });
  await sharp(png).trim({ threshold: 1 }).resize({ width: 640, height: 640, fit: "inside", withoutEnlargement: true }).webp({ quality: 82, alphaQuality: 90 }).toFile(path.join(out, `${kind}.webp`));
  await page.$eval("#poster-hide", (s) => s.remove());
  console.log("poster", kind);
}
await browser.close();
