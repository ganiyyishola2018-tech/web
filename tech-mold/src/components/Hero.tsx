import { useEffect, useRef, useState } from "react";
import { CONTENT } from "../content";
import { startHero, type Engine } from "../engine/hero";
import { Logo } from "./Logo";
import { Tools } from "./Tools";

/** The full-screen opening, with the scene behind it. The words are complete without the scene. */
export function Hero() {
  const hero = useRef<HTMLElement>(null), canvas = useRef<HTMLCanvasElement>(null), lit = useRef<HTMLSpanElement>(null), line = useRef<HTMLElement>(null), engine = useRef<Engine | null>(null);
  const [shape, setShape] = useState(1), [bursting, setBursting] = useState(false), [scene, setScene] = useState(true), c = CONTENT;
  useEffect(() => {
    try {
      engine.current = startHero(canvas.current!, hero.current!, {
        onLit: (n) => { lit.current!.textContent = `${n}%`; line.current!.style.transform = `scaleX(${n / 100})`; },
        onForm: setShape, onBurst: setBursting, onLost: () => setScene(false),
      });
      // oxlint-disable-next-line react/set-state-in-effect -- only known once the browser has been asked
    } catch { setScene(false); } // no WebGL2: the gradient stays
    return () => { engine.current?.stop(); engine.current = null; };
  }, []);
  return (
    <section ref={hero} id="top" className="hero">
      {scene && <canvas ref={canvas} aria-hidden="true" />}
      <header className="top"><Logo /><nav aria-label="Main">{c.nav.map((n) => <a key={n.href} href={n.href} className="link">{n.label}</a>)}</nav></header>
      <p className="lede">{c.lede}</p>
      <p className="meta" aria-hidden="true"><span>{c.meta.studio}</span><span>{c.meta.shape}{String(shape).padStart(3, "0")}{c.meta.year}</span></p>
      <h1><span>{c.title.line1}</span> <em>{c.title.line2}</em></h1>
      <div className="side">
        {scene && <p className="gauge" aria-hidden="true"><span>{c.gauge}</span><i><b ref={line} /></i><span ref={lit}>0%</span></p>}
        {scene && <p>{c.copy}</p>}
        <a href={c.cta.href} className="link go">{c.cta.label} <span aria-hidden="true">↗</span></a>
      </div>
      {scene && <Tools bursting={bursting} hold={(on) => engine.current?.burst(on)} next={() => engine.current?.next()} />}
    </section>
  );
}
