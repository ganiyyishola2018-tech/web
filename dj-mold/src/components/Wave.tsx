import { useEffect, useRef } from "react";
import s from "./Wave.module.css";

const PATTERN = [16, 34, 54, 16, 28, 20, 46, 28, 16, 12, 26, 38, 12, 22, 16, 34, 22, 14, 12, 28, 46, 14, 26, 16, 38,
  26, 14, 8, 18, 28, 8, 16, 10, 26, 16, 8, 14, 28, 46, 14]; // design px
const PITCH = 8;
const BAR = 2;
const OFFSET = 4;
const MIN_HEIGHT = 4;
const MAX_DPR = 2;

export function Wave({ playing }: { playing: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const probe = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const element = canvas.current;
    const context = element?.getContext("2d");
    if (!playing || !element || !context || !probe.current) return;
    const ruler = probe.current;
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const start = performance.now();
    let frame = 0;
    const draw = () => {
      const unit = ruler.getBoundingClientRect().width / 100;
      const w = element.clientWidth;
      const h = element.clientHeight;
      const dpr = Math.min(devicePixelRatio, MAX_DPR);
      const width = Math.round(w * dpr);
      const height = Math.round(h * dpr);
      if (element.width !== width || element.height !== height) {
        element.width = width;
        element.height = height;
      }
      context.setTransform(dpr, 0, 0, dpr, 0, 0);
      context.clearRect(0, 0, w, h);
      context.fillStyle = "#fff";
      const t = still ? 0 : (performance.now() - start) / 1000;
      const reach = Math.ceil(w / 2 / (PITCH * unit)) + 1;
      for (let k = -reach; k <= reach; k++) {
        const base = PATTERN[((k % PATTERN.length) + PATTERN.length) % PATTERN.length];
        const pulse = 0.5 + 0.5 * Math.sin(t * 6.1 + k * 0.47);
        const swell = 0.5 + 0.5 * Math.sin(t * 2.3 - k * 0.11);
        const bar = Math.max(MIN_HEIGHT, base * (0.25 + 0.75 * (0.6 * pulse + 0.4 * swell))) * unit;
        context.fillRect(w / 2 + (OFFSET + k * PITCH - BAR / 2) * unit, (h - bar) / 2, BAR * unit, bar);
      }
      frame = requestAnimationFrame(draw);
    };
    draw();
    return () => cancelAnimationFrame(frame);
  }, [playing]);

  return (
    <>
      <canvas ref={canvas} className={s.wave} data-playing={playing || undefined} aria-hidden="true" />
      <div ref={probe} className={s.probe} aria-hidden="true" />
    </>
  );
}
