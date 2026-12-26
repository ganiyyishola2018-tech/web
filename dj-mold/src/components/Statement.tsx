import { Fragment, memo, useEffect, useRef, type CSSProperties } from "react";
import { IMAGES, STATEMENT } from "../content";
import { useInView } from "../lib/useInView";
import s from "./Statement.module.css";

const VISIBLE = 0.2;
const LINE_STEP = 110; // ms
const FOLLOW = 140; // ms time constant
const MAX_DT = 32;
const SETTLED = 0.1; // px

export const Statement = memo(function Statement() {
  const [section, inView] = useInView<HTMLElement>(VISIBLE);
  const block = useRef<HTMLDivElement>(null);
  const photo = useRef<HTMLImageElement>(null);

  useEffect(() => {
    const area = block.current;
    const image = photo.current;
    if (!area || !image) return;
    const target = { x: 0, y: 0 };
    const current = { x: 0, y: 0 };
    let started = false;
    let frame = 0;
    let last = 0;
    const write = () => {
      image.style.setProperty("--fx", `${current.x}px`);
      image.style.setProperty("--fy", `${current.y}px`);
    };
    const tick = () => {
      const now = performance.now();
      const k = 1 - Math.exp(-Math.min(MAX_DT, now - last) / FOLLOW);
      last = now;
      current.x += (target.x - current.x) * k;
      current.y += (target.y - current.y) * k;
      write();
      const moving = Math.hypot(target.x - current.x, target.y - current.y) > SETTLED;
      frame = moving ? requestAnimationFrame(tick) : 0;
    };
    const onMove = (event: PointerEvent) => {
      if (event.pointerType !== "mouse") return;
      const box = area.getBoundingClientRect();
      target.x = event.clientX - box.left;
      target.y = event.clientY - box.top;
      if (!started) {
        started = true;
        Object.assign(current, target);
        write();
      } else if (!frame) {
        last = performance.now();
        frame = requestAnimationFrame(tick);
      }
    };
    area.addEventListener("pointermove", onMove);
    return () => {
      cancelAnimationFrame(frame);
      area.removeEventListener("pointermove", onMove);
    };
  }, []);

  return (
    <section id="statement" ref={section} className={s.statement} data-in={inView || undefined}>
      <div className="frame">
        <span className={`trim ${s.kicker}`}>{STATEMENT.kicker}</span>
        <div ref={block} className={s.block}>
          <p className={s.text} aria-label={STATEMENT.lines.join(" ")}>
            {STATEMENT.lines.map((line, i) => (
              <span key={line} className={s.clip} aria-hidden="true">
                <span className={`trim-display ${s.line}`} style={{ "--delay": `${i * LINE_STEP}ms` } as CSSProperties}>
                  {line}
                </span>{" "}
              </span>
            ))}
          </p>
          <img ref={photo} className={s.photo} src={IMAGES.statement} alt="" />
        </div>
        <p className={`trim ${s.note}`}>
          {STATEMENT.note.map((line, i) => (
            <Fragment key={line}>
              {i > 0 && <br />}
              {line}
            </Fragment>
          ))}
        </p>
        <div className={s.equipment}>
          <span className={`trim ${s.heading}`}>{STATEMENT.equipmentTitle}</span>
          <div className={s.pills}>
            {STATEMENT.equipment.map((item) => (
              <span key={item} className={s.item}>
                <span className="trim">{item}</span>
              </span>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
});
