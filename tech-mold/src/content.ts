// Every word on the page. To show a contact button, put your address in `email`.
export const CONTENT = {
  title: { line1: "Ideas, cast", line2: "in living code." },
  nav: [
    { label: "What we build", href: "#build" },
    { label: "How we work", href: "#process" },
  ],
  lede: "Tech Mold is a technology studio. We build software, apps and digital products, for clients and under our own name.",
  meta: { studio: "• Technology studio.", shape: "• Mold ", year: " — 2026." }, // the number between them counts the shapes
  gauge: "Cells lit",
  copy: "Every product starts loose, finds its form and holds it. Press the ∞ button to watch it happen.",
  cta: { label: "See what we build", href: "#build" },
  tools: { burst: "Hold for a burst of colour", burstKey: " (or hold Space)", shape: "Change the shape", shapeKey: " (F)" },
  build: {
    title: ["What we ", "build"],
    items: [
      { name: "Software", text: "Systems that run a business: the parts customers see, and the parts that keep everything working behind them." },
      { name: "Apps", text: "Apps for phones and the web that feel quick, read clearly and make sense the first time." },
      { name: "Digital products", text: "Products taken from a first idea to something people can use, for a client or as our own." },
    ],
  },
  process: {
    title: ["From loose idea ", "to solid product"],
    items: [
      { name: "Shape", text: "We agree what it must do, who it is for and what can wait." },
      { name: "Cast", text: "We build it in working pieces, so you can use it long before it is finished." },
      { name: "Set", text: "We test it, launch it and hand it over in good order." },
    ],
  },
  closing: { title: ["Bring the idea. ", "We make the mold."], email: "", button: "Start a project" },
};
