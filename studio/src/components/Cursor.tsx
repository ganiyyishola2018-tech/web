import { useEffect, useRef } from 'react'
import { canHover } from '../lib/motion'
import s from './Cursor.module.css'

const EASE = 0.2 // share of the remaining distance covered each frame

/** The small round disc that trails the mouse. It steps aside where an element shows its own cursor. */
export function Cursor() {
  const dot = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = dot.current
    if (!el || !canHover()) return
    let x = 0, y = 0, tx = 0, ty = 0, raf = 0, shown = false
    const step = () => {
      x += (tx - x) * EASE; y += (ty - y) * EASE
      el.style.transform = `translate3d(${x}px,${y}px,0) translate(-50%,-50%)`
      raf = Math.abs(tx - x) + Math.abs(ty - y) > 0.1 ? requestAnimationFrame(step) : 0
    }
    const move = (e: PointerEvent) => {
      tx = e.clientX; ty = e.clientY
      if (!shown) { x = tx; y = ty; shown = true }
      el.dataset.show = String(!(e.target instanceof Element && e.target.closest('[data-own-cursor]')))
      if (!raf) raf = requestAnimationFrame(step)
    }
    const leave = () => { el.dataset.show = 'false'; shown = false }
    window.addEventListener('pointermove', move)
    document.documentElement.addEventListener('pointerleave', leave)
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('pointermove', move)
      document.documentElement.removeEventListener('pointerleave', leave)
    }
  }, [])
  return <div ref={dot} className={s.cursor} aria-hidden="true"><i /></div>
}
