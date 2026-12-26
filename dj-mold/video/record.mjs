// Films the built site frame by frame on a virtual clock, so every frame is exact however slow the machine is.
// Usage: npm run build && npx vite preview --port 4173, then: node video/record.mjs <wide|tall> <out.mp4> [workers]
//        node video/record.mjs <wide|tall> <folder> still 2.5,8,14   saves single frames to check the story
import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { SCENES } from "./scenes.mjs";

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT ?? "playwright");
const [, , name, out, mode = "4", list = ""] = process.argv;
const scene = SCENES[name];
const FPS = 60;
const URL = process.env.SITE ?? "http://localhost:4173";
const total = Math.round(scene.duration * FPS);

/** Runs in the page before the site: timers, frames, dates and CSS motion only advance through __step(). */
function virtualClock() {
  const nativeFrame = window.requestAnimationFrame.bind(window);
  const NativeDate = Date;
  const base = new NativeDate(2026, 4, 12, 21, 59, 48).getTime();
  let now = 0;
  let id = 1;
  let frames = new Map();
  const timers = new Map();
  const motions = new Map();
  performance.now = () => now;
  window.Date = class extends NativeDate {
    constructor(...args) { if (args.length) super(...args); else super(base + now); }
    static now() { return base + now; }
  };
  window.requestAnimationFrame = (run) => (frames.set(++id, run), id);
  window.cancelAnimationFrame = (key) => frames.delete(key);
  window.setTimeout = (run, wait = 0, ...args) => (timers.set(++id, { run: () => run(...args), at: now + wait }), id);
  window.setInterval = (run, wait = 0, ...args) => (timers.set(++id, { run: () => run(...args), at: now + wait, every: wait }), id);
  window.clearTimeout = window.clearInterval = (key) => timers.delete(key);
  // The film scrolls by itself, so links must not start the browser's own smooth scroll.
  addEventListener("click", (event) => event.target.closest?.("a") && event.preventDefault(), true);

  const settle = () => new Promise((done) => nativeFrame(() => nativeFrame(() => done())));
  const animate = (dt) => {
    for (const motion of document.getAnimations()) {
      if (motion.playState === "finished") continue;
      if (motions.has(motion)) motions.set(motion, motions.get(motion) + dt);
      else { motion.pause(); motions.set(motion, 0); }
      const time = motions.get(motion);
      if (time >= motion.effect.getComputedTiming().endTime) { motion.finish(); motions.delete(motion); }
      else motion.currentTime = time;
    }
  };
  window.__step = async (dt, scroll) => {
    now += dt;
    if (scroll !== null) window.scrollTo({ top: scroll, behavior: "instant" });
    for (const [key, timer] of [...timers]) {
      if (timer.at > now) continue;
      if (timer.every) timer.at += timer.every; else timers.delete(key);
      timer.run();
    }
    const due = frames;
    frames = new Map();
    for (const run of due.values()) run(now);
    animate(dt);
    await settle();
    animate(0); // catch motion that this frame started, at its first instant
  };
}

/** Opens the site and makes sure everything arrived, so a network hiccup never ends up in the film. */
async function open(page) {
  for (let attempt = 1; ; attempt++) {
    try {
      await page.goto(URL);
      await page.waitForSelector("#top[data-ready]");
      await page.evaluate(async () => {
        for (const image of document.images) image.loading = "eager";
        await Promise.all([...document.images].map((image) => image.decode()));
        if (!document.querySelector("#top img")) throw new Error("no hero photo");
        const fonts = [...document.fonts].filter((font) => font.status === "loaded").map((font) => font.family).join();
        if (!fonts.includes("Mona Sans") || !fonts.includes("Geist")) throw new Error("missing fonts");
      });
      if (scene.device.hasTouch) return;
      await page.waitForSelector("#top canvas", { timeout: 3000 });
      return;
    } catch (error) {
      if (attempt === 5) throw error;
      console.warn(`Loading again: ${error.message.split("\n")[0]}`);
    }
  }
}

async function film(from, to, onFrame) {
  const browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
  const context = await browser.newContext(scene.device);
  const page = await context.newPage();
  page.on("pageerror", (error) => { throw error; });
  await page.addInitScript(virtualClock);
  await open(page);
  const story = await scene.direct(page);
  let next = 0;
  for (let frame = 0; frame < to; frame++) {
    const t = frame / FPS;
    if (story.pointer && t >= story.enters) await page.mouse.move(...story.pointer(t));
    while (next < story.actions.length && story.actions[next].t <= t) await story.actions[next++].run(page);
    await page.evaluate(([dt, y]) => window.__step(dt, y), [frame ? 1000 / FPS : 0, story.scroll(t)]);
    if (frame < from) continue;
    await onFrame(await page.screenshot({ type: "jpeg", quality: 97, scale: "device", caret: "initial" }), frame);
  }
  if (story.pointer && !(await page.$("#top canvas"))) throw new Error("The WebGL ripple was lost while filming");
  await browser.close();
}

const run = async (args, input) => {
  const child = spawn("ffmpeg", ["-v", "error", "-y", ...args], { stdio: [input ? "pipe" : "ignore", "inherit", "inherit"] });
  const closed = once(child, "close").then(([code]) => { if (code) throw new Error(`ffmpeg exited with ${code}`); });
  if (input) await input(child.stdin);
  await closed;
};

if (mode === "still") {
  mkdirSync(out, { recursive: true });
  const wanted = new Set(list.split(",").map((t) => Math.round(Number(t) * FPS)));
  const last = Math.max(...wanted);
  await film(0, last + 1, (jpeg, frame) => {
    if (wanted.has(frame)) writeFileSync(`${out}/${name}-${String(frame).padStart(5, "0")}.jpg`, jpeg);
  });
} else {
  // Each worker plays the whole story but photographs only its own share.
  const workers = Number(mode);
  const parts = Array.from({ length: workers }, (_, i) => `${out}.part${i}.mkv`);
  await Promise.all(parts.map((part, i) =>
    run(["-f", "image2pipe", "-c:v", "mjpeg", "-framerate", String(FPS), "-i", "-", "-c:v", "libx264", "-preset", "ultrafast", "-crf", "6", part],
      async (stdin) => {
        await film(Math.round((total * i) / workers), Math.round((total * (i + 1)) / workers), async (jpeg) => {
          if (!stdin.write(jpeg)) await once(stdin, "drain");
        });
        stdin.end();
      })));
  writeFileSync(`${out}.txt`, parts.map((part) => `file '${part}'`).join("\n"));
  await run(["-f", "concat", "-safe", "0", "-i", `${out}.txt`,
    "-vf", "scale=in_range=pc:in_color_matrix=bt601:out_range=tv:out_color_matrix=bt709,format=yuv420p",
    "-c:v", "libx264", "-preset", "slow", "-crf", "17", "-profile:v", "high", "-colorspace", "bt709", "-color_primaries", "bt709",
    "-color_trc", "bt709", "-color_range", "tv", "-movflags", "+faststart", out]);
  for (const file of [...parts, `${out}.txt`]) rmSync(file);
}
