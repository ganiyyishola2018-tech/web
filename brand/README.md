# IDENTRA brand

**Every asset. One identity.**

## The mark

Two matching halves close around a core. The halves are the device and its record; the core is the one identity they share. The halves only make sense together, which is the promise of the product.

| File | Use |
|---|---|
| `identra-mark.svg` | On white or Cloud White |
| `identra-mark-on-dark.svg` | On Midnight Navy |
| `identra-mark-mono.svg` | One colour: engraving, stamps, fax |
| `identra-app-icon.svg`, `identra-app-icon-1024.png` | App stores and home screens |

Keep clear space equal to the core square on every side. Smallest size: 16 px on screen, 5 mm in print. Do not rotate the mark, add effects, or separate the halves. The name is always in capitals when it stands beside the mark.

`npm run brand:build` regenerates every file, including the PWA icons, from `src/lib/mark.ts`.

## Colour

| Name | Hex | Means |
|---|---|---|
| Midnight Navy | `#101B32` | Text, identity plates |
| Electric Blue | `#2563EB` | Actions and links |
| Cloud White | `#F8FAFC` | Background |
| Trust Green | `#16A36A` | Verified, recovered |
| Amber | `#D97706` | Lost, disputed, waiting |
| Alert Red | `#DC2626` | Stolen, rejected, destructive actions |

Green, amber and red only ever carry status, always with an icon and a word. Small text uses darker versions of these colours so that it stays readable; they are in `src/app/globals.css`.

"No matching report" is deliberately grey, not green. It is an absence of information, not an approval.

## Type

Manrope for headings and IDs, Inter for everything else. Both are bundled with the app. The public front page is the exception: DM Sans, with Instrument Serif italic for the second half of a headline.

## Voice

Plain and exact. Say what is known, who said it and what it does not prove. Write "reported stolen", never "stolen". Never write that a device is safe, clean or guaranteed.
