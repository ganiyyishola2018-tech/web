import { useRef } from 'react'
import { featured as c } from '../content'
import { canHover, prefersCalm } from '../lib/motion'
import { useScene, type Playing } from '../lib/usePlayer'
import { useFollow } from '../lib/useFollow'
import { useInView } from '../lib/useInView'
import { PlayIcon } from './PlayIcon'
import { Wave } from './Wave'
import s from './Featured.module.css'

const TILT = 14 // degrees at the edge of the cover

export function Featured({ playing, toggle }: { playing: Playing | null; toggle: (id: string) => void }) {
  const on = playing?.id === c.id
  const scene = useScene(on ? playing.startedAt : undefined)
  const [view, seen] = useInView<HTMLElement>(0.3)
  const { area, target } = useFollow<HTMLButtonElement, HTMLSpanElement>()
  const cover = useRef<HTMLSpanElement>(null)

  const tilt = (e: React.PointerEvent) => {
    if (!cover.current || !canHover() || prefersCalm()) return
    const r = e.currentTarget.getBoundingClientRect()
    const x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5
    cover.current.style.transform = `rotateY(${x * TILT}deg) rotateX(${-y * TILT}deg)`
  }
  const level = () => { if (cover.current) cover.current.style.transform = '' }

  return (
    <section ref={view} id="featured" className={s.section} data-on={on} data-seen={seen}>
      <Wave on={on} />
      <div className="frame">
        <p className={`trim ${s.label}`}>{c.label}</p>
        <p className={`trim ${s.kind}`}>{c.kind}</p>
        <h2 className={s.title} aria-label={`KOVA: ${c.title.join(' ')}`}>
          {c.title.map((l) => <span key={l} className={s.clip} aria-hidden="true"><span className="trim-display">{l}</span></span>)}
        </h2>
        <div className={s.stage}>
          <button ref={area} type="button" className={s.cover} data-own-cursor aria-pressed={on} aria-label={`${on ? c.stop : c.play}: KOVA`}
            onClick={() => toggle(c.id)} onPointerMove={tilt} onPointerLeave={level}>
            <span ref={cover} className={s.tilt}>
              {c.scenes.map((src, i) => <img key={src} src={src} alt="" loading="lazy" data-show={i === scene} />)}
            </span>
          </button>
        </div>
        {/* outside the blended stage, so the wave cannot cut through the label */}
        <div className={s.overlay} aria-hidden="true">
          <span ref={target} className={s.cursor}><span>{!on && <PlayIcon />}{on ? c.stop : c.play}</span></span>
        </div>
        <ol className={s.captions} aria-label="Scenes">
          {c.captions.map((t, i) => <li key={t} data-now={on && i === scene}><span className="trim">{t}</span></li>)}
        </ol>
        <a className={`pill ${s.link}`} href={c.href} target="_blank" rel="noopener"><span className="trim">View on Behance<span className="sr"> (opens in a new tab)</span></span></a>
      </div>
    </section>
  )
}
