"use client";
import Link from "next/link";
import { useRef, useState, ViewTransition } from "react";
import { Button } from "./client";
import { Icon } from "./icon";
import { Photo, type PhotoName } from "./photo";
import { cx, LinkButton, Logo, Mark } from "./ui";

/** Real people, with the step acted out on top. Nothing here says a person shown did anything wrong: the step about theft shows only hands. */
const STEPS: { photo: PhotoName; at: string; low: string; title: string; text: string }[] = [
  { photo: "register", at: "38% 10%", low: "bottom-[22%]", title: "Register your assets", text: "Give each device a digital identity with its IMEI, serial number, or photos. No receipt needed to start." },
  { photo: "pair", at: "46% 0%", low: "bottom-[25%]", title: "Check before you buy", text: "Look up a used device in seconds and see whether it has been reported lost or stolen." },
  { photo: "hold", at: "46% 50%", low: "bottom-[52%]", title: "Protect against theft and loss", text: "Report a missing device, and let whoever finds it reach you without seeing your details." },
];
const chip = "flex w-fit items-center gap-2 rounded-2xl px-4 py-3 text-[0.95rem] font-semibold shadow-xl", paper = "bg-white text-[#101b32]";
const CHIPS = [
  [<p key="a" className={cx(chip, paper)}><Mark size={20} className="[--c-blue:#2563eb] [--c-ink:#101b32]" /><span className="ref">IDT-8K42-M91X</span></p>],
  [<p key="a" className={cx(chip, paper)}><Icon name="circle-check" size={18} />No matching report</p>, <p key="b" className={cx(chip, paper)}><Icon name="circle-dashed" size={18} />Ownership unverified</p>],
  [<p key="a" className={cx(chip, paper, "rounded-bl-sm")}>I found your laptop</p>, <p key="b" className={cx(chip, "ml-auto rounded-br-sm bg-[#2563eb] text-white")}>Thank you so much!</p>],
];
const LAST = STEPS.length - 1;

/** Three full-screen photos that follow the finger. */
export function Onboarding() {
  const [i, set] = useState(0), strip = useRef<HTMLDivElement>(null), target = useRef<number | null>(null);
  function to(n: number) {
    const el = strip.current!;
    target.current = n; set(n);
    el.scrollTo({ left: n * el.clientWidth, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }
  function scrolled() {
    const el = strip.current!, at = el.scrollLeft / el.clientWidth;
    if (target.current !== null) { if (Math.abs(at - target.current) < 0.02) target.current = null; return; }
    set(Math.min(LAST, Math.max(0, Math.round(at))));
  }
  const free = () => { target.current = null; };
  return (
    <main className="relative h-dvh min-h-[36rem] overflow-hidden bg-[#101b32] text-white">
      <h1 className="sr-only">Welcome to IDENTRA</h1>
      <div ref={strip} onScroll={scrolled} onPointerDown={free} onWheel={free} onKeyDown={free} className="flex h-full snap-x snap-mandatory overflow-x-auto overflow-y-hidden [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {STEPS.map((s, n) => (
          <section key={s.title} aria-hidden={n !== i} className="panel relative isolate h-full w-full shrink-0 snap-center snap-always overflow-clip">
            <div className={cx("absolute inset-x-0 top-0 -z-20 overflow-clip max-lg:[mask-image:linear-gradient(to_top,transparent,#000_34%)] lg:bottom-0 lg:left-[42%]", s.low)}><div className="panel-photo absolute inset-y-0 -inset-x-[8%]">
              <ViewTransition name={n === i ? "auth-photo" : undefined} share="morph" default="none"><Photo name={s.photo} at={s.at} closing={n === 0 ? "load" : undefined} eager sizes="(min-width: 1024px) 60vw, 116vw" className="size-full" /></ViewTransition></div></div>
            <div aria-hidden className="absolute inset-0 -z-10 bg-linear-to-t from-[#101b32] from-24% via-[#101b32]/70 via-46% to-transparent to-72% lg:bg-linear-to-r lg:from-[#101b32] lg:from-42% lg:via-transparent lg:via-62% lg:to-transparent" />
            <div className="panel-copy absolute inset-x-6 bottom-[14.5rem] mx-auto max-w-md sm:bottom-[15.5rem] lg:right-auto lg:left-[max(4rem,8vw)] lg:mx-0 lg:w-[32vw]">
              <div aria-hidden className="mb-6 grid gap-2">{CHIPS[n].map((c, k) => <div key={k} className={cx("transition-[opacity,translate,scale] duration-500 ease-(--ease-spring)", n === i ? "opacity-100" : "translate-y-6 scale-90 opacity-0")} style={{ transitionDelay: n === i ? `${(n === 0 ? 750 : 260) + k * 160}ms` : "0ms" }}>{c}</div>)}</div>
              <h2 className="text-[2.6rem] leading-[1.02] font-extrabold tracking-[-0.035em] lg:text-6xl">{s.title}</h2><p className="mt-3 text-lg leading-relaxed text-white/85">{s.text}</p>
            </div>
          </section>))}
      </div>
      <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-28 bg-linear-to-b from-[#101b32]/70 to-transparent" />
      <header className="absolute inset-x-0 top-0 flex items-center justify-between px-6 pt-5 lg:px-[max(4rem,8vw)]"><Link href="/" aria-label="IDENTRA home" className="py-2"><Logo onDark /></Link>{i < LAST && <Link href="/signup" className="grid min-h-11 place-items-center rounded-xl px-3 font-semibold hover:bg-white/15">Skip</Link>}</header>
      <p aria-live="polite" className="sr-only">Step {i + 1} of {STEPS.length}: {STEPS[i].title}</p>
      <div className="absolute inset-x-6 bottom-6 mx-auto max-w-md lg:right-auto lg:bottom-10 lg:left-[max(4rem,8vw)] lg:mx-0 lg:w-[32vw]">
        <div className="mb-3 flex gap-2" role="group" aria-label="Steps">{STEPS.map((t, n) => <button key={t.title} type="button" aria-label={`Step ${n + 1}: ${t.title}`} aria-current={n === i ? "step" : undefined} onClick={() => to(n)} className="flex-1 py-3 focus-visible:outline-white"><span className="block h-1 overflow-hidden rounded-full bg-white/30"><span className={cx("block h-full origin-left rounded-full bg-white transition-transform duration-500 ease-(--ease-lock)", n <= i ? "scale-x-100" : "scale-x-0")} /></span></button>)}</div>
        <div key={i === LAST ? "last" : "next"} className="grid min-h-29 content-start gap-2">{i === LAST ? <><LinkButton href="/signup" className="pop">Create an account</LinkButton><LinkButton href="/signin" variant="ghost" className="text-white! hover:bg-white/15!">I already have an account</LinkButton></> : <><Button onClick={() => to(i + 1)}>Continue<Icon name="arrow-right" size={19} /></Button><p className="grid min-h-13 place-items-center text-center text-sm text-white/85"><span>Only want to check a device? <Link href="/verify" className="font-semibold whitespace-nowrap text-white underline decoration-white/50 underline-offset-4">No account needed</Link></span></p></>}</div>
      </div>
    </main>
  );
}
