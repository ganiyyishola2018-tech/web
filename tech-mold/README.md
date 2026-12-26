# Tech Mold

The Tech Mold website. It is separate from IDENTRA, the app in the rest of this repository: nothing here imports from it, and this folder can move to its own repository as it is.

```bash
npm install
npm run dev      # http://localhost:5611
npm run build    # static files in dist/, for any web host
```

- **Words:** all in `src/content.ts`. Put an address in `closing.email` to show the contact button.
- **Scene:** `src/engine`, plain WebGL2 with no 3D library. 558 cells flow through four shapes. Hold Space, a finger or the sparkle button for a burst of colour, **F** or ∞ for the next shape, **P** to pause.
- With reduced motion the scene runs at 0.35× speed and starts already formed. Without WebGL2 a gradient stays.
- `window.__render(seconds)` in the console draws one exact frame, for making videos.
- Fonts are DM Sans and Instrument Serif, under the licences in `public/fonts`.
