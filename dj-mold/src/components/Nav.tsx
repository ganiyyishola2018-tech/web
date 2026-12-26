import { useEffect, useState } from "react";
import { HERO } from "../content";
import s from "./Nav.module.css";

const BARS = [4, 8, 13, 4, 7, 5, 11, 7, 4];

function read() {
  const now = new Date();
  const hours = -now.getTimezoneOffset() / 60;
  const offset = Number.isInteger(hours) ? String(Math.abs(hours)) : Math.abs(hours).toFixed(1);
  return {
    zone: `GMT${hours < 0 ? "−" : "+"}${offset} // LOCAL`,
    time: now.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false }),
  };
}

type Props = { menuOpen: boolean; onToggleMenu: () => void };

export function Nav({ menuOpen, onToggleMenu }: Props) {
  const [clock, setClock] = useState(read);
  useEffect(() => {
    const timer = setInterval(() => setClock(read()), 1000);
    return () => clearInterval(timer);
  }, []);

  return (
    <nav className={s.nav} aria-label="Main">
      <div className={s.clock}>
        <span className={`trim ${s.zone}`}>{clock.zone}</span>
        <span className={`trim ${s.time}`}>{clock.time}</span>
      </div>
      <button type="button" className={s.menu} aria-expanded={menuOpen} aria-controls="menu" onClick={onToggleMenu}>
        <span className={s.icon} aria-hidden="true">
          {BARS.map((height, i) => (
            <span key={i} style={{ height: `calc(${menuOpen ? 4 : height} * var(--u))` }} />
          ))}
        </span>
        <span className={`trim ${s.label}`}>Menu</span>
      </button>
      <a className="pill" href="#tour">
        <span className="trim">{HERO.tickets}</span>
      </a>
    </nav>
  );
}
