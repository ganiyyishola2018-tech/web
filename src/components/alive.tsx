"use client";
import { useEffect } from "react";
import { calm } from "./live";

/**
 * What answers the person: things marked data-depth shift as the phone tilts or the pointer moves (the number is how far,
 * in pixels), and the mark closes around every touch. The staff console has neither.
 */
export function Alive() {
  useEffect(() => {
    if (document.documentElement.dataset.theme === "console") return;
    let x = 0, y = 0, tx = 0, ty = 0, frame = 0, rest: [number, number] | null = null;
    const step = () => {
      x += (tx - x) * 0.09; y += (ty - y) * 0.09;
      const still = calm();
      document.querySelectorAll<HTMLElement>("[data-depth]").forEach((e) => { const d = still ? 0 : Number(e.dataset.depth); e.style.translate = d ? `${(x * d).toFixed(2)}px ${(y * d * 0.7).toFixed(2)}px` : ""; });
      frame = !still && Math.abs(tx - x) + Math.abs(ty - y) > 0.004 ? requestAnimationFrame(step) : 0;
    };
    const aim = (a: number, b: number) => { tx = Math.max(-1, Math.min(1, a)); ty = Math.max(-1, Math.min(1, b)); if (!frame && !calm()) frame = requestAnimationFrame(step); };
    // However the phone is held becomes level after a moment, so only a change of angle moves things.
    const tilt = (e: DeviceOrientationEvent) => { if (e.gamma === null || e.beta === null) return; rest ??= [e.gamma, e.beta]; rest[0] += (e.gamma - rest[0]) * 0.015; rest[1] += (e.beta - rest[1]) * 0.015; aim((e.gamma - rest[0]) / 16, (e.beta - rest[1]) / 16); };
    const point = (e: PointerEvent) => { if (e.pointerType === "mouse") aim((e.clientX / innerWidth) * 2 - 1, (e.clientY / innerHeight) * 2 - 1); };
    const press = (e: PointerEvent) => {
      if (calm() || !(e.target as Element).closest?.("a, button, label, summary")) return;
      const s = document.createElement("span"); s.className = "touch"; s.setAttribute("aria-hidden", "true"); s.style.left = `${e.clientX}px`; s.style.top = `${e.clientY}px`; s.append(document.createElement("i"), document.createElement("i"));
      s.addEventListener("animationend", (a) => { if (a.target === s) s.remove(); }); ((e.target as Element).closest("dialog") ?? document.body).append(s);
    };
    addEventListener("deviceorientation", tilt); addEventListener("pointermove", point, { passive: true }); addEventListener("pointerdown", press, { passive: true });
    return () => { cancelAnimationFrame(frame); removeEventListener("deviceorientation", tilt); removeEventListener("pointermove", point); removeEventListener("pointerdown", press); };
  }, []);
  return null;
}
