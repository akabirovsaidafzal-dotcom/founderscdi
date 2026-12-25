// node scripts/room3d/render.mjs out.png [width] [passes] [tall 0/1] [night 0/1]
import { chromium } from "playwright"; import { readFileSync, writeFileSync } from "node:fs"; import path from "node:path";
const [, , out, w = 1200, n = 40, tall = 0, night = 0] = process.argv, root = process.cwd();
const b = await chromium.launch({ channel: "chrome", args: ["--enable-gpu", "--use-angle=d3d11", "--ignore-gpu-blocklist"] }), p = await b.newPage();
p.on("console", (m) => ["error", "warning"].includes(m.type()) && console.log(m.text().slice(0, 900))); p.on("pageerror", (e) => console.log("PE", String(e.stack).slice(0, 600)));
await p.route("http://room.test/**", (r) => { const u = new URL(r.request().url()).pathname; if (u === "/") return r.fulfill({ contentType: "text/html", body: `<body style="margin:0;background:transparent"><script type="importmap">{"imports":{"three":"/node_modules/three/build/three.module.js","three/examples/jsm/":"/node_modules/three/examples/jsm/"}}</script><script type="module" src="/scripts/room3d/room.js"></script>` }); return r.fulfill({ contentType: "text/javascript", body: readFileSync(path.join(root, u)) }); });
const t = Date.now(); await p.goto(`http://room.test/?w=${w}&n=${n}&tall=${tall}&night=${night}`, { waitUntil: "commit" });
await p.waitForFunction(() => window.__done || window.__err, null, { timeout: 0, polling: 500 }); const e = await p.evaluate(() => window.__err); if (e) console.log("ERR", e);
console.log(JSON.stringify(await p.evaluate(() => window.__info)), (Date.now() - t) / 1000, "s");
const d = await p.evaluate(() => document.querySelector("canvas").toDataURL("image/png")); writeFileSync(out, Buffer.from(d.split(",")[1], "base64")); await b.close();
