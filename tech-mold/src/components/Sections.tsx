import { CONTENT } from "../content";

const Title = ({ words: [plain, italic] }: { words: string[] }) => <h2>{plain}<em>{italic}</em></h2>;

export function Sections() {
  const { build, process, closing } = CONTENT;
  return (
    <>
      <section id="build" className="band"><Title words={build.title} />
        <ul className="rows">{build.items.map((i) => <li key={i.name}><h3>{i.name}</h3><p>{i.text}</p></li>)}</ul></section>
      <section id="process" className="band"><Title words={process.title} />
        <ol className="steps">{process.items.map((i, n) => <li key={i.name}><Mold step={n} /><h3>{i.name}</h3><p>{i.text}</p></li>)}</ol></section>
      <section className="band closing"><Title words={closing.title} />
        {closing.email && <p><a className="glass" href={`mailto:${closing.email}`}>{closing.button}</a><span>{closing.email}</span></p>}</section>
    </>
  );
}

/** One cell going into its mold: loose, filling, set. */
function Mold({ step }: { step: number }) {
  const cells = [[[34, 30, 11], [82, 22, 8], [96, 62, 13], [24, 84, 9], [62, 98, 7]], [[60, 60, 22], [48, 26, 9], [92, 44, 7]], [[60, 60, 34]]][step];
  return (
    <svg viewBox="0 0 120 120" aria-hidden="true" className="mold">
      <path fillRule="evenodd" d="M26 6h68a20 20 0 0 1 20 20v68a20 20 0 0 1-20 20H26A20 20 0 0 1 6 94V26A20 20 0 0 1 26 6Zm34 17a37 37 0 1 0 0 74 37 37 0 0 0 0-74Z" data-step={step} />
      {cells.map(([x, y, r], i) => <g key={i} data-cell={step === 2 ? "set" : i % 3}><circle cx={x} cy={y} r={r} /><circle cx={x} cy={y} r={r * 0.26} /></g>)}
    </svg>
  );
}
