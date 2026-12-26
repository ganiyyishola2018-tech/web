import { useCallback, useEffect, useState } from 'react'
import { SCENE_SECONDS } from '../content'

export type Playing = { id: string; startedAt: number }
export const SCENES = 3
export const DURATION = SCENE_SECONDS * SCENES

/** One silent player for the whole page: starting a project stops whichever one was playing. */
export function usePlayer() {
  const [playing, setPlaying] = useState<Playing | null>(null)
  useEffect(() => {
    if (!playing) return
    const timer = setTimeout(() => setPlaying(null), DURATION * 1000)
    return () => clearTimeout(timer)
  }, [playing])
  const toggle = useCallback(
    (id: string) => setPlaying((p) => (p?.id === id ? null : { id, startedAt: performance.now() })), [])
  return { playing, toggle }
}

/** The scene (0 to 2) showing now. `onFrame` gets the seconds played, every frame, and 0 at the end. */
export function useScene(startedAt: number | undefined, onFrame?: (seconds: number) => void) {
  const [scene, setScene] = useState(0)
  useEffect(() => {
    if (startedAt === undefined) return
    let raf = 0
    const step = () => {
      const s = Math.min((performance.now() - startedAt) / 1000, DURATION)
      onFrame?.(s)
      setScene(Math.min(SCENES - 1, Math.floor(s / SCENE_SECONDS)))
      raf = requestAnimationFrame(step)
    }
    raf = requestAnimationFrame(step)
    return () => { cancelAnimationFrame(raf); setScene(0); onFrame?.(0) }
  }, [startedAt, onFrame])
  return scene
}
