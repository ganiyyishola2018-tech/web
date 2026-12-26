import { useCallback, useEffect, useState } from "react";
import { Cursor } from "./components/Cursor";
import { Hero } from "./components/Hero";
import { Release } from "./components/Release";
import { Statement } from "./components/Statement";
import { Tour } from "./components/Tour";
import { Tracklist } from "./components/Tracklist";
import { IMAGES } from "./content";
import { usePlayer } from "./lib/usePlayer";

const READY_TIMEOUT = 4000;
const FONTS = [
  "semi-condensed 500 1em 'Mona Sans'",
  "semi-condensed 200 1em 'Mona Sans'",
  "semi-condensed 600 1em 'Mona Sans'",
  "400 1em Geist",
  "500 1em Geist",
];

export default function App() {
  const [photo, setPhoto] = useState<string | null>(null);
  const [photoDone, setPhotoDone] = useState(false);
  const [fontsDone, setFontsDone] = useState(false);
  const [timedOut, setTimedOut] = useState(false);
  const player = usePlayer();

  useEffect(() => {
    const abort = new AbortController();
    let blobUrl: string | null = null;
    fetch(IMAGES.hero, { signal: abort.signal })
      .then((response) => {
        if (!response.ok) throw new Error(`Hero photo: HTTP ${response.status}`);
        return response.blob();
      })
      .then((blob) => {
        if (abort.signal.aborted) return;
        blobUrl = URL.createObjectURL(blob);
        setPhoto(blobUrl);
      })
      .catch((error: unknown) => {
        if (abort.signal.aborted) return;
        console.error(error);
        setPhoto(IMAGES.hero);
      });
    return () => {
      abort.abort();
      if (blobUrl) URL.revokeObjectURL(blobUrl);
    };
  }, []);

  useEffect(() => {
    let alive = true;
    const done = () => alive && setFontsDone(true);
    Promise.all(FONTS.map((font) => document.fonts.load(font))).then(done, done);
    const timer = setTimeout(() => setTimedOut(true), READY_TIMEOUT);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, []);

  const onPhotoDone = useCallback(() => setPhotoDone(true), []);

  return (
    <main>
      <Hero photo={photo} ready={(fontsDone && photoDone) || timedOut} onPhotoDone={onPhotoDone} />
      <Statement />
      <Release player={player} />
      <Tracklist player={player} />
      <Tour />
      <Cursor />
    </main>
  );
}
