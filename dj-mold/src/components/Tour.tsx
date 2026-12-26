import { memo, type CSSProperties } from "react";
import { TOUR } from "../content";
import { useInView } from "../lib/useInView";
import { Letters } from "./Letters";
import s from "./Tour.module.css";

const VISIBLE = 0.5;
const LETTER_STEP = 0.05;
const KICKER_DELAY = 0.08;
const HEADER_DELAY = 0.1;
const ROW_DELAY = 0.16;
const ROW_STEP = 0.085;
const FOOTER_DELAY = 1.2;

const delay = (seconds: number) => ({ "--delay": `${seconds.toFixed(3)}s` }) as CSSProperties;

export const Tour = memo(function Tour() {
  const [section, inView] = useInView<HTMLElement>(VISIBLE);
  const [season, tour] = TOUR.title;

  return (
    <section id="tour" ref={section} className={s.tour} data-in={inView || undefined}>
      <div className={`frame ${s.frame}`}>
        <h2 className={`trim-display ${s.title}`} aria-label={season + tour}>
          <span><Letters text={season} step={LETTER_STEP} className={s.letter} /></span>
          <span className={s.accent}>
            <Letters text={tour} from={season.length * LETTER_STEP} step={LETTER_STEP} className={s.letter} />
          </span>
        </h2>
        <div className={`${s.kicker} ${s.reveal}`} style={delay(KICKER_DELAY)}><span className="trim">{TOUR.kicker}</span></div>
        <div className={s.table} role="table" aria-label="Tour dates">
          <div className={`${s.row} ${s.header} ${s.reveal}`} role="row" style={delay(HEADER_DELAY)}>
            {TOUR.columns.map((column) => (
              <span key={column} role="columnheader"><span className="trim">{column}</span></span>
            ))}
          </div>
          {TOUR.dates.map((show, i) => (
            <div key={show.date} className={`${s.item} ${s.reveal}`} style={delay(ROW_DELAY + i * ROW_STEP)}>
              <div className={`${s.row} ${s.show}`} role="row" data-sold-out={show.soldOut || undefined}>
                <span role="cell" className={s.date}><span className="trim">{show.date}</span></span>
                <span role="cell"><span className="trim">{show.city}</span></span>
                <span role="cell"><span className="trim">{show.venue}</span></span>
                <span role="cell" className={s.availability}><span className="trim">{show.soldOut ? "SOLD OUT" : "Available"}</span></span>
                <span role="cell" className={s.registration}>
                  <button type="button" className={show.soldOut ? s.soldOut : s.ticket} disabled={show.soldOut}>
                    <span className="trim">{show.soldOut ? "Sold Out" : "Get Ticket"}</span>
                  </button>
                </span>
              </div>
              <img className={s.photo} src={show.photo} alt="" loading="lazy" />
            </div>
          ))}
        </div>
        <footer className={`${s.footer} ${s.reveal}`} style={delay(FOOTER_DELAY)}>
          {TOUR.footer.map((line) => <span key={line} className="trim">{line}</span>)}
        </footer>
      </div>
    </section>
  );
});
