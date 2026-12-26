/** The four shapes the cells flow along. Each is a closed curve, stored as evenly spaced points with a frame that meets itself. */
export const SAMPLES = 512, STRIDE = 12; // position, tangent, normal, binormal
const TAU = Math.PI * 2;
type Curve = (t: number) => [number, number, number];
const FORMS: { at: Curve; tube: number }[] = [
  { tube: 1, at: (t) => [4.5 * Math.cos(t), 1.85 * Math.sin(2 * t), 1.25 * Math.sin(t)] }, // infinity
  { tube: 0.56, at: (t) => [1.35 * (Math.sin(t) + 2 * Math.sin(2 * t)), 1.08 * (Math.cos(t) - 2 * Math.cos(2 * t)), -1.3 * Math.sin(3 * t)] }, // trefoil knot
  { tube: 0.95, at: (t) => [3.9 * Math.cos(t), 2.35 * Math.sin(t), 0.85 * Math.sin(4 * t)] }, // wavy halo
  { tube: 0.16, at: (t) => { const lat = 1.36 * (Math.asin(0.95 * Math.sin(t)) / Math.asin(0.95)), r = 2.75 * Math.cos(lat); return [r * Math.cos(9 * t), 2.75 * Math.sin(lat), r * Math.sin(9 * t)]; } }, // orb: a ball of thread
];
export type Track = { data: Float32Array; tube: number };

export const TRACKS: () => Track[] = () => FORMS.map(({ at, tube }) => {
  // Walk the curve finely, then pick points at equal distances along it.
  const FINE = 4096, p = Array.from({ length: FINE + 1 }, (_, i) => at((i / FINE) * TAU)), len = [0];
  for (let i = 1; i <= FINE; i++) len.push(len[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1], p[i][2] - p[i - 1][2]));
  const data = new Float32Array(SAMPLES * STRIDE);
  for (let i = 0, k = 0; i < SAMPLES; i++) {
    const d = (i / SAMPLES) * len[FINE];
    while (len[k + 1] < d) k++;
    const f = (d - len[k]) / (len[k + 1] - len[k]);
    for (let a = 0; a < 3; a++) data[i * STRIDE + a] = p[k][a] + (p[k + 1][a] - p[k][a]) * f;
  }
  const v = (i: number, o: number) => { const j = ((i % SAMPLES) + SAMPLES) % SAMPLES * STRIDE + o; return [data[j], data[j + 1], data[j + 2]]; };
  const unit = (x: number[]) => { const l = Math.hypot(...x); return x.map((c) => c / l); };
  const dot = (x: number[], y: number[]) => x[0] * y[0] + x[1] * y[1] + x[2] * y[2];
  const cross = (x: number[], y: number[]) => [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]];
  for (let i = 0; i < SAMPLES; i++) { const a = v(i - 1, 0), b = v(i + 1, 0); data.set(unit([b[0] - a[0], b[1] - a[1], b[2] - a[2]]), i * STRIDE + 3); }
  // Carry one normal around the loop, then spread the angle by which it misses itself over the whole length.
  const carry = (n: number[], i: number) => { const t = v(i, 3), d = dot(n, t); return unit([n[0] - t[0] * d, n[1] - t[1] * d, n[2] - t[2] * d]); };
  const normals = [carry(Math.abs(data[5]) < 0.9 ? [0, 0, 1] : [0, 1, 0], 0)];
  for (let i = 1; i <= SAMPLES; i++) normals.push(carry(normals[i - 1], i));
  const end = normals[SAMPLES], miss = Math.atan2(dot(end, cross(v(0, 3), normals[0])), dot(end, normals[0]));
  for (let i = 0; i < SAMPLES; i++) {
    const n = normals[i], b = cross(v(i, 3), n), w = (-miss * i) / SAMPLES, c = Math.cos(w), s = Math.sin(w), m = n.map((x, a) => x * c + b[a] * s);
    data.set(m, i * STRIDE + 6); data.set(cross(v(i, 3), m), i * STRIDE + 9);
  }
  return { data, tube };
});

/** Reads the track at u (0 to 1, wrapping) into `out`. */
export function sample(data: Float32Array, u: number, out: Float32Array) {
  const x = (u - Math.floor(u)) * SAMPLES, i = Math.floor(x) % SAMPLES, f = x - Math.floor(x), a = i * STRIDE, b = ((i + 1) % SAMPLES) * STRIDE;
  for (let k = 0; k < STRIDE; k++) out[k] = data[a + k] + (data[b + k] - data[a + k]) * f;
}
