// Every word, link and picture on the site lives here.
const img = (name: string) => `${import.meta.env.BASE_URL}img/${name}.webp`
const scenes = (name: string) => [0, 1, 2].map((n) => img(`${name}-${n}`))

export const BEHANCE = 'https://www.behance.net/Tech-mold'
export const EMAIL = import.meta.env.VITE_EMAIL ?? ''
export const WHATSAPP = (import.meta.env.VITE_WHATSAPP ?? '').replace(/\D/g, '')

/** Opens WhatsApp with the message filled in, or email, or Behance, whichever is set up. */
export function enquire(subject: string) {
  const text = `Hi Ganiyy, I'd like to talk about a ${subject} project.`
  if (WHATSAPP) return `https://wa.me/${WHATSAPP}?text=${encodeURIComponent(text)}`
  if (EMAIL) return `mailto:${EMAIL}?subject=${encodeURIComponent(`Project enquiry: ${subject}`)}`
  return BEHANCE
}

export const hero = {
  name: ['Tech', 'Mold'],
  image: img('hero'),
  imagePhone: img('hero-phone'),
  left: 'Brand, web and app design',
  right: '[ Simplifying tech ]',
  notes: [
    'Great design should feel simple.',
    'I turn complicated products into brands, websites and apps people understand on the first look.',
  ],
}

export const menu = [
  { label: 'Studio', href: '#studio' },
  { label: 'Work', href: '#work' },
  { label: 'Contact', href: '#contact' },
]

export const statement = {
  label: '// Behind the work',
  lines: [
    "I'm a UI/UX and graphic",
    'designer focused on building',
    'clean, intuitive brands',
    'and interfaces that solve',
    'real problems.',
  ],
  image: img('mark-photo'),
  note: "I've designed brands and websites as a freelancer and as Brand and Website Designer at Studio Duo.",
  disciplinesLabel: 'What I design',
  disciplines: ['Brands', 'Websites', 'Mobile apps', 'Logos'],
}

export const SCENE_SECONDS = 4

export const featured = {
  id: 'featured',
  label: '// Featured project',
  kind: 'KOVA, fintech brand identity',
  title: ['Move money.', 'Move forward.'],
  play: 'Play the case study',
  stop: 'Stop',
  captions: ['Brand reveal', 'On cards', 'In the app'],
  scenes: scenes('kova-sq'),
  href: 'https://www.behance.net/gallery/254981705/KOVA-Fintech-Brand-Identity',
}

export type Project = { id: string; name: string; kind: string; about: string; scenes: string[]; href: string }

export const projects: Project[] = [
  {
    id: 'kova', name: 'KOVA', kind: 'Brand identity', scenes: scenes('kova'),
    about: 'A fintech brand identity, followed from the logo reveal to cards and the mobile app.',
    href: 'https://www.behance.net/gallery/254981705/KOVA-Fintech-Brand-Identity',
  },
  {
    id: 'finova', name: 'Finova', kind: 'Mobile, UI/UX', scenes: scenes('finova'),
    about: 'A fintech app for checking balances, managing cards and sending money.',
    href: 'https://www.behance.net/gallery/251156521/Finova-Fintech-Mobile-App-UIUX-Design',
  },
  {
    id: 'fitness', name: 'Fitness App', kind: 'Mobile, UI/UX', scenes: scenes('fitness'),
    about: 'A fitness app to pick a workout, train with a timer and track your week.',
    href: 'https://www.behance.net/gallery/248517593/Tech-Mold-Fitness-App',
  },
  {
    id: 'ola', name: 'OLA STREET X', kind: 'Landing page', scenes: scenes('ola'),
    about: 'A landing page that takes visitors from the watch to its features to checkout.',
    href: 'https://www.behance.net/gallery/248364913/OLA-STREET-X-Premium-Wearable-Landing-Page',
  },
  {
    id: 'deobank', name: 'Deobank', kind: 'Landing page', scenes: scenes('deobank'),
    about: 'A landing page that explains decentralized banking, from sending money to opening an account.',
    href: 'https://www.behance.net/gallery/247796347/Mold-Deobank-Landing-Page-Design',
  },
  {
    id: 'techmold', name: 'Tech Mold', kind: 'Brand identity', scenes: scenes('techmold'),
    about: 'The identity for this studio: logo build, four logo versions, color and type.',
    href: 'https://www.behance.net/gallery/255223565/Tech-Mold-Brand-Identity-Visual-System',
  },
  {
    id: 'barbers', name: 'Mold Barbers', kind: 'Logo design', scenes: scenes('barbers'),
    about: 'A logo built on a grid, set as a wordmark and shown on a card and a barber pole.',
    href: 'https://www.behance.net/gallery/255605237/MOLD-BARBERS-Logo-Design-Case-Study',
  },
]

export const contact = {
  title: ['Start a', 'project'],
  intro: "Tell me what you're making, who it's for and when you need it. I'll reply with next steps.",
  status: 'Open to work',
  services: [
    { name: 'Brand identity', subject: 'brand identity', text: 'Logo, color, type and usage rules, as a small system you can apply on your own.', image: img('service-techmold') },
    { name: 'Website design', subject: 'website design', text: 'Responsive sites for founders and small teams, ready for developers.', image: img('service-ola') },
    { name: 'Mobile app UI/UX', subject: 'mobile app', text: 'User flows, wireframes and interfaces for apps that explain themselves.', image: img('service-finova') },
    { name: 'Logo design', subject: 'logo design', text: 'One clear mark, with light and dark versions.', image: img('service-barbers') },
  ],
  footer: '© 2026 Tech Mold. Simplifying tech.',
}
