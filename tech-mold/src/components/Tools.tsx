import { CONTENT } from "../content";
type Props = { bursting: boolean; hold: (on: boolean) => void; next: () => void };

/** The two round glass buttons: hold one for the colour burst, press the other for the next shape. */
export function Tools({ bursting, hold, next }: Props) {
  const t = CONTENT.tools;
  return (
    <div className="tools">
      <button type="button" className="round burst" data-on={bursting || undefined} aria-label={t.burst} title={t.burst + t.burstKey} onPointerDown={() => hold(true)} onBlur={() => hold(false)}
        onKeyDown={(e) => { if (e.key === " " || e.key === "Enter") { e.preventDefault(); hold(true); } }} onKeyUp={() => hold(false)}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.5c.7 5 3.5 7.8 8.5 8.5-5 .7-7.8 3.5-8.5 8.5-.7-5-3.5-7.8-8.5-8.5 5-.7 7.8-3.5 8.5-8.5Z" /></svg>
      </button>
      <button type="button" className="round" aria-label={t.shape} title={t.shape + t.shapeKey} onClick={next}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 12c-2-2.7-3.5-4-5.4-4a4 4 0 0 0 0 8c1.9 0 3.4-1.3 5.4-4s3.5-4 5.4-4a4 4 0 0 1 0 8c-1.9 0-3.4-1.3-5.4-4Z" /></svg>
      </button>
    </div>
  );
}
