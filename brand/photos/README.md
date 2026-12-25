# Photos

Real photographs used in the app. `npm run photos:build` turns each `.jpg` here into small WebP files in `public/photos` and records them in `src/lib/photos.json`.

**To replace one:** save the new picture here under the same name, then run `npm run photos:build`. Change its description in `src/components/photo.tsx` if it shows something different.

**Layers:** `layers/` holds a cut-out mask of the person and a background with them painted out, so the two can move apart. If you replace a photo that has layers, delete its two files there or make new ones. Without them the whole photo moves together, which also works. The current masks were made with rembg and the BiRefNet model (MIT).

**Before a commercial launch:** these come from Pexels, which allows free use without credit. It also says commercial use may need consent from the people shown. Replace them with photos that have signed model releases, either your own or from a paid library.

Rules for choosing and placing them: never put a recognisable person beside a claim of theft, and never present them as customers.

| File | Shows | Source |
|---|---|---|
| `pair.jpg` | Two men look at a phone together, Kano | https://www.pexels.com/photo/8410115/ |
| `register.jpg` | A man in a kente cap with his phone | https://www.pexels.com/photo/33836443/ |
| `look.jpg` | A woman looks at her phone | https://www.pexels.com/photo/31826822/ |
| `thanks.jpg` | A man with his phone, hand on his chest | https://www.pexels.com/photo/31515113/ |
| `handover.jpg` | Two men sit side by side | https://www.pexels.com/photo/37368573/ |
| `hands.jpg` | Hands hold a phone | https://www.pexels.com/photo/9970966/ |
| `hold.jpg` | Hands hold a phone, wider crop with room above | https://www.pexels.com/photo/9970966/ |
| `home.jpg` | A man in blue checks his phone at night | https://www.pexels.com/photo/33129073/ |
| `start.jpg` | A man in blue with a phone on a stand | https://www.pexels.com/photo/39643111/ |
| `laptop.jpg` | A person with a laptop on a square | https://www.pexels.com/photo/4860600/ |
