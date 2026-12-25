"use client";
import Link from "next/link";
import { useRef, useState } from "react";
import { Button } from "./client";
import { Icon } from "./icon";
import { Photo, type PhotoName } from "./photo";
import { cx, LinkButton, Mark } from "./ui";

const PICS: { name: PhotoName; at: string }[] = [{ name: "register", at: "40% 22%" }, { name: "pair", at: "50% 40%" }, { name: "hands", at: "45% 50%" }];
const chip = "flex w-fit animate-rise items-center gap-2 rounded-xl px-3.5 py-2.5 text-[0.93rem] font-semibold shadow-lg", paper = "bg-white text-[#101b32]";
/** Real people, with the step acted out on top. Nothing here says a person shown did anything wrong. */
const Scene = ({ step }: { step: number }) => (
  <div key={step} className="relative">
    <Photo {...PICS[step]} closing="load" eager sizes="(min-width: 448px) 26rem, 92vw" className="h-[19rem] rounded-3xl" />
    <div aria-hidden className="absolute inset-x-4 -bottom-4 grid gap-2">
      {step === 0 && <p className={cx(chip, paper, "[animation-delay:0.85s]")}><Mark size={20} animate className="[--c-ink:#101b32]" /><span className="ref">IDT-8K42-M91X</span></p>}
      {step === 1 && <><p className={cx(chip, paper, "[animation-delay:0.85s]")}><Icon name="circle-check" size={18} />No matching report</p><p className={cx(chip, paper, "ml-auto [animation-delay:1.05s]")}><Icon name="circle-dashed" size={18} />Ownership unverified</p></>}
      {step === 2 && <><p className={cx(chip, paper, "rounded-bl-sm [animation-delay:0.85s]")}>I found your laptop</p><p className={cx(chip, "ml-auto rounded-br-sm bg-[#2563eb] text-white [animation-delay:1.05s]")}>Thank you so much!</p></>}
    </div>
  </div>
);
const STEPS = [
  { title: "Register your assets", text: "Give each device a digital identity with its IMEI, serial number, or photos. No receipt needed to start." },
  { title: "Check before you buy", text: "Look up a used device in seconds and see whether it has been reported lost or stolen." },
  { title: "Protect against theft and loss", text: "Report a missing device, and let whoever finds it reach you without seeing your details." },
];

export function Onboarding() {
  const [i, set] = useState(0), last = i === STEPS.length - 1, x = useRef<number | null>(null), s = STEPS[i];
  return (
    <div className="flex flex-1 flex-col" onTouchStart={(e) => { x.current = e.touches[0].clientX; }} onTouchEnd={(e) => { const d = e.changedTouches[0].clientX - (x.current ?? 0); if (Math.abs(d) > 60) set((n) => Math.min(STEPS.length - 1, Math.max(0, n + (d < 0 ? 1 : -1)))); }}>
      <Scene step={i} />
      <div key={i} aria-live="polite" className="mt-11 min-h-36 animate-page"><p className="text-sm font-semibold text-muted">{i + 1} of {STEPS.length}</p><h1 className="mt-1 text-3xl font-extrabold">{s.title}</h1><p className="mt-2.5 text-lg text-muted">{s.text}</p></div>
      <div className="mt-6 mb-7 flex gap-2" role="group" aria-label="Steps">{STEPS.map((t, n) => <button key={t.title} type="button" aria-label={`Step ${n + 1}: ${t.title}`} aria-current={n === i ? "step" : undefined} onClick={() => set(n)} className="py-3"><span className={cx("block h-1.5 rounded-full transition-all", n === i ? "w-9 bg-blue" : "w-4 bg-line-strong")} /></button>)}</div>
      <div className="mt-auto grid gap-2">{last ? <LinkButton href="/signup">Create an account</LinkButton> : <Button onClick={() => set(i + 1)}>Continue</Button>}{last ? <LinkButton href="/signin" variant="ghost">I already have an account</LinkButton> : <LinkButton href="/signup" variant="ghost">Skip</LinkButton>}</div>
      <p className="mt-4 text-center text-sm text-muted">Only want to check a device? <Link href="/verify" className="link">No account needed</Link></p>
    </div>
  );
}
