import { useEffect, useRef } from 'react'

const EASE = 0.16 // share of the remaining distance covered each frame

/**
 * Makes `target` trail the pointer while it is over `area`, through the CSS variables
 * --fx and --fy (px, relative to the area). The first position is taken at once.
 */
export function useFollow<A extends HTMLElement, T extends HTMLElement>() {
  const area = useRef<A>(null)
  const target = useRef<T>(null)
  useEffect(() => {
    const a = area.current, t = target.current
    if (!a || !t) return
    let x = 0, y = 0, tx = 0, ty = 0, raf = 0
    const put = () => { t.style.setProperty('--fx', `${x}px`); t.style.setProperty('--fy', `${y}px`) }
    const step = () => {
      x += (tx - x) * EASE; y += (ty - y) * EASE
      put()
      raf = Math.abs(tx - x) + Math.abs(ty - y) > 0.2 ? requestAnimationFrame(step) : 0
    }
    const read = (e: PointerEvent) => { const r = a.getBoundingClientRect(); tx = e.clientX - r.left; ty = e.clientY - r.top }
    const enter = (e: PointerEvent) => { read(e); x = tx; y = ty; put() }
    const move = (e: PointerEvent) => { read(e); if (!raf) raf = requestAnimationFrame(step) }
    a.addEventListener('pointerenter', enter)
    a.addEventListener('pointermove', move)
    return () => { a.removeEventListener('pointerenter', enter); a.removeEventListener('pointermove', move); cancelAnimationFrame(raf) }
  }, [])
  return { area, target }
}
