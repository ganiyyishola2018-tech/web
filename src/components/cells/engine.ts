import { calm } from "../live";
import { Renderer } from "./renderer";
import { CELLS, Sim, SPECKS } from "./sim";

declare global { interface Window { __render?: (seconds: number) => void } }
const LENS = 1 / Math.tan((32 / 2) * (Math.PI / 180)), DISTANCE = 13.6, HOLD = 220;
export type Cells = { burst(on: boolean): void; next(): void; stop(): void };
type Told = { onLit(percent: number): void; onForm(n: number): void; onBurst(on: boolean): void };

/** Runs the scene behind the hero. Throws when the browser has no WebGL2, and then the page keeps its plain gradient. */
export function startCells(canvas: HTMLCanvasElement, hero: HTMLElement, told: Told): Cells {
  const view = new Renderer(canvas), still = calm();
  let sim = new Sim(!still), scale = 1, frame = 0, last = 0, slow = 0, visible = true, paused = false, manual = false, lens = LENS, away = DISTANCE, upright = 0, shown = -1, lost = false;
  const mouse = { x: 0, y: 0, sx: 0, sy: 0, over: false }, order = Array.from({ length: CELLS }, (_, i) => i), depth = new Float32Array(CELLS), m = new Float64Array(12);

  function resize() {
    const w = hero.clientWidth, h = hero.clientHeight, dpr = Math.min(devicePixelRatio || 1, 1.75) * scale, ratio = w / h;
    upright = ratio < 0.8 ? 1 : 0; // a portrait screen stands the formation on its end
    const [wide, tall] = upright ? [2.75, 5.7] : [5.6, 3.2];
    away = Math.max(DISTANCE, (wide * LENS) / ratio, tall * LENS); lens = LENS;
    view.resize(Math.max(1, Math.round(w * dpr)), Math.max(1, Math.round(h * dpr))); if (!frame) draw();
  }
  /** Formation to camera: it sways rather than spins, so its shape stays readable, and the camera leans towards the pointer. */
  function aim() {
    const t = sim.time, x = 0.26 + 0.13 * Math.sin(t * 0.17), y = 0.55 * Math.sin(t * 0.13), z = -0.1 + 0.06 * Math.sin(t * 0.21) + (upright * Math.PI) / 2;
    const [a, b, c, d, e, f] = [Math.cos(x), Math.sin(x), Math.cos(y), Math.sin(y), Math.cos(z), Math.sin(z)];
    const sway = [e * c - f * b * d, -f * a, e * d + f * b * c, f * c + e * b * d, e * a, f * d - e * b * c, -a * d, b, a * c];
    const cam = [1.1 * mouse.sx, 0.7 * mouse.sy, away], n = Math.hypot(...cam), k = cam.map((v) => v / n), r = Math.hypot(k[2], k[0]), right = [k[2] / r, 0, -k[0] / r], up = [k[1] * right[2], k[2] * right[0] - k[0] * right[2], -k[1] * right[0]];
    [right, up, k].forEach((row, i) => { for (let j = 0; j < 3; j++) m[i * 4 + j] = row[0] * sway[j] + row[1] * sway[3 + j] + row[2] * sway[6 + j]; });
    m[3] = 0; m[7] = upright ? 0 : 0.28; m[11] = -n;
  }
  function point() {
    if (!mouse.over) { sim.ray = null; return; }
    const ratio = canvas.width / canvas.height, d = [(mouse.x * ratio) / lens, mouse.y / lens, -1], l = Math.hypot(...d), turn = (v: number[]) => [0, 1, 2].map((j) => m[j] * v[0] + m[4 + j] * v[1] + m[8 + j] * v[2]);
    sim.ray = { o: turn([-m[3], -m[7], -m[11]]), d: turn(d.map((v) => v / l)) };
  }
  function draw() {
    if (lost) return;
    aim();
    const { pos, axis } = sim, out = view.cells, spin = (v: Float32Array, p: number, r: number) => m[r * 4] * v[p] + m[r * 4 + 1] * v[p + 1] + m[r * 4 + 2] * v[p + 2];
    for (let i = 0; i < CELLS; i++) depth[i] = spin(pos, i * 3, 2) + m[11];
    order.sort((a, b) => depth[a] - depth[b]);
    order.forEach((i, n) => {
      const p = i * 3, o = n * 12, z = depth[i], ax = spin(axis, p, 0), ay = spin(axis, p, 1), a = sim.long[i], b = sim.thin[i], off = Math.abs(-z - (away - 1)), near = Math.min(1, Math.max(0, (-z - 3) / 3));
      out[o] = spin(pos, p, 0) + m[3]; out[o + 1] = spin(pos, p, 1) + m[7]; out[o + 2] = Math.min(z, -0.2);
      out[o + 3] = Math.sqrt(b * b + (a * a - b * b) * Math.min(1, ax * ax + ay * ay)) * near; out[o + 4] = b * near; out[o + 5] = Math.atan2(ay, ax); out[o + 6] = Math.min(0.75, (Math.max(0, off - 0.7) * 0.042) / b);
      out[o + 7] = sim.color[p]; out[o + 8] = sim.color[p + 1]; out[o + 9] = sim.color[p + 2]; out[o + 10] = sim.heat[i]; out[o + 11] = Math.min(0.72, Math.max(0, (-z - away + 0.8) * 0.2));
    });
    // Specks further away than the formation's middle are drawn before the cells, the others after.
    let front = SPECKS, back = 0;
    for (let i = 0; i < SPECKS; i++) {
      const p = i * 3, z = spin(sim.specks, p, 2) + m[11], o = (z < m[11] ? back++ : --front) * 8;
      view.specks[o] = spin(sim.specks, p, 0) + m[3]; view.specks[o + 1] = spin(sim.specks, p, 1) + m[7]; view.specks[o + 2] = z;
      for (let a = 0; a < 5; a++) view.specks[o + 3 + a] = sim.speckLook[i * 5 + a];
    }
    view.behind = back; view.draw(lens, sim.burst, sim.time);
    const lit = Math.round(sim.lit * 100); if (lit !== shown) told.onLit((shown = lit));
  }
  function tick(now: number) {
    frame = requestAnimationFrame(tick);
    const gap = last ? (now - last) / 1000 : 1 / 60; last = now;
    const dt = Math.min(gap, 0.05);
    mouse.sx += ((mouse.over ? mouse.x : 0) - mouse.sx) * (1 - Math.exp(-dt * 3)); mouse.sy += ((mouse.over ? mouse.y : 0) - mouse.sy) * (1 - Math.exp(-dt * 3));
    if (!paused) { aim(); point(); const n = dt > 1 / 45 ? 2 : 1; for (let i = 0; i < n; i++) sim.step(dt / n); }
    draw();
    // Too slow for this device: draw fewer pixels.
    slow = gap < 0.5 && gap > 1 / 45 ? slow + 1 : Math.max(0, slow - 2);
    if (slow > 45 && scale > 0.55) { slow = 0; scale *= 0.82; resize(); }
  }
  const run = () => { const go = visible && !document.hidden && !still && !manual && !lost; if (go && !frame) { last = 0; frame = requestAnimationFrame(tick); } else if (!go && frame) { cancelAnimationFrame(frame); frame = 0; } };
  const settle = () => { for (let i = 0; i < 240; i++) sim.step(1 / 60); draw(); };

  let timer = 0, down: { x: number; y: number } | null = null;
  const burst = (on: boolean) => { if (still || sim.bursting === on) return; sim.bursting = on; told.onBurst(on); };
  const next = () => { sim.next(!still); told.onForm(sim.form + 1); if (still) settle(); };
  const place = (e: PointerEvent) => { const r = hero.getBoundingClientRect(); mouse.x = ((e.clientX - r.left) / r.width) * 2 - 1; mouse.y = 1 - ((e.clientY - r.top) / r.height) * 2; mouse.over = true; };
  const release = () => { clearTimeout(timer); down = null; burst(false); };
  const control = (t: EventTarget | null) => t instanceof Element && !!t.closest("a, button, input, select, textarea, summary, dialog, [role=tab], [contenteditable]");
  const move = (e: PointerEvent) => { place(e); if (down && e.pointerType !== "mouse" && Math.hypot(e.clientX - down.x, e.clientY - down.y) > 10) clearTimeout(timer); };
  const press = (e: PointerEvent) => { if (e.button || control(e.target)) return; place(e); down = { x: e.clientX, y: e.clientY }; clearTimeout(timer); timer = window.setTimeout(() => burst(true), HOLD); };
  const lift = (e: PointerEvent) => { release(); if (e.pointerType !== "mouse") mouse.over = false; };
  const leave = () => { mouse.over = false; };
  const menu = (e: Event) => { if (down && matchMedia("(pointer: coarse)").matches) e.preventDefault(); }; // a long press is the burst here
  // Keys work while the hero fills the screen, and never while someone is typing or on a button.
  const key = (e: KeyboardEvent) => {
    if (e.ctrlKey || e.metaKey || e.altKey || control(e.target) || scrollY > innerHeight * 0.4) return;
    if (e.code === "Space" && !still) { e.preventDefault(); burst(true); }
    else if (!e.repeat && e.key.toLowerCase() === "f") next();
    else if (!e.repeat && e.key.toLowerCase() === "p") paused = !paused;
  };
  const keyUp = (e: KeyboardEvent) => { if (e.code === "Space") burst(false); };
  const gone = (e: Event) => { e.preventDefault(); lost = true; canvas.hidden = true; run(); };

  const events = new AbortController(), on = { signal: events.signal };
  hero.addEventListener("pointermove", move, { ...on, passive: true }); hero.addEventListener("pointerdown", press, on); hero.addEventListener("pointerleave", leave, on); hero.addEventListener("contextmenu", menu, on);
  addEventListener("pointerup", lift, on); addEventListener("pointercancel", lift, on); addEventListener("blur", release, on); addEventListener("keydown", key, on); addEventListener("keyup", keyUp, on);
  document.addEventListener("visibilitychange", run, on); canvas.addEventListener("webglcontextlost", gone, on);
  const size = new ResizeObserver(resize), seen = new IntersectionObserver(([e]) => { visible = e.isIntersecting; run(); });
  resize(); if (still) settle();
  size.observe(hero); seen.observe(hero); run();
  // For filming: stops the clock and draws the frame at that many seconds, the same every time.
  window.__render = (t) => { manual = true; run(); if (t < sim.time) sim = new Sim(true); while (sim.time < t) sim.step(1 / 60); draw(); };
  return { burst, next, stop() { release(); events.abort(); size.disconnect(); seen.disconnect(); visible = false; run(); delete window.__render; view.dispose(); } };
}
