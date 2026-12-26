# Tech Mold studio site

A five-screen scrolling site (Vite, React, TypeScript, plain CSS). It is separate from the IDENTRA app in the rest of this repository.

    cd studio
    npm install
    cp .env.example .env.local   # then add your email and WhatsApp number
    npm run dev

`npm run build` writes the finished site to `dist/`, which any static host can serve.

- All words, links and projects: `src/content.ts`
- Colors, fonts and scale: `src/styles/tokens.css`
- Pictures: `public/img` (each project has three scenes, `name-0` to `name-2`)
- Email and WhatsApp come from `VITE_EMAIL` and `VITE_WHATSAPP` at build time. Without them the enquiry buttons open Behance.
