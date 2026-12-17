// node render.mjs hero|story — renders into ../public/media.
// Uses REMOTION_BROWSER (a Chrome headless shell) if set, else Remotion downloads its own on first run.
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const out = path.resolve(import.meta.dirname, "../public/media");
fs.mkdirSync(out, { recursive: true });
const browser = process.env.REMOTION_BROWSER ? [`--browser-executable=${process.env.REMOTION_BROWSER}`] : [];
const cli = path.resolve(import.meta.dirname, "node_modules/@remotion/cli/remotion-cli.js");
const run = (...args) => {
  console.log("remotion", args.join(" "));
  execFileSync(process.execPath, [cli, ...args, ...browser, "--log=error"], { stdio: "inherit", cwd: import.meta.dirname });
};
const entry = "src/index.ts";

const jobs = {
  hero() {
    // web: small files for the landing page and social posts (target: < 1.5 MB each)
    run("render", entry, "HeroLoop", `${out}/hero-loop-1920.mp4`, "--codec=h264", "--crf=30", "--pixel-format=yuv420p", "--x264-preset=veryslow");
    run("render", entry, "HeroLoop", `${out}/hero-loop-1920.webm`, "--codec=vp9", "--crf=42");
    run("render", entry, "HeroLoopSquare", `${out}/hero-loop-1080sq.mp4`, "--codec=h264", "--crf=30", "--pixel-format=yuv420p", "--x264-preset=veryslow");
    run("render", entry, "HeroLoopSquare", `${out}/hero-loop-1080sq.webm`, "--codec=vp9", "--crf=42");
    run("still", entry, "HeroLoop", `${out}/hero-poster.jpg`, "--frame=280", "--image-format=jpeg", "--jpeg-quality=82");
    run("still", entry, "HeroLoopSquare", `${out}/hero-poster-1080sq.jpg`, "--frame=280", "--image-format=jpeg", "--jpeg-quality=82");
  },
  story() {
    run("render", entry, "StoryTeaser", `${out}/story-teaser-1080x1920.mp4`, "--codec=h264", "--crf=24", "--pixel-format=yuv420p");
    run("still", entry, "StoryTeaser", `${out}/story-teaser-poster.jpg`, "--frame=40", "--image-format=jpeg", "--jpeg-quality=85");
  },
};
const job = jobs[process.argv[2]];
if (!job) throw new Error("usage: node render.mjs hero|story");
job();
for (const f of fs.readdirSync(out)) console.log(`${(fs.statSync(path.join(out, f)).size / 1024).toFixed(0).padStart(6)} KB  public/media/${f}`);
