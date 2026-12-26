import { useCallback, useEffect, useRef, useState } from "react";
import { MAIN_THEME, TRACKS } from "../content";

export type PlayerId = "album" | number;
type State = { id: PlayerId | null; progress: number; remaining: number };
export type Player = State & { toggle: (id: PlayerId) => void };

const STOPPED: State = { id: null, progress: 0, remaining: 0 };

/** One player for the album and the excerpts. Without an audio file it runs a silent demo clock. */
export function usePlayer(): Player {
  const [state, setState] = useState<State>(STOPPED);
  const current = useRef<PlayerId | null>(null);
  const audio = useRef<HTMLAudioElement | null>(null);
  const frame = useRef(0);

  const release = useCallback(() => {
    cancelAnimationFrame(frame.current);
    if (audio.current) {
      audio.current.onended = null;
      audio.current.pause();
      audio.current = null;
    }
    current.current = null;
  }, []);

  const toggle = useCallback(
    (id: PlayerId) => {
      const same = current.current === id;
      release();
      if (same) return setState(STOPPED);

      const track = id === "album" ? null : TRACKS[id];
      const demoLength = track ? track.excerpt : Infinity;
      const source = track ? track.preview : MAIN_THEME;
      const stop = () => {
        release();
        setState(STOPPED);
      };

      current.current = id;
      setState({ id, progress: 0, remaining: demoLength });

      let sound: HTMLAudioElement | null = null;
      if (source) {
        sound = new Audio(source);
        audio.current = sound;
        sound.onended = stop;
        sound.play().catch(() => {
          // Blocked or missing file: carry on silently with the demo clock.
          if (audio.current === sound) audio.current = null;
        });
      }

      const start = performance.now();
      const tick = () => {
        const live = audio.current;
        const length = live && Number.isFinite(live.duration) ? live.duration : demoLength;
        const elapsed = live ? live.currentTime : (performance.now() - start) / 1000;
        if (!live && elapsed >= length) return stop();
        setState({ id, progress: elapsed / length, remaining: length - elapsed });
        frame.current = requestAnimationFrame(tick);
      };
      frame.current = requestAnimationFrame(tick);
    },
    [release],
  );

  useEffect(() => release, [release]);

  return { ...state, toggle };
}
