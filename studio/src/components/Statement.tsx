import { statement as c } from '../content'
import { useFollow } from '../lib/useFollow'
import { useInView } from '../lib/useInView'
import s from './Statement.module.css'

const LINE_STAGGER = 90 // ms

export function Statement() {
  const [text, seen] = useInView<HTMLHeadingElement>(0.3)
  const { area, target } = useFollow<HTMLDivElement, HTMLImageElement>()
  return (
    <section id="studio" className={s.section}>
      <div className="frame">
        <p className={`trim ${s.label}`}>{c.label}</p>
        <div ref={area} className={s.block}>
          <h2 ref={text} className={s.text} data-seen={seen} aria-label={c.lines.join(' ')}>
            {c.lines.map((line, i) => (
              <span key={line} className={s.clip} aria-hidden="true">
                <span className={`trim-display ${s.line}`} style={{ transitionDelay: `${i * LINE_STAGGER}ms` }}>{line} </span>
              </span>
            ))}
          </h2>
          <img ref={target} className={s.photo} src={c.image} alt="" loading="lazy" />
        </div>
        <p className={s.note}>{c.note}</p>
        <div className={s.disciplines}>
          <p className="trim">{c.disciplinesLabel}</p>
          <ul>{c.disciplines.map((d) => <li key={d}><span className="trim">{d}</span></li>)}</ul>
        </div>
      </div>
    </section>
  )
}
