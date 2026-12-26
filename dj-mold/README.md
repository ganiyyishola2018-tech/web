# DJ Mold

A one-page site for a fictional deep house DJ, with a film of it for a portfolio. Separate from the IDENTRA app in the rest of this repository.

The design, images and copy come from uberdesigner's free "dj zak" template (https://uberdesigner.ai/t/dj-zak); this is a build of its prompt under the name DJ Mold.

```bash
npm install
npm run dev      # http://localhost:5173
npm run build
```

Text, tracks and dates are in `src/content.ts`. There is no music: players run a silent demo until you add MP3 paths there.

## Film it

```bash
npm run build && npx vite preview --port 4173
node video/record.mjs wide video/out/landscape.mp4   # 1920 x 1080
node video/record.mjs tall video/out/vertical.mp4    # 1080 x 1920, the phone layout
```

Needs ffmpeg and Playwright with Chromium. What happens on screen, and when, is in `video/scenes.mjs`.
