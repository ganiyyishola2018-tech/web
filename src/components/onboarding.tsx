"use client";
import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore, ViewTransition, type CSSProperties, type ReactNode } from "react";
import { Button } from "./client";
import { Icon } from "./icon";
import { calm, LivePhoto, setMotion } from "./live";
import { Waves } from "./orbit";
import type { PhotoName } from "./photo";
import { cx, LinkButton, Logo, Rise } from "./ui";

/** Real people, with the step acted out on top. Nothing here says a person shown did anything wrong: the step about theft shows only hands. */
const STEPS: { photo: PhotoName; at: string; low: string; behind: "ring" | "light"; box?: string; title: string; text: string }[] = [
  { photo: "register", at: "38% 10%", low: "bottom-[22%]", behind: "ring", box: "[--ring-h:31%] [--ring-t:12%]", title: "Register your assets", text: "Give each device a digital identity with its IMEI, serial number, or photos. No receipt needed to start." },
  { photo: "pair", at: "46% 0%", low: "bottom-[25%]", behind: "light", title: "Check before you buy", text: "Look up a used device in seconds and see whether it has been reported lost or stolen." },
  { photo: "hold", at: "46% 50%", low: "bottom-[52%]", behind: "light", title: "Protect against theft and loss", text: "Report a missing device, and let whoever finds it reach you without seeing your details." },
];
const LAST = STEPS.length - 1;
const v = (o: Record<string, string | number>) => o as CSSProperties;
const chip = "flex w-fit items-center gap-2 rounded-2xl px-4 py-3 text-[0.95rem] font-semibold shadow-xl", paper = "bg-white text-[#101b32]";
const Typed = ({ children, from }: { children: string; from: string }) => <span className="typed" style={v({ "--from": from })}>{[...children].map((c, n) => <span key={n} style={v({ "--n": n })}>{c}</span>)}</span>;
const Dots = () => <span className="flex gap-1.5 py-1.5">{[0, 1, 2].map((n) => <span key={n} className="dot size-2 rounded-full bg-current" style={v({ "--n": n })} />)}</span>;
const At = ({ from, children, className }: { from: string; children: ReactNode; className?: string }) => <div className={cx("arrive", className)} style={v({ "--from": from })}>{children}</div>;
/** What waits, then gives way to its answer, in the same place. */
const Then = ({ from, until, wait, children, className }: { from: string; until: string; wait: ReactNode; children: ReactNode; className?: string }) => <div className={cx("grid", className)}><div className="give-way col-start-1 row-start-1" style={v({ "--from": from, "--until": until })}>{wait}</div><At from={until} className="col-start-1 row-start-1">{children}</At></div>;

const ACTS: ReactNode[] = [
  <div key="register" className="plate w-full max-w-[19rem] rounded-2xl shadow-2xl" data-lock style={v({ "--tint": "#1a3a96", "--tint-2": "#2550be" })}><span className="plate-half plate-half-a" /><span className="plate-half plate-half-b" />
    <div className="p-4"><div className="flex items-start justify-between"><p className="font-display text-lg leading-tight font-extrabold"><Typed from="0.9s">Samsung Galaxy A55</Typed></p><At from="1.9s"><span className="grid size-9 place-items-center rounded-xl bg-white/15"><Icon name="smartphone" size={20} /></span></At></div>
      <div className="mt-3 flex items-center justify-between gap-2"><p className="ref text-lg"><Typed from="2.1s">IDT-8K42-M91X</Typed></p><At from="3.1s"><span className="flex items-center gap-1 rounded-lg bg-white px-2 py-1 text-xs font-bold text-[#101b32]"><Icon name="check" size={13} strokeWidth={3} />Registered</span></At></div></div></div>,
  <div key="check" className="grid gap-2">
    <Then from="0.5s" until="2.7s" wait={<p className={cx(chip, paper, "relative min-w-64 overflow-hidden")}><span className="beam absolute inset-0" /><Icon name="search" size={18} /><span className="ref"><Typed from="0.9s">IMEI 3569 0211 48</Typed></span></p>}><p className={cx(chip, paper)}><Icon name="circle-check" size={18} />No matching report</p></Then>
    <At from="3.1s"><p className={cx(chip, paper)}><Icon name="circle-dashed" size={18} />Ownership unverified</p></At></div>,
  <div key="found" className="grid gap-2">
    <Then from="0.5s" until="1.7s" wait={<p className={cx(chip, paper, "rounded-bl-sm")}><Dots /></p>}><p className={cx(chip, paper, "rounded-bl-sm")}>I found your laptop</p></Then>
    <Then from="2.4s" until="3.6s" className="justify-items-end" wait={<p className={cx(chip, "rounded-br-sm bg-[#2563eb] text-white")}><Dots /></p>}><p className={cx(chip, "rounded-br-sm bg-[#2563eb] text-white")}>Thank you so much!</p></Then></div>,
];

