import { useEffect } from 'react'
import { menu } from '../content'
import { Letters } from './Letters'
import s from './Menu.module.css'

export function Menu({ open, close }: { open: boolean; close: () => void }) {
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') close() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, close])
  return (
    <>
      <div className={s.scrim} data-open={open} onClick={close} />
      <div id="menu" className={s.panel} data-open={open} aria-hidden={!open} inert={!open}>
        {menu.map((m) => <a key={m.href} href={m.href} onClick={close}><Letters text={m.label} /></a>)}
      </div>
    </>
  )
}
