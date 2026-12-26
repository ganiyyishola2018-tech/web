"use client";
import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";
import type { Cells } from "./engine";
import "./hero.css";

/** The front page's opening: full screen, with the cell scene behind it. The words are complete without the scene. */
export function CellHero({ logo, year }: { logo: ReactNode; year: number }) {
  const hero = useRef<HTMLElement>(null), canvas = useRef<HTMLCanvasElement>(null), lit = useRef<HTMLSpanElement>(null), line = useRef<HTMLElement>(null), cells = useRef<Cells | null>(null);
  const [form, setForm] = useState(1), [burst, setBurst] = useState(false), [ready, setReady] = useState(false);
  useEffect(() => {
    let gone = false;
    void import("./engine").then(({ startCells }) => {
      if (gone) return;
      cells.current = startCells(canvas.current!, hero.current!, {
        onLit: (n) => { lit.current!.textContent = `${n}%`; line.current!.style.transform = `scaleX(${n / 100})`; },
        onForm: setForm, onBurst: setBurst,
      });
      setReady(true);
    }).catch(() => {}); // no WebGL2: the gradient stays
    return () => { gone = true; cells.current?.stop(); cells.current = null; };
  }, []);
  const hold = (on: boolean) => cells.current?.burst(on);
  return (
    <section ref={hero} className="cells" data-ready={ready || undefined}>
      <canvas ref={canvas} aria-hidden />
      <header className="cells-top"><Link href="/" aria-label="IDENTRA home">{logo}</Link><nav aria-label="Main"><Link href="/trust" className="cells-link cells-wide">What records mean</Link><Link href="/signin" className="cells-link">Sign in</Link><Link href="/welcome" className="cells-glass">Get started</Link></nav></header>
      <p className="cells-lede">Every device carries a history. Check a used one before you pay for it, and register your own so it can find its way back to you.</p>
      <p className="cells-meta" aria-hidden><span>• Device identity.</span><span>• Record {String(form).padStart(3, "0")} — {year}.</span></p>
      <h1><span>Every asset.</span> <em>One identity.</em></h1>
      <div className="cells-side">
        <p className="cells-gauge" aria-hidden><span>Cells lit</span><i><b ref={line} /></i><span ref={lit}>0%</span></p>
        <p>Blue is a registered device, green a verified owner, red a report. An illustration, not live records.</p>
        <a href="#check" className="cells-link cells-go">Check a device <span aria-hidden>↗</span></a>
      </div>
      {ready && <div className="cells-tools">
        <button type="button" className="cells-round cells-burst" data-on={burst || undefined} aria-label="Hold for a burst of colour" title="Hold for a burst of colour (or hold Space)" onPointerDown={() => hold(true)} onKeyDown={(e) => { if (e.key === " " || e.key === "Enter") { e.preventDefault(); hold(true); } }} onKeyUp={() => hold(false)} onBlur={() => hold(false)}><svg viewBox="0 0 24 24" aria-hidden><path d="M12 3.5c.7 5 3.5 7.8 8.5 8.5-5 .7-7.8 3.5-8.5 8.5-.7-5-3.5-7.8-8.5-8.5 5-.7 7.8-3.5 8.5-8.5Z" /></svg></button>
        <button type="button" className="cells-round" aria-label="Change the shape" title="Change the shape (F)" onClick={() => cells.current?.next()}><svg viewBox="0 0 24 24" aria-hidden><path d="M12 12c-2-2.7-3.5-4-5.4-4a4 4 0 0 0 0 8c1.9 0 3.4-1.3 5.4-4s3.5-4 5.4-4a4 4 0 0 1 0 8c-1.9 0-3.4-1.3-5.4-4Z" /></svg></button>
      </div>}
    </section>
  );
}
