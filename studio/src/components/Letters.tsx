import s from './Letters.module.css'

const STAGGER = 22 // ms between letters

/** Text whose letters roll up to a second copy of themselves when the closest link is hovered. */
export function Letters({ text }: { text: string }) {
  return (
    <>
      <span className="sr">{text}</span>
      <span className={s.letters} aria-hidden="true">
        {[...text].map((ch, i) => (
          <span key={i} className={s.clip}>
            <span className={s.track} style={{ transitionDelay: `${i * STAGGER}ms` }}><span>{ch}</span><span>{ch}</span></span>
          </span>
        ))}
      </span>
    </>
  )
}
