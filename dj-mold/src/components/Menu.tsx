import { useEffect, type CSSProperties } from "react";
import { MENU } from "../content";
import s from "./Menu.module.css";

const ROLL_STEP = 34; // ms per letter

type Props = { open: boolean; onClose: () => void };

export function Menu({ open, onClose }: Props) {
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && onClose();
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, [open, onClose]);

  return (
    <div id="menu" className={s.menu} data-open={open || undefined} aria-hidden={!open} inert={!open}>
      {MENU.map(({ label, href }) => (
        <a key={href} href={href} className={s.link} aria-label={label} onClick={onClose}>
          {[...label].map((letter, i) => (
            <span key={i} className={s.clip} aria-hidden="true">
              <span className={s.track} style={{ "--delay": `${i * ROLL_STEP}ms` } as CSSProperties}>
                <span>{letter}</span>
                <span>{letter}</span>
              </span>
            </span>
          ))}
        </a>
      ))}
    </div>
  );
}
