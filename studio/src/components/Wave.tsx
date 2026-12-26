import { useEffect, useRef } from 'react'
import { prefersCalm } from '../lib/motion'
import s from './Featured.module.css'

const PITCH = 14 // u between bars
const BAR = 5 // u
const REST = 5 // u, height of a resting bar
const PEAK = 300 // u, tallest bar
const GAP = [0.383, 0.239] // half the cover's width as a share of the height (desktop, phone): no bars behind it
const RISE = 0.07 // how fast the row wakes up and settles, per frame

/** A row of white bars across the screen. It rests as dots and pulses while a case study plays. */
export function Wave({ on }: { on: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const power = useRef(0)
  useEffect(() => {
    const el = canvas.current, ctx = el?.getContext('2d')
    if (!el || !ctx) return
    let raf = 0
    const draw = () => {
      const dpr = Math.min(window.devicePixelRatio, 2), w = el.clientWidth, h = el.clientHeight, u = h / 900
      if (el.width !== Math.round(w * dpr) || el.height !== Math.round(h * dpr)) { el.width = Math.round(w * dpr); el.height = Math.round(h * dpr) }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.clearRect(0, 0, w, h)
      ctx.fillStyle = '#fff'
      const t = prefersCalm() ? 0 : performance.now() / 1000
      power.current += ((on ? 1 : 0) - power.current) * RISE
      const n = Math.ceil(w / 2 / (PITCH * u))
      const gap = h * GAP[window.innerWidth < 1024 ? 1 : 0]
      for (let i = -n; i <= n; i++) {
        if (Math.abs(i * PITCH * u) < gap) continue
        const a = Math.sin(i * 0.31 + t * 3.1) * Math.sin(i * 0.13 - t * 1.7), b = Math.sin(i * 0.83 + t * 6.3) * 0.35
        const beat = 0.65 + 0.35 * Math.sin(t * 5.2 - Math.abs(i) * 0.12)
        const bar = (REST + PEAK * power.current * Math.min(1, Math.abs(a + b)) * beat) * u
        ctx.fillRect(w / 2 + (i * PITCH - BAR / 2) * u, (h - bar) / 2, BAR * u, bar)
      }
      raf = on || power.current > 0.002 ? requestAnimationFrame(draw) : 0
    }
    draw()
    const ro = new ResizeObserver(() => { if (!raf) draw() })
    ro.observe(el)
    return () => { cancelAnimationFrame(raf); ro.disconnect() }
  }, [on])
  return <canvas ref={canvas} className={s.wave} aria-hidden="true" />
}
