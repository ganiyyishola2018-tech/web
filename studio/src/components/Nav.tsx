import { useEffect, useState } from 'react'
import s from './Nav.module.css'

const BARS = [4, 8, 13, 4, 7, 5, 11, 7, 4]

const clock = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
function zone() {
  const m = -new Date().getTimezoneOffset(), h = Math.floor(Math.abs(m) / 60), rest = Math.abs(m) % 60
  return `GMT${m < 0 ? '−' : '+'}${h}${rest ? `:${String(rest).padStart(2, '0')}` : ''} // LOCAL`
}

function Clock() {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 1000)
    return () => clearInterval(t)
  }, [])
  return <p className={`trim ${s.clock}`}><span>{zone()}</span> <time>{clock.format(now)}</time></p>
}

export function Nav({ open, toggle }: { open: boolean; toggle: () => void }) {
  return (
    <nav className={s.nav} aria-label="Main">
      <Clock />
      <button type="button" className={s.menu} aria-expanded={open} aria-controls="menu" onClick={toggle}>
        <span className={s.icon} aria-hidden="true">{BARS.map((h, i) => <i key={i} style={{ '--h': open ? 4 : h } as React.CSSProperties} />)}</span>
        <span className="trim">{open ? 'Close' : 'Menu'}</span>
      </button>
      <a className="pill" href="#contact"><span className="trim">Start a project</span></a>
    </nav>
  )
}