const COVER = 430; // ms until the halves of the wipe have met; the picture changes behind them
/** A short film in three shots. It moves on by itself, follows the finger, and can be paused. */
export function Onboarding() {
  const [i, set] = useState(0), [shown, show] = useState(0), [wipe, setWipe] = useState(0), covering = useRef(0), [go, setGo] = useState(false), [paused, setPaused] = useState(false), strip = useRef<HTMLDivElement>(null), target = useRef<number | null>(null);
  const [, redraw] = useState(0), still = useSyncExternalStore(() => () => {}, calm, () => false), playing = !still && !paused;
  function to(n: number) {
    const el = strip.current!;
    clearTimeout(covering.current); target.current = n; set(n);
    const land = () => { covering.current = 0; show(n); el.scrollTo({ left: n * el.clientWidth, behavior: "auto" }); };
    if (n === shown || calm()) return land();
    setWipe((x) => x + 1); covering.current = window.setTimeout(land, COVER);
  }
  useEffect(() => () => clearTimeout(covering.current), []);
  function scrolled() {
    const el = strip.current!, at = el.scrollLeft / el.clientWidth;
    if (target.current !== null) { if (Math.abs(at - target.current) < 0.02) target.current = null; return; }
    const n = Math.min(LAST, Math.max(0, Math.round(at))); set(n); show(n);
  }
  const free = () => { if (covering.current) { clearTimeout(covering.current); covering.current = 0; show(i); strip.current!.scrollTo({ left: i * strip.current!.clientWidth, behavior: "auto" }); } target.current = null; };
  function toggle() { if (still) { setMotion(true); setPaused(false); redraw((x) => x + 1); } else setPaused(!paused); }
  return (
    <main data-paused={paused || undefined} className="relative h-dvh min-h-[36rem] overflow-hidden bg-[#101b32] text-white">
      <h1 className="sr-only">Welcome to IDENTRA</h1>
      <div ref={strip} onScroll={scrolled} onPointerDown={free} onWheel={free} onKeyDown={free} className="flex h-full snap-x snap-mandatory overflow-x-auto overflow-y-hidden [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {STEPS.map((s, n) => (
          <section key={s.title} aria-hidden={n !== shown} className="panel relative isolate h-full w-full shrink-0 snap-center snap-always overflow-clip">
            <div className={cx("absolute inset-x-0 top-0 -z-20 overflow-clip max-lg:[mask-image:linear-gradient(to_top,transparent,#000_34%)] lg:bottom-0 lg:left-[42%]", s.low)}>
              <ViewTransition name={n === shown ? "auth-photo" : undefined} share="morph" default="none"><LivePhoto name={s.photo} at={s.at} curtain={n === 0} onReady={n === 0 ? () => setGo(true) : undefined} behind={s.behind} sizes="(min-width: 1024px) 60vw, 80vw" className={cx("size-full", s.box)}>{n === 2 && <Waves className="top-[46%] left-[52%]" />}</LivePhoto></ViewTransition></div>
            <div aria-hidden className="absolute inset-0 -z-10 bg-linear-to-t from-[#101b32] from-24% via-[#101b32]/70 via-46% to-transparent to-72% lg:bg-linear-to-r lg:from-[#101b32] lg:from-42% lg:via-transparent lg:via-62% lg:to-transparent" />
            <div className="panel-copy absolute inset-x-6 bottom-[14.5rem] mx-auto max-w-md sm:bottom-[15.5rem] lg:right-auto lg:left-[max(4rem,8vw)] lg:mx-0 lg:w-[32vw]">
              <div aria-hidden className="mb-6 grid min-h-26 content-end">{n === shown && go && ACTS[n]}</div>
              <h2 className="text-[2.6rem] leading-[1.02] font-extrabold tracking-[-0.035em] lg:text-6xl">{n === shown ? <Rise>{s.title}</Rise> : s.title}</h2><p key={n === shown ? "on" : "off"} className={cx("mt-3 text-lg leading-relaxed text-white/85", n === shown && "arrive [--from:0.45s]")}>{s.text}</p>
            </div>
          </section>))}
      </div>
      <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-28 bg-linear-to-b from-[#101b32]/70 to-transparent" />
      {wipe > 0 && <div key={wipe} aria-hidden className="wipe pointer-events-none absolute inset-0"><i /><i /><svg viewBox="0 0 64 64" fill="none" stroke="#fff" strokeWidth="6"><path d="M40 6H20A14 14 0 0 0 6 20V40" /><path stroke="#8db1fb" d="M24 58H44A14 14 0 0 0 58 44V24" /><rect x="25" y="25" width="14" height="14" rx="4" fill="#fff" stroke="none" /></svg></div>}
      <header className="absolute inset-x-0 top-0 flex items-center justify-between px-6 pt-5 lg:px-[max(4rem,8vw)]"><Link href="/" aria-label="IDENTRA home" className="py-2"><Logo onDark /></Link><div className="flex items-center"><button type="button" onClick={toggle} aria-label={playing ? "Pause" : "Play"} className="grid size-11 place-items-center rounded-xl hover:bg-white/15"><Icon name={playing ? "pause" : "play"} size={19} /></button>{i < LAST && <Link href="/signup" className="grid min-h-11 place-items-center rounded-xl px-3 font-semibold hover:bg-white/15">Skip</Link>}</div></header>
      <p aria-live="polite" className="sr-only">Step {i + 1} of {STEPS.length}: {STEPS[i].title}</p>
      <div className="absolute inset-x-6 bottom-6 mx-auto max-w-md lg:right-auto lg:bottom-10 lg:left-[max(4rem,8vw)] lg:mx-0 lg:w-[32vw]" onFocusCapture={(e) => { if (e.target.matches(":focus-visible")) setPaused(true); }}>
        <div className="mb-3 flex gap-2" role="group" aria-label="Steps">{STEPS.map((t, n) => <button key={t.title} type="button" aria-label={`Step ${n + 1}: ${t.title}`} aria-current={n === i ? "step" : undefined} onClick={() => to(n)} className="flex-1 py-3 focus-visible:outline-white"><span className="block h-1 overflow-hidden rounded-full bg-white/30">{n < i ? <span className="block h-full bg-white" /> : n === i && (go || still) && <span key={`${i}-${still}`} className="story-bar block h-full bg-white" onAnimationEnd={() => { if (i < LAST) to(i + 1); }} />}</span></button>)}</div>
        <div key={i === LAST ? "last" : "next"} className="grid min-h-29 content-start gap-2">{i === LAST ? <><LinkButton href="/signup" className="pop">Create an account</LinkButton><LinkButton href="/signin" variant="ghost" className="text-white! hover:bg-white/15!">I already have an account</LinkButton></> : <><Button onClick={() => to(i + 1)}>Continue<Icon name="arrow-right" size={19} /></Button><p className="grid min-h-13 place-items-center text-center text-sm text-white/85"><span>Only want to check a device? <Link href="/verify" className="font-semibold whitespace-nowrap text-white underline decoration-white/50 underline-offset-4">No account needed</Link></span></p></>}</div>
      </div>
    </main>
  );
}
