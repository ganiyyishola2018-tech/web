import type { CSSProperties } from "react";
import { IMAGES, TRACKLIST, TRACKS } from "../content";
import { useInView } from "../lib/useInView";
import type { Player } from "../lib/usePlayer";
import s from "./Tracklist.module.css";

const VISIBLE = 0.5;
const HEADER_DELAY = 0.08;
const ROW_DELAY = 0.16;
const ROW_STEP = 0.085;
const BOTTOM_DELAY = 1.5;

const delay = (seconds: number) => ({ "--delay": `${seconds.toFixed(3)}s` }) as CSSProperties;
const clock = (seconds: number) => {
  const whole = Math.max(0, Math.ceil(seconds));
  return `${String(Math.floor(whole / 60)).padStart(2, "0")}:${String(whole % 60).padStart(2, "0")}`;
};

export function Tracklist({ player }: { player: Player }) {
  const [section, inView] = useInView<HTMLElement>(VISIBLE);

  return (
    <section ref={section} className={s.tracklist} aria-label="Tracklist" data-in={inView || undefined}>
      <div className={s.sunset} />
      <div className={`frame ${s.frame}`}>
        <div className={s.reveal} style={delay(0)}>
          <span className={`trim ${s.kicker}`}>{TRACKLIST.title}</span>
        </div>
        <div className={s.table} role="table" aria-label="Tracks">
          <div className={`${s.header} ${s.reveal}`} role="row" style={delay(HEADER_DELAY)}>
            <span role="columnheader" className={s.headNumber}><span className="trim">#</span></span>
            <span role="columnheader" className={s.headTitle}><span className="trim">Track name</span></span>
            <span role="columnheader" className={s.headExcerpt}><span className="trim">Example</span></span>
            <span role="columnheader" className={s.headDuration}><span className="trim">Duration</span></span>
          </div>
          {TRACKS.map((track, i) => {
            const playing = player.id === i;
            return (
              <div
                key={track.title}
                role="row"
                className={`${s.row} ${s.reveal}`}
                data-playing={playing || undefined}
                style={{ ...delay(ROW_DELAY + i * ROW_STEP), "--progress": `${playing ? player.progress * 100 : 0}%` } as CSSProperties}
              >
                <span role="cell" className={s.number}><span className="trim">{String(i + 1).padStart(2, "0")}</span></span>
                <span role="cell" className={s.control}>
                  <button
                    type="button"
                    className={s.button}
                    aria-label={`${playing ? "Pause" : "Play"} the excerpt of ${track.title}`}
                    onClick={() => player.toggle(i)}
                  >
                    {playing ? <span className={s.pause}><span /><span /></span> : <img src={IMAGES.play} alt="" />}
                  </button>
                </span>
                <span role="cell" className={s.title}><span className="trim">{track.title}</span></span>
                <span role="cell" className={s.excerpt}>
                  <span className="trim">{clock(playing ? player.remaining : track.excerpt)}</span>
                </span>
                <span role="cell" className={s.duration}><span className="trim">{track.duration}</span></span>
                <span className={s.fill} aria-hidden="true" />
              </div>
            );
          })}
        </div>
        <div className={`${s.bottom} ${s.reveal}`} style={delay(BOTTOM_DELAY)}>
          <span className="trim">{TRACKLIST.live}</span>
          <a className={`pill ${s.cta}`} href="#tour"><span className="trim">{TRACKLIST.cta}</span></a>
        </div>
      </div>
    </section>
  );
}
