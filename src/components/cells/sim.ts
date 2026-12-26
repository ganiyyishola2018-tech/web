import { SAMPLES, STRIDE, sample, TRACKS } from "./forms";

export const RINGS = 62, LANES = 9, CELLS = RINGS * LANES, INTRO = 2.6;
const STREAMS = 10, TAIL = 110, DUST = 420;
export const SPECKS = STREAMS * TAIL + DUST;
const TAU = Math.PI * 2;
const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
const BLUE = rgb("#3D7BFF"), GREEN = rgb("#3CFF8F"), CYAN = rgb("#3DF5FF"), RED = rgb("#FF3D6E");
type Shares = [number, number[]][];
const BASE: Shares = [[0.74, BLUE], [0.19, GREEN], [0.07, RED]], WAKE: Shares = [[0.62, GREEN], [0.38, CYAN]], BURST: Shares = [[0.36, GREEN], [0.28, CYAN], [0.24, RED], [0.12, BLUE]];
const pick = (shares: Shares, r: number) => { for (const [s, c] of shares) if ((r -= s) < 0) return c; return shares[0][1]; };
const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const ease = (x: number) => { x = clamp(x); return x * x * (3 - 2 * x); };
/** The same numbers on every load, so the scene is repeatable. */
function seeded(a: number) { return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export type Ray = { o: number[]; d: number[] };
const F = () => new Float32Array(CELLS), F3 = () => new Float32Array(CELLS * 3);

/**
 * 558 cells. Each rides its own lane, a helix around the track, towards a spring target. It keeps its place in the lane and is
 * a capsule that pushes its neighbours away, so cells never overlap. Everything here is in the formation's own space.
 */
export class Sim {
  time = 0; burst = 0; bursting = false; form = 0; ray: Ray | null = null; lit = 0;
  pos = F3(); vel = F3(); axis = F3(); color = F3(); long = F(); thin = F(); heat = F();
  specks = new Float32Array(SPECKS * 3); speckLook = new Float32Array(SPECKS * 5); // colour, brightness, size
  private u = F(); private wake = F(); private lit1 = F(); private size = F(); private spread = F(); private delay = F();
  private base = F3(); private wakeColor = F3(); private burstColor = F3(); private target = F3(); private flow = F3();
  private laneSpeed: number[] = []; private tracks = TRACKS(); private from = this.tracks[0]; private morph = 1;
  private now = new Float32Array(SAMPLES * STRIDE); private tube = 1; private at = new Float32Array(STRIDE);
  private streams: { u: number; v: number; a: number; r: number; wind: number }[] = []; private jitter = new Float32Array(SPECKS * 4);
  private pairs = new Int32Array(CELLS * 64); private pairCount = 0; private grid = new Map<number, number[]>();

  constructor(scattered: boolean) {
    const r = seeded(7);
    this.laneSpeed = Array.from({ length: LANES }, () => 0.78 + r() * 0.44);
    this.now.set(this.tracks[0].data);
    for (let l = 0; l < LANES; l++) for (let j = 0; j < RINGS; j++) {
      const i = l * RINGS + j;
      this.u[i] = (j + ((l * 4) % LANES) / LANES + (r() - 0.5) * 0.25) / RINGS;
      this.size[i] = 0.135 + r() * 0.07; this.spread[i] = 0.9 + r() * 0.2; this.delay[i] = 0.7 + r() * 1.6;
      this.base.set(pick(BASE, r()), i * 3); this.wakeColor.set(pick(WAKE, r()), i * 3); this.burstColor.set(pick(BURST, r()), i * 3);
      this.axis[i * 3] = 1;
    }
    for (let k = 0; k < STREAMS; k++) this.streams.push({ u: r(), v: 0.03 + r() * 0.035, a: r() * TAU, r: 1.15 + r() * 0.95, wind: 1 + Math.floor(r() * 3) });
    for (let i = 0; i < SPECKS; i++) {
      for (let a = 0; a < 4; a++) this.jitter[i * 4 + a] = r();
      const tail = i < STREAMS * TAIL ? 1 - (i % TAIL) / TAIL : 0;
      this.speckLook.set(r() < 0.55 ? GREEN : BLUE, i * 5);
      this.speckLook[i * 5 + 3] = tail ? 0.08 + 0.72 * tail ** 1.8 : 0.1 + 0.18 * r();
      this.speckLook[i * 5 + 4] = tail ? 0.011 + 0.02 * tail * r() : 0.01 + 0.02 * r();
    }
    this.aim(0);
    for (let i = 0; i < CELLS; i++) {
      const d = 4 + r() * 10, z = r() * 2 - 1, w = r() * TAU, q = Math.sqrt(1 - z * z);
      const off = scattered ? [d * q * Math.cos(w), d * q * Math.sin(w), d * z * 0.6] : [0, 0, 0];
      for (let a = 0; a < 3; a++) this.pos[i * 3 + a] = this.target[i * 3 + a] + off[a];
    }
    if (!scattered) this.time = INTRO;
    this.step(1e-4);
  }
  /** The next shape. Every cell is kicked outwards first, unless the scene is standing still. */
  next(kick: boolean) {
    this.from = { data: this.now.slice(), tube: this.tube }; this.morph = 0; this.form = (this.form + 1) % this.tracks.length;
    if (!kick) return;
    for (let i = 0; i < CELLS; i++) { const p = i * 3, l = Math.hypot(this.pos[p], this.pos[p + 1], this.pos[p + 2]) || 1, v = 5 + 5 * this.delay[i] / 2.3; for (let a = 0; a < 3; a++) this.vel[p + a] += (this.pos[p + a] / l) * v; }
  }
  step(dt: number) {
    this.time += dt;
    this.burst += ((this.bursting ? 1 : 0) - this.burst) * (1 - Math.exp(-dt * (this.bursting ? 3.2 : 1.6)));
    if (this.morph < 1) {
      this.morph = Math.min(1, this.morph + dt / 1.1);
      const m = ease(this.morph), a = this.from, b = this.tracks[this.form];
      for (let i = 0; i < this.now.length; i++) this.now[i] = a.data[i] + (b.data[i] - a.data[i]) * m;
      this.tube = a.tube + (b.tube - a.tube) * m;
    }
    this.aim(dt); this.move(dt); this.collide(dt); this.paint(dt); this.drift(dt);
  }
  /** Moves every cell along its lane and finds where it should be. */
  private aim(dt: number) {
    const { u, at, target, ray } = this;
    for (let l = 0; l < LANES; l++) {
      const first = l * RINGS;
      for (let j = 0; j < RINGS; j++) {
        const i = first + j, p = i * 3;
        let near = 0;
        if (ray) { const x = target[p] - ray.o[0], y = target[p + 1] - ray.o[1], z = target[p + 2] - ray.o[2], t = x * ray.d[0] + y * ray.d[1] + z * ray.d[2], d2 = x * x + y * y + z * z - t * t; near = Math.exp(-d2 / 1.21); }
        this.wake[i] += (near - this.wake[i]) * (1 - Math.exp(-dt * (near > this.wake[i] ? 9 : 2.2)));
        const speed = 0.013 * this.laneSpeed[l] * (1 + 7 * this.burst + 8 * near), ahead = u[first + (j + 1) % RINGS] + (j === RINGS - 1 ? 1 : 0), behind = u[first + (j + RINGS - 1) % RINGS] - (j === 0 ? 1 : 0);
        u[i] = Math.max(u[i], Math.min(u[i] + speed * dt + ((ahead + behind) / 2 - u[i]) * 0.25 * dt, ahead - 0.4 / RINGS)); // never past the one in front
        sample(this.now, u[i], at);
        const w = (l / LANES + u[i]) * TAU + this.time * 0.1, R = 0.72 * this.tube * this.spread[i] * (1 + 0.2 * this.burst), c = Math.cos(w) * R, s = Math.sin(w) * R;
        for (let a = 0; a < 3; a++) { target[p + a] = at[a] + at[6 + a] * c + at[9 + a] * s; this.flow[p + a] = at[3 + a] * speed * 25; }
      }
      if (u[first] > 1) for (let j = 0; j < RINGS; j++) u[first + j] -= 1;
    }
  }
  private move(dt: number) {
    const { pos, vel, target, flow, axis, ray } = this, k = 20 * ease(this.time / INTRO), damp = Math.exp(-5.2 * dt * (0.35 + 0.65 * ease(this.time / INTRO)));
    for (let i = 0; i < CELLS; i++) {
      const p = i * 3; let push = [0, 0, 0];
      if (ray) {
        const x = pos[p] - ray.o[0], y = pos[p + 1] - ray.o[1], z = pos[p + 2] - ray.o[2], t = x * ray.d[0] + y * ray.d[1] + z * ray.d[2], o = [x - ray.d[0] * t, y - ray.d[1] * t, z - ray.d[2] * t], d = Math.hypot(...o) + 1e-4;
        const f = 40 * Math.exp(-(d * d) / 1.21) * ease(this.time / INTRO); push = o.map((v) => (v / d) * f);
      }
      let s2 = 0;
      for (let a = 0; a < 3; a++) {
        vel[p + a] += ((target[p + a] - pos[p + a]) * k + push[a]) * dt;
        vel[p + a] = flow[p + a] + (vel[p + a] - flow[p + a]) * damp;
        pos[p + a] += vel[p + a] * dt; s2 += vel[p + a] ** 2;
      }
      // Long in the direction of travel, thinner the faster it goes.
      const speed = Math.sqrt(s2), stretch = 1.06 + 0.8 * (1 - Math.exp(-speed * 0.22)), q = 1 - Math.exp(-dt * 10), dir = speed > 1e-3 ? 1 / speed : 0;
      const e = 1 + (this.long[i] ? (this.long[i] / this.size[i] - 1) * (1 - q) : 0) + (stretch - 1) * (this.long[i] ? q : 1);
      this.long[i] = this.size[i] * e; this.thin[i] = this.size[i] / Math.sqrt(e);
      let l = 0; for (let a = 0; a < 3; a++) { axis[p + a] += (vel[p + a] * dir - axis[p + a]) * q; l += axis[p + a] ** 2; }
      l = Math.sqrt(l); if (l > 1e-3) for (let a = 0; a < 3; a++) axis[p + a] /= l; else axis[p] = 1;
    }
  }
  /** Finds close pairs on a grid once, then separates them in six passes. */
  private collide(dt: number) {
    const { pos, grid, pairs } = this, size = 0.8, key = (x: number, y: number, z: number) => (x + 64) * 16384 + (y + 64) * 128 + z + 64;
    grid.clear(); this.pairCount = 0;
    for (let i = 0; i < CELLS; i++) {
      const x = clamp(Math.floor(pos[i * 3] / size), -60, 60), y = clamp(Math.floor(pos[i * 3 + 1] / size), -60, 60), z = clamp(Math.floor(pos[i * 3 + 2] / size), -60, 60);
      for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (let c = -1; c < 2; c++) for (const j of grid.get(key(x + a, y + b, z + c)) ?? []) {
        const reach = this.long[i] + this.long[j] + 0.1, dx = pos[i * 3] - pos[j * 3], dy = pos[i * 3 + 1] - pos[j * 3 + 1], dz = pos[i * 3 + 2] - pos[j * 3 + 2];
        if (dx * dx + dy * dy + dz * dz < reach * reach && this.pairCount < pairs.length / 2) { pairs[this.pairCount * 2] = i; pairs[this.pairCount * 2 + 1] = j; this.pairCount++; }
      }
      const k = key(x, y, z), cell = grid.get(k); if (cell) cell.push(i); else grid.set(k, [i]);
    }
    const push = dt < 1e-3 ? 0 : 1;
    for (let pass = 0; pass < 6; pass++) for (let n = 0; n < this.pairCount; n++) this.separate(pairs[n * 2], pairs[n * 2 + 1], pass === 5 ? push : 0);
  }
  private separate(i: number, j: number, slow: number) {
    const { pos, axis, vel } = this, p = i * 3, q = j * 3, hi = this.long[i] - this.thin[i], hj = this.long[j] - this.thin[j];
    const rx = pos[p] - pos[q], ry = pos[p + 1] - pos[q + 1], rz = pos[p + 2] - pos[q + 2];
    const b = axis[p] * axis[q] + axis[p + 1] * axis[q + 1] + axis[p + 2] * axis[q + 2], c = axis[p] * rx + axis[p + 1] * ry + axis[p + 2] * rz, f = axis[q] * rx + axis[q + 1] * ry + axis[q + 2] * rz, den = 1 - b * b;
    let s = den > 1e-4 ? clamp((b * f - c) / den, -hi, hi) : 0; // closest points of the two capsules' centre lines
    const t = clamp(b * s + f, -hj, hj); s = clamp(b * t - c, -hi, hi);
    let nx = rx + axis[p] * s - axis[q] * t, ny = ry + axis[p + 1] * s - axis[q + 1] * t, nz = rz + axis[p + 2] * s - axis[q + 2] * t;
    const d = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1e-5, over = this.thin[i] + this.thin[j] + 0.008 - d;
    if (over <= 0) return;
    nx /= d; ny /= d; nz /= d; const m = over / 2;
    pos[p] += nx * m; pos[p + 1] += ny * m; pos[p + 2] += nz * m; pos[q] -= nx * m; pos[q + 1] -= ny * m; pos[q + 2] -= nz * m;
    if (!slow) return;
    const v = ((vel[p] - vel[q]) * nx + (vel[p + 1] - vel[q + 1]) * ny + (vel[p + 2] - vel[q + 2]) * nz) / 2; if (v >= 0) return;
    vel[p] -= nx * v; vel[p + 1] -= ny * v; vel[p + 2] -= nz * v; vel[q] += nx * v; vel[q + 1] += ny * v; vel[q + 2] += nz * v;
  }
  /** Colour: its own, warmed by slow waves, then by the pointer, then by a burst that reaches each cell at its own moment. */
  private paint(dt: number) {
    const { pos, color } = this, t = this.time; let sum = 0;
    for (let i = 0; i < CELLS; i++) {
      const p = i * 3, wave = ease((Math.sin(pos[p] * 0.75 + t * 0.31) + Math.sin(pos[p + 1] * 1.1 - t * 0.23) + Math.sin(pos[p + 2] * 1.4 + pos[p] * 0.5 + t * 0.17) - 0.9) / 1.6);
      this.lit1[i] += ((this.bursting ? 1 : 0) - this.lit1[i]) * (1 - Math.exp((-dt * (this.bursting ? 3.2 : 1.6)) / this.delay[i]));
      const w = clamp(this.wake[i] * 1.2 + wave * 0.3), b = this.lit1[i];
      for (let a = 0; a < 3; a++) { const c = this.base[p + a] + (this.wakeColor[p + a] - this.base[p + a]) * w; color[p + a] = c + (this.burstColor[p + a] - c) * b; }
      this.heat[i] = Math.max(this.wake[i], b * 0.8, wave * 0.35); sum += Math.max(this.wake[i], b, wave * 0.5);
    }
    this.lit = sum / CELLS;
  }
  /** Ten comets circle the track with a tail of specks behind each, and dust hangs further out. */
  private drift(dt: number) {
    const { at, specks, jitter } = this;
    this.streams.forEach((s, k) => {
      s.u += dt * s.v * (1 + 5 * this.burst);
      for (let n = 0; n < TAIL; n++) {
        const i = k * TAIL + n, u = s.u - (n + jitter[i * 4]) * 0.0021 * (1 + 0.6 * this.burst), w = s.a + u * TAU * s.wind, wide = 0.02 + (n / TAIL) * 0.3, R = (s.r + (jitter[i * 4 + 1] - 0.5) * wide) * (0.55 + 0.45 * this.tube) * (1 + 0.15 * this.burst);
        sample(this.now, u, at);
        for (let a = 0; a < 3; a++) specks[i * 3 + a] = at[a] + at[6 + a] * Math.cos(w) * R + at[9 + a] * Math.sin(w) * R + (jitter[i * 4 + 1 + a] - 0.5) * wide;
      }
    });
    for (let i = STREAMS * TAIL; i < SPECKS; i++) {
      const j = i * 4, t = this.time * (0.05 + 0.08 * jitter[j + 3]);
      specks[i * 3] = (jitter[j] - 0.5) * 20 + Math.sin(t + jitter[j + 1] * 9) * 0.6; specks[i * 3 + 1] = (jitter[j + 1] - 0.5) * 13 + Math.cos(t * 1.3 + jitter[j] * 9) * 0.5; specks[i * 3 + 2] = (jitter[j + 2] - 0.5) * 11 - 1.5;
    }
  }
}
