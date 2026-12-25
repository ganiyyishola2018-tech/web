"use client";
import Link from "next/link";
import { useRef, useState } from "react";
import { Button } from "./client";
import { Icon } from "./icon";
import { cx, LinkButton, Mark } from "./ui";

const Art = ({ step }: { step: number }) => (
  <div key={step} aria-hidden className="relative grid h-72 place-items-center overflow-hidden rounded-3xl bg-plate text-white">
    {step === 0 && <><Mark onDark animate size={176} /><span className="absolute"><Icon name="smartphone" size={30} className="animate-rise text-plate" /></span></>}
    {step === 1 && <div className="grid w-64 gap-2.5"><p className="flex animate-rise items-center gap-3 rounded-2xl bg-white/10 px-4 py-3.5 font-display text-lg font-bold tracking-wider tabular-nums"><Icon name="scan" />35 2099 0017</p><p className="flex animate-rise items-center gap-3 rounded-2xl bg-red-soft px-4 py-3.5 font-semibold text-red-ink [animation-delay:0.35s]"><Icon name="triangle-alert" />Reported stolen</p><p className="flex animate-rise items-center gap-3 rounded-2xl bg-white px-4 py-3.5 font-semibold text-[#101b32] [animation-delay:0.5s]"><Icon name="circle-dashed" />Ownership unverified</p></div>}
    {step === 2 && <div className="grid w-64 gap-2.5"><p className="mr-8 animate-rise rounded-2xl rounded-bl-md bg-white/12 px-4 py-3 [animation-delay:0.1s]">I found a laptop on the 42 bus. Is it yours?</p><p className="ml-10 animate-rise rounded-2xl rounded-br-md bg-[#2563eb] px-4 py-3 [animation-delay:0.45s]">Yes! Thank you so much.</p><p className="mt-1 flex animate-rise items-center gap-2 text-sm text-white/75 [animation-delay:0.8s]"><Icon name="lock" size={16} />Contact details stay hidden</p></div>}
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
      <Art step={i} />
      <div aria-live="polite" className="mt-8 min-h-36"><p className="text-sm font-semibold text-muted">{i + 1} of {STEPS.length}</p><h1 className="mt-1 text-3xl font-extrabold">{s.title}</h1><p className="mt-2.5 text-lg text-muted">{s.text}</p></div>
      <div className="mt-6 mb-7 flex gap-2" role="group" aria-label="Steps">{STEPS.map((t, n) => <button key={t.title} type="button" aria-label={`Step ${n + 1}: ${t.title}`} aria-current={n === i ? "step" : undefined} onClick={() => set(n)} className="py-3"><span className={cx("block h-1.5 rounded-full transition-all", n === i ? "w-9 bg-blue" : "w-4 bg-line-strong")} /></button>)}</div>
      <div className="mt-auto grid gap-2">{last ? <LinkButton href="/signup">Create an account</LinkButton> : <Button onClick={() => set(i + 1)}>Continue</Button>}{last ? <LinkButton href="/signin" variant="ghost">I already have an account</LinkButton> : <LinkButton href="/signup" variant="ghost">Skip</LinkButton>}</div>
      <p className="mt-4 text-center text-sm text-muted">Only want to check a device? <Link href="/verify" className="link">No account needed</Link></p>
    </div>
  );
}
