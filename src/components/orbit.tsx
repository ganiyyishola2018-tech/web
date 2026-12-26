import type { CSSProperties } from "react";
import { Icon } from "./icon";
import { cx } from "./ui";

/** One turn takes `turn` seconds, starting `from` seconds in. `rest` is where it sits when motion is off: left (-1) or right (1). */
const RIDERS = [{ icon: "smartphone", from: 0, rest: -1 }, { icon: "laptop", from: 3.4, rest: 1 }, { icon: "headphones", from: 6.8, rest: 0 }];
/**
 * A ring closing around a person in two halves, like the mark, with devices travelling along it. Each half is drawn
 * twice, behind the cut-out and in front of it, and a device shows in only one at a time: that is what makes it pass behind.
 */
export const Ring = ({ front }: { front?: boolean }) => (
  <div aria-hidden data-depth={front ? 16 : 8} className={cx("orbit absolute", front ? "orbit-front" : "orbit-back")}>
    <svg viewBox="0 0 200 120" fill="none" preserveAspectRatio="none" className="absolute inset-0 size-full overflow-visible"><path pathLength="1" className="orbit-line" d={front ? "M2 60A98 56 0 0 0 198 60" : "M198 60A98 56 0 0 0 2 60"} /></svg>
    {RIDERS.map((r) => <div key={r.icon} className="orbit-x absolute inset-0" data-rest={r.rest} style={{ "--from": `-${r.from}s`, "--rest": `${r.rest * 49}%` } as CSSProperties}><div className="orbit-y absolute inset-0 grid place-items-center"><span className="orbit-tile grid size-12 place-items-center rounded-2xl bg-white text-[#1d4fd0] shadow-[0_10px_24px_-6px_rgb(10_17_33/0.55)]"><Icon name={r.icon} size={25} /></span></div></div>)}
  </div>
);

/** Pieces of the mark thrown out once, when something was just completed. */
export const Burst = () => <span aria-hidden className="burst pointer-events-none absolute inset-0 z-10 grid place-items-center">{Array.from({ length: 22 }, (_, n) => { const a = (n / 22) * Math.PI * 2 + (n % 3) * 0.2, r = 120 + (n * 47) % 110; return <i key={n} style={{ "--x": `${Math.round(Math.cos(a) * r)}px`, "--y": `${Math.round(Math.sin(a) * r * 0.85 - 40)}px`, "--spin": `${(n % 2 ? 1 : -1) * (180 + (n * 71) % 260)}deg`, "--wait": `${0.75 + (n % 4) * 0.04}s` } as CSSProperties} data-kind={n % 3} />; })}</span>;
/** Light crossing behind people who fill the picture, where a ring would be hidden or cross a face. */
export const Rays = () => <span aria-hidden className="rays absolute inset-0"><i /><i /><i /></span>;
/** For a photo with no cut-out, such as the person's own: light crosses it and the mark's halves frame it, both clear of the face. */
export const Framed = () => <><span aria-hidden className="rays absolute inset-0 opacity-90 mix-blend-soft-light"><i /><i /><i /></span><span aria-hidden data-depth="20" className="framed absolute"><i /><i /></span></>;
/** A signal going out from a phone in a picture. */
export const Waves = ({ className }: { className?: string }) => <span aria-hidden className={cx("waves absolute", className)}><i /><i /><i /></span>;
