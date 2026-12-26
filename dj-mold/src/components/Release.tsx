import { useRef, type PointerEvent } from "react";
import { IMAGES, RELEASE } from "../content";
import { useInView } from "../lib/useInView";
import type { Player } from "../lib/usePlayer";
import { Letters } from "./Letters";
import s from "./Release.module.css";
import { Wave } from "./Wave";

const VISIBLE = 0.22;
const LETTER_STEP = 0.05;
const TILT_X = -24.2; // deg across the section's height
const TILT_Y = 30.8; // deg across the section's width

export function Release({ player }: { player: Player }) {
  const [section, inView] = useInView<HTMLElement>(VISIBLE);
  const album = useRef<HTMLButtonElement>(null);
  const cursor = useRef<HTMLDivElement>(null);
  const playing = player.id === "album";

  const tilt = (x: number, y: number) => {
    album.current?.style.setProperty("--rx", `${y * TILT_X}deg`);
    album.current?.style.setProperty("--ry", `${x * TILT_Y}deg`);
  };
  const onPointerMove = (event: PointerEvent<HTMLElement>) => {
    if (event.pointerType !== "mouse") return;
    const box = event.currentTarget.getBoundingClientRect();
    const x = event.clientX - box.left;
    const y = event.clientY - box.top;
    tilt(x / box.width - 0.5, y / box.height - 0.5);
    cursor.current?.style.setProperty("--cx", `${x}px`);
    cursor.current?.style.setProperty("--cy", `${y}px`);
  };

  return (
    <section
      id="release"
      ref={section}
      className={s.release}
      data-in={inView || undefined}
      onPointerMove={onPointerMove}
      onPointerLeave={() => tilt(0, 0)}
    >
      <Wave playing={playing} />
      <div className="frame">
        <span className={`trim ${s.kicker}`}>{RELEASE.kicker}</span>
        <span className={`trim ${s.date}`}>{RELEASE.date}</span>
        <h2 className={s.title} aria-label={RELEASE.title.join(" ")}>
          {RELEASE.title.map((word, i) => (
            <span key={word} className={`trim-display ${s.word}`}>
              <Letters text={word} from={i ? RELEASE.title[0].length * LETTER_STEP : 0} step={LETTER_STEP} className={s.letter} />
            </span>
          ))}
          <span className={`trim-display ${s.tag}`} aria-hidden="true">{RELEASE.tag}</span>
        </h2>
        <button
          ref={album}
          type="button"
          className={s.album}
          data-cursor="hide"
          aria-label={playing ? "Pause the main theme" : "Play the main theme"}
          onClick={() => player.toggle("album")}
        >
          <img className={s.cover} src={IMAGES.album} alt="" />
          {playing ? (
            <span className={s.pause}><span /><span /></span>
          ) : (
            <img className={s.play} src={IMAGES.playLarge} alt="" />
          )}
        </button>
        <div className={s.caption}>
          {RELEASE.caption.map((line) => (
            <span key={line} className="trim">{line}</span>
          ))}
        </div>
      </div>
      <div ref={cursor} className={s.cursor} aria-hidden="true">
        {RELEASE.cursor.map((line) => (
          <span key={line} className="trim">{line}</span>
        ))}
      </div>
    </section>
  );
}
