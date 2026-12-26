import { memo, useCallback, useEffect, useRef, useState, type PointerEvent } from "react";
import { ARTIST, HERO } from "../content";
import s from "./Hero.module.css";
import { HeroRipple } from "./HeroRipple";
import { Letters } from "./Letters";
import { Menu } from "./Menu";
import { Nav } from "./Nav";

const DECODE_TIMEOUT = 1500;
const FIRST_DELAY = 0.38;
const LAST_DELAY = 0.68;
const LETTER_STEP = 0.1;
const SCROLL_SCALE = 0.2;
const SCROLL_SHIFT = -7; // %

type Props = { photo: string | null; ready: boolean; onPhotoDone: () => void };

export const Hero = memo(function Hero({ photo, ready, onPhotoDone }: Props) {
  const section = useRef<HTMLElement>(null);
  const media = useRef<HTMLDivElement>(null);
  const glow = useRef<HTMLDivElement>(null);
  const [image, setImage] = useState<HTMLImageElement | null>(null);
  const [fallback, setFallback] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  const closeMenu = useCallback(() => setMenuOpen(false), []);
  const toggleMenu = useCallback(() => setMenuOpen((open) => !open), []);
  const useFallback = useCallback(() => setFallback(true), []);

  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let frame = 0;
    const update = () => {
      frame = 0;
      if (!section.current || !media.current) return;
      const box = section.current.getBoundingClientRect();
      const p = Math.min(1, Math.max(0, -box.top / box.height));
      media.current.style.setProperty("--scale", String(1 + SCROLL_SCALE * p));
      media.current.style.setProperty("--shift", `${SCROLL_SHIFT * p}%`);
    };
    const request = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    request();
    addEventListener("scroll", request, { passive: true });
    addEventListener("resize", request);
    return () => {
      cancelAnimationFrame(frame);
      removeEventListener("scroll", request);
      removeEventListener("resize", request);
    };
  }, []);

  const onLoad = async (element: HTMLImageElement) => {
    const timeout = new Promise((resolve) => setTimeout(resolve, DECODE_TIMEOUT));
    await Promise.race([element.decode().catch(() => undefined), timeout]);
    setImage(element);
    onPhotoDone();
  };

  const onPointerMove = (event: PointerEvent<HTMLElement>) => {
    if (!fallback || event.pointerType !== "mouse" || !glow.current) return;
    const box = event.currentTarget.getBoundingClientRect();
    glow.current.style.setProperty("--x", `${event.clientX - box.left}px`);
    glow.current.style.setProperty("--y", `${event.clientY - box.top}px`);
  };

  return (
    <section id="top" ref={section} className={s.hero} data-ready={ready || undefined} onPointerMove={onPointerMove}>
      <div ref={media} className={s.media}>
        {photo && (
          <img
            className={s.photo}
            src={photo}
            alt="DJ Mold in headphones, lit by streaks of orange light"
            data-loaded={image ? true : undefined}
            onLoad={(event) => void onLoad(event.currentTarget)}
            onError={onPhotoDone}
          />
        )}
        <HeroRipple section={section} image={image} onUnsupported={useFallback} />
      </div>
      <div className={s.shade} />
      {fallback && <div ref={glow} className={s.glow} />}
      <Menu open={menuOpen} onClose={closeMenu} />
      <div className="frame">
        <div className={s.nav}>
          <Nav menuOpen={menuOpen} onToggleMenu={toggleMenu} />
        </div>
        <h1 className={s.name} aria-label={ARTIST.full}>
          <span className="trim-display">
            <Letters text={ARTIST.first} from={FIRST_DELAY} step={LETTER_STEP} className={s.letter} />
          </span>
          <span className={`trim-display ${s.last}`}>
            <Letters text={ARTIST.last} from={LAST_DELAY} step={LETTER_STEP} className={s.letter} />
          </span>
        </h1>
        <span className={`trim-display ${s.registered}`} aria-hidden="true">®</span>
        <div className={s.subrow}>
          <span className="trim">{HERO.left}</span>
          <span className={`trim ${s.spec}`}>{HERO.right}</span>
        </div>
        <p className={`trim ${s.notes}`}>
          {HERO.notes.map((line, i) => (
            <span key={i}>
              {i > 0 && <br />}
              {line}
            </span>
          ))}
        </p>
        <a className={`pill ${s.cta}`} href="#tour">
          <span className="trim">{HERO.cta}</span>
        </a>
      </div>
    </section>
  );
});
