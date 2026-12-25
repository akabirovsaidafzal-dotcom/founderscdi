// node scripts/island3d/render.mjs out.png [width] [sun passes] [sky passes] [u0,v0,u1,v1]
import { chromium } from "playwright"; import { readFileSync, writeFileSync } from "node:fs"; import path from "node:path";
const [, , out, w = 1600, sun = 12, sky = 24, box = ""] = process.argv, root = process.cwd();
const b = await chromium.launch({ channel: "chrome", args: ["--enable-gpu", "--use-angle=d3d11", "--ignore-gpu-blocklist"] }), p = await b.newPage();
p.on("console", (m) => ["error", "warning"].includes(m.type()) && console.log(m.text().slice(0, 900))); p.on("pageerror", (e) => console.log("PE", String(e.stack).slice(0, 600)));
await p.route("http://island.test/**", (r) => { const u = new URL(r.request().url()).pathname; if (u === "/") return r.fulfill({ contentType: "text/html", body: `<body style="margin:0;background:transparent"><script type="importmap">{"imports":{"three":"/node_modules/three/build/three.module.js","three/examples/jsm/":"/node_modules/three/examples/jsm/"}}</script><script type="module" src="/scripts/island3d/render.js"></script>` }); return r.fulfill({ contentType: "text/javascript", body: readFileSync(path.join(root, u)) }); });
const t = Date.now(); await p.goto(`http://island.test/?w=${w}&sun=${sun}&sky=${sky}${box ? `&box=${box}` : ""}`, { waitUntil: "commit" });
await p.waitForFunction(() => window.__done || window.__err, null, { timeout: 0, polling: 500 }); const e = await p.evaluate(() => window.__err); if (e) console.log("ERR", e);
console.log(JSON.stringify(await p.evaluate(() => window.__info)), (Date.now() - t) / 1000, "s");
const d = await p.evaluate(() => document.querySelector("canvas").toDataURL("image/png")); writeFileSync(out, Buffer.from(d.split(",")[1], "base64")); await b.close();
