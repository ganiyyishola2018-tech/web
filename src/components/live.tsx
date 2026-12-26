"use client";
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import PHOTOS from "@/lib/photos.json";
import { ALT, type PhotoName } from "./photo";
import { Rays, Ring } from "./orbit";
import { cx } from "./ui";

/** True when things should keep still: the person said so here, or their phone did and they have not said otherwise. */
export const calm = () => { const m = document.documentElement.dataset.motion; return m === "off" || (m !== "on" && matchMedia("(prefers-reduced-motion: reduce)").matches); };
export function setMotion(on: boolean) { document.documentElement.dataset.motion = on ? "on" : "off"; document.cookie = `motion=${on ? "on" : "off"}; path=/; max-age=31536000; samesite=lax`; }

type Layers = { w: number; h: number; color: string; files: [number, string][]; back?: string; front?: [number, string][] };
const set = (f: [number, string][]) => f.map(([w, n]) => `/photos/${n} ${w}w`).join(", ");
/**
 * A photograph filmed by a slow camera. Where the person was cut out (brand/photos/layers), they and the background
 * move at different depths. Nothing starts until the picture has arrived, so a slow connection does not miss it.
 * `behind` sends devices around the person, or light across the background.
 * `children` move with the person. `curtain` covers the wait with the mark, whose halves then open.
 */
export function LivePhoto({ name, at = "50% 50%", sizes, className, children, curtain, behind, onReady }: { name: PhotoName; at?: string; sizes: string; className?: string; children?: ReactNode; curtain?: boolean; behind?: "ring" | "light"; onReady?: () => void }) {
  const p = (PHOTOS as unknown as Record<PhotoName, Layers>)[name], main = p.front ?? p.files, img = useRef<HTMLImageElement>(null), [ready, setReady] = useState(false);
  useEffect(() => {
    const el = img.current!, go = () => { setReady(true); onReady?.(); };
    if (el.complete) { const f = requestAnimationFrame(go); return () => cancelAnimationFrame(f); }
    el.addEventListener("load", go); const late = setTimeout(go, curtain ? 3500 : 6000); // a photo that never comes must not hold up the rest
    return () => { el.removeEventListener("load", go); clearTimeout(late); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const pos = { objectPosition: at }, fill = "absolute inset-0 size-full object-cover";
  return (
    <div className={cx("live relative overflow-clip", className)} data-ready={ready || undefined} style={{ "--photo": p.color } as CSSProperties}>
      <div className="live-in absolute inset-0">
        {p.back && <div data-depth="-10" className="absolute inset-0"><img src={`/photos/${p.back}`} alt="" decoding="async" fetchPriority="high" className={cx(fill, "live-back")} style={pos} /></div>}
        {p.back && behind === "ring" && <Ring />}{p.back && behind === "light" && <Rays />}
        <div data-depth="9" className="absolute inset-0"><div className={cx("absolute inset-0", p.back ? "live-front" : "live-pan")}>
          <img ref={img} src={`/photos/${main[Math.min(p.front ? 0 : 1, main.length - 1)][1]}`} srcSet={set(main)} sizes={sizes} width={p.w} height={p.h} alt={ALT[name]} fetchPriority="high" decoding="async" className={cx(fill, "photo-whole", p.back && "bg-transparent!")} style={pos} />
          {children}
        </div></div>
        {p.back && behind === "ring" && <Ring front />}
      </div>
      {curtain && <div aria-hidden className="curtain absolute inset-0"><i /><i /><svg viewBox="0 0 64 64" fill="none" className="curtain-mark" stroke="#fff" strokeWidth="6"><path d="M40 6H20A14 14 0 0 0 6 20V40" /><path stroke="#5b8df7" d="M24 58H44A14 14 0 0 0 58 44V24" /><rect x="25" y="25" width="14" height="14" rx="4" fill="#fff" stroke="none" /></svg></div>}
    </div>
  );
}
