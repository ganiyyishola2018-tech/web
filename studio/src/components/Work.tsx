import { useCallback, useRef } from 'react'
import { projects, type Project } from '../content'
import { DURATION, useScene, type Playing } from '../lib/usePlayer'
import { useFollow } from '../lib/useFollow'
import { PlayIcon } from './PlayIcon'
import s from './Work.module.css'

const clock = (left: number) => `0:${String(Math.ceil(left)).padStart(2, '0')}`

function Scenes({ project, scene }: { project: Project; scene: number }) {
  return project.scenes.map((src, i) => <img key={src} src={src} alt="" data-show={i === scene} />)
}

function Row({ project, index, startedAt, toggle }: {
  project: Project; index: number; startedAt?: number; toggle: (id: string) => void
}) {
  const fill = useRef<HTMLSpanElement>(null)
  const time = useRef<HTMLSpanElement>(null)
  const on = startedAt !== undefined
  const paint = useCallback((sec: number) => {
    if (fill.current) fill.current.style.transform = `scaleX(${sec / DURATION})`
    if (time.current) time.current.textContent = clock(DURATION - sec)
  }, [])
  const scene = useScene(startedAt, paint)
  return (
    <li className={s.item} data-on={on}>
      <div className={s.row}>
        <span className={`trim ${s.number}`} aria-hidden="true">{String(index + 1).padStart(2, '0')}</span>
        <button type="button" className={s.play} aria-pressed={on} onClick={() => toggle(project.id)}>
          <span className="sr">{on ? 'Stop' : 'Play'} </span>
          <PlayIcon /><span className={`trim-display ${s.name}`}>{project.name}</span>
        </button>
        <span className={`trim ${s.kind}`}>{project.kind}</span>
        <span ref={time} className={`trim ${s.time}`} aria-hidden="true">{clock(DURATION)}</span>
        <a className={s.link} href={project.href} target="_blank" rel="noopener">
          <span className="trim">Case study<span className="sr"> for {project.name} (opens in a new tab)</span></span>
        </a>
        <span ref={fill} className={s.fill} />
      </div>
      <div className={s.drawer} aria-hidden={!on}>
        <div><div className={s.inline}>{on && <Scenes project={project} scene={scene} />}</div><p>{project.about}</p></div>
      </div>
    </li>
  )
}

export function Work({ playing, toggle }: { playing: Playing | null; toggle: (id: string) => void }) {
  const { area, target } = useFollow<HTMLOListElement, HTMLLIElement>()
  const shown = projects.find((p) => p.id === playing?.id)
  const scene = useScene(shown && playing ? playing.startedAt : undefined)
  return (
    <section id="work" className={s.section}>
      <div className={`frame ${s.frame}`}>
        <header className={s.head}>
          <h2 className="trim">// Selected work</h2>
          <p className="trim">Play a project to walk through it</p>
        </header>
        <ol ref={area} className={s.list}>
          {projects.map((p, i) => <Row key={p.id} index={i} project={p} startedAt={playing?.id === p.id ? playing.startedAt : undefined} toggle={toggle} />)}
          <li ref={target} className={s.preview} data-show={!!shown} aria-hidden="true">{shown && <Scenes project={shown} scene={scene} />}</li>
        </ol>
      </div>
    </section>
  )
}
