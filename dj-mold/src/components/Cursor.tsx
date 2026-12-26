import { useEffect, useRef } from "react";
import s from "./Cursor.module.css";

export function Cursor() {
  const anchor = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const element = anchor.current;
    if (!element) return;
    const show = (visible: boolean) => element.toggleAttribute("data-visible", visible);
    const onMove = (event: PointerEvent) => {
      if (event.pointerType !== "mouse") return;
      element.style.transform = `translate3d(${event.clientX}px, ${event.clientY}px, 0)`;
      show(!(event.target instanceof Element && event.target.closest('[data-cursor="hide"]')));
    };
    const hide = () => show(false);
    addEventListener("pointermove", onMove);
    addEventListener("blur", hide);
    document.documentElement.addEventListener("pointerleave", hide);
    return () => {
      removeEventListener("pointermove", onMove);
      removeEventListener("blur", hide);
      document.documentElement.removeEventListener("pointerleave", hide);
    };
  }, []);

  return <div ref={anchor} className={s.anchor} aria-hidden="true"><div className={s.disc} /></div>;
}
