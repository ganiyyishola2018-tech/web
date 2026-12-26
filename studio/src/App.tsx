import { useEffect, useState } from 'react'
import { hero } from './content'
import { usePlayer } from './lib/usePlayer'
import { Hero } from './components/Hero'
import { Statement } from './components/Statement'
import { Featured } from './components/Featured'
import { Work } from './components/Work'
import { Contact } from './components/Contact'
import { Cursor } from './components/Cursor'

const MAX_WAIT_MS = 2500 // show the page anyway if the photo or fonts are slow

export default function App() {
  const { playing, toggle } = usePlayer()
  const [ready, setReady] = useState(false)

  // Hold the opening animation until the hero picture and the fonts are in.
  useEffect(() => {
    let live = true
    const photo = new Image()
    photo.src = window.matchMedia('(min-width: 1024px)').matches ? hero.image : hero.imagePhone
    const timeout = new Promise((r) => setTimeout(r, MAX_WAIT_MS))
    const loaded = Promise.all([photo.decode().catch(() => undefined), document.fonts.ready])
    void Promise.race([loaded, timeout]).then(() => { if (live) setReady(true) })
    return () => { live = false }
  }, [])

  return (
    <main>
      <Hero ready={ready} />
      <Statement />
      <Featured playing={playing} toggle={toggle} />
      <Work playing={playing} toggle={toggle} />
      <Contact />
      <Cursor />
    </main>
  )
}
