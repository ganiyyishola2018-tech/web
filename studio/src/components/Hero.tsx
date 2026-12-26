import { useEffect, useRef, useState } from 'react'
import { hero } from '../content'
import { prefersCalm } from '../lib/motion'
import { HeroRipple } from './HeroRipple'
import { Nav } from './Nav'
import { Menu } from './Menu'
import s from './Hero.module.css'

const SCROLL_SCALE = 0.16 // extra zoom of the picture by the time the hero has scrolled away
const SCROLL_LIFT = 0.07 // how far it rises over the same scroll, as a share of its height
const LETTER_STAGGER = 75 // ms

export function Hero({ ready }: { ready: boolean }) {
  const [open, setOpen] = useState(false)
  const section = useRef<HTMLElement>(null)
  const media = useRef<HTMLDivElement>(null)
  const photo = useRef<HTMLImageElement>(null)

  useEffect(() => {
    if (prefersCalm()) return
    let raf = 0
    const paint = () => {
      raf = 0
      const y = Math.min(window.scrollY, window.innerHeight)
      if (media.current) media.current.style.transform = `translate3d(0,${-y * SCROLL_LIFT}px,0) scale(${1 + (y / window.innerHeight) * SCROLL_SCALE})`
    }
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(paint) }
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => { window.removeEventListener('scroll', onScroll); cancelAnimationFrame(raf) }
  }, [])

  return (
    <section id="top" ref={section} className={s.hero} data-ready={ready}>
      <div ref={media} className={s.media}>
        <picture>
          <source media="(max-width: 1023.98px)" srcSet={hero.imagePhone} />
          <img ref={photo} src={hero.image} alt="The Tech Mold TM mark as a glossy green sculpture under a spotlight" />
        </picture>
        <HeroRipple ready={ready} area={section} photo={photo} />
      </div>
      <div className={s.shade} />
      <Menu open={open} close={() => setOpen(false)} />
      <div className="frame">
        <Nav open={open} toggle={() => setOpen((o) => !o)} />
        <h1 className={s.name} aria-label={hero.name.join(' ')}>
          {hero.name.map((word, w) => (
            <span key={word} className={`trim-display ${s.word}`} aria-hidden="true">
              {[...word].map((ch, i) => (
                <span key={i} style={{ transitionDelay: `${(w * hero.name[0].length + i) * LETTER_STAGGER}ms` }}>{ch}</span>
              ))}
            </span>
          ))}
        </h1>
        <div className={s.sub}>
          <p className="trim">{hero.left}</p>
          <p className="trim">{hero.right}</p>
        </div>
        <ul className={s.notes}>{hero.notes.map((n) => <li key={n}>{n}</li>)}</ul>
        <a className={`pill ${s.cta}`} href="#work"><span className="trim">See the work</span></a>
      </div>
    </section>
  )
}
