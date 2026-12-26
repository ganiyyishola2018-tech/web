const ASSETS = "https://assets.uberdesigner.ai/dj-zak";

export const IMAGES = {
  hero: `${ASSETS}/hero.webp`,
  statement: `${ASSETS}/statement.webp`,
  album: `${ASSETS}/album.webp`,
  play: `${ASSETS}/play.svg`,
  playLarge: `${ASSETS}/play-lg.svg`,
};

export const ARTIST = { full: "DJ Mold", first: "DJ", last: "Mold" };

export const HERO = {
  left: "Classic deep house musician",
  right: "[ SPEC-01 // DEEP HOUSE ]",
  notes: [
    "• Analog synthetics, vinyl-only recordings,",
    "120BPM systemics.",
    "",
    "• Open booking list // Spring-Summer",
    "Tour '26",
  ],
  cta: "See schedule",
  tickets: "Buy tickets",
};

export const MENU = [
  { label: "Statement", href: "#statement" },
  { label: "Release", href: "#release" },
  { label: "Tour", href: "#tour" },
];

export const STATEMENT = {
  kicker: "// Artist Statement",
  lines: [
    "Rooted in the golden-era deep house",
    "aesthetics of Chicago and Detroit,",
    "DJ Mold crafts stripped-back grooves",
    "utilizing original vintage synthesizers",
    "and analog mixing desks.",
  ],
  note: [
    "Each composition is structured around",
    "raw physical grooves, warm spatial",
    "reverbs, and hypnotic basslines designed",
    "for dark, extended club sets.",
  ],
  equipmentTitle: "EQUIPMENT",
  equipment: ["Drum machine", "Poly synth", "Bass synth"],
};

export const RELEASE = {
  kicker: "// Latest Release & Set Showcase",
  date: "RELEASING MAY '26 // VINYL & DIGITAL",
  title: ["GRIDLOCK", "HYPNOTICS"],
  tag: "[LP]",
  caption: ["Listen to Promotional Mix", "10 Tracks // 66 Mins Running Time"],
  cursor: ["Listen to", "an excerpt"],
};

/** Path to an MP3 in public/, e.g. "/audio/main-theme.mp3". With null the player runs a silent demo. */
export const MAIN_THEME: string | null = null;

export type Track = { title: string; excerpt: number; duration: string; preview: string | null };

export const TRACKS: Track[] = [
  { title: "Midnight Horizon (Original Mix)", excerpt: 32, duration: "07:42", preview: null },
  { title: "Subterranean Cables (Dub)", excerpt: 43, duration: "06:18", preview: null },
  { title: "Detroit Wire (Classic Echo Cut)", excerpt: 40, duration: "08:05", preview: null },
  { title: "Dusty Faders (Studio Jam)", excerpt: 42, duration: "05:51", preview: null },
  { title: "Echoes in the Grid (Live Edit)", excerpt: 41, duration: "07:12", preview: null },
  { title: "Low Frequency Drift (Deep Mix)", excerpt: 41, duration: "08:30", preview: null },
  { title: "Signal Loss (Reprise)", excerpt: 44, duration: "04:22", preview: null },
  { title: "The Last Transmission (Outro)", excerpt: 38, duration: "03:10", preview: null },
  { title: "Resonant Horizon (Extended Mix)", excerpt: 39, duration: "09:44", preview: null },
  { title: "Static Pulse (Bonus Track)", excerpt: 46, duration: "06:00", preview: null },
];

export const TRACKLIST = {
  title: "TRACKLIST",
  live: "HEAR IT LIVE – SUMMER TOUR '26",
  cta: "View Schedule",
};

export const TOUR = {
  title: ["SPRING / SUMMER ", "TOUR '26"],
  kicker: "// TOUR DATES",
  columns: ["DATE", "LOCATION", "VENUE / SYSTEM SETUP", "AVAILABILITY", "REGISTRATION"],
  dates: [
    { date: "12 MAY 2026", city: "London, UK", venue: "Halden Room", soldOut: false, photo: `${ASSETS}/tour-london.webp` },
    { date: "19 MAY 2026", city: "Berlin, DE", venue: "Ostkern (Basement)", soldOut: false, photo: `${ASSETS}/tour-berlin.webp` },
    { date: "05 JUN 2026", city: "Paris, FR", venue: "Salle Orbe", soldOut: false, photo: `${ASSETS}/tour-paris.webp` },
    { date: "12 JUN 2026", city: "Amsterdam, NL", venue: "Kade Vault", soldOut: false, photo: `${ASSETS}/tour-amsterdam.webp` },
    { date: "24 JUN 2026", city: "Chicago, US", venue: "Lowfield", soldOut: false, photo: `${ASSETS}/tour-chicago.webp` },
    { date: "02 JUL 2026", city: "Detroit, US", venue: "Relay Lounge", soldOut: true, photo: `${ASSETS}/tour-detroit.webp` },
  ],
  footer: [
    "* General admission doors open at 22:00. Sound checking starts 2 hours prior.",
    "DOCUMENT SYSTEM WIREFRAME V1.0 // DJ MOLD",
  ],
};
