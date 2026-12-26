"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { createContext, useContext, type CSSProperties, type ReactNode } from "react";
import { LivePhoto } from "./live";
import { Framed } from "./orbit";
import { cx, initials, Mark, PageSkeleton, Rise, Skeleton } from "./ui";

/** The top of a screen: a full-width picture on phones, a rounded panel on wider screens. */
export function Scene({ media, children, label, className, ghost }: { media: ReactNode; children: ReactNode; label?: string; className?: string; ghost?: boolean }) {
  return (
    <section data-scene aria-label={label} className={cx("relative isolate flex flex-col justify-end overflow-hidden rounded-3xl bg-plate text-white", ghost && "scene-ghost", className)}>
      <div className="scene-media absolute inset-0 -z-20 sm:left-auto sm:w-3/5 sm:[mask-image:linear-gradient(to_right,transparent,#000_60%)]">{media}</div>
      {!ghost && <span aria-hidden className="scene-wipe absolute inset-0 -z-10"><i /><i /></span>}
      <div aria-hidden className="absolute inset-0 -z-10 sm:hidden"><div className="absolute inset-x-0 bottom-0 h-[72%] bg-linear-to-t from-[#101b32] from-18% via-[#101b32]/65 via-55% to-transparent" /><div className="absolute inset-x-0 top-0 h-32 bg-linear-to-b from-[#101b32]/75 to-transparent" /></div>
      <div aria-hidden className="absolute inset-0 -z-10 hidden bg-linear-to-r from-[#101b32] from-45% to-transparent to-85% sm:block" />
      <div className="scene-copy px-5 pt-24 pb-12 sm:max-w-[34rem] sm:p-8">{children}</div>
    </section>
  );
}
/** Everything under a scene. On phones it slides up over the picture. */
export const Sheet = ({ children, className }: { children: ReactNode; className?: string }) => <div className={cx("sheet sm:mt-6", className)}>{children}</div>;

type Me = { name: string; photoId: string | null };
const Ctx = createContext<Me>({ name: "", photoId: null });
export const MeProvider = ({ me, children }: { me: Me; children: ReactNode }) => <Ctx value={me}>{children}</Ctx>;

/**
 * The person's own photo fills the top of Home and Profile. The loading screens draw the same scene, so it is
 * there the moment a tab is pressed. Home shows a stock photo until they add theirs. Profile never does: a
 * stranger's face there would look like it was meant to be them.
 */
export function MeScene({ on, children, ghost }: { on: "home" | "profile"; children?: ReactNode; ghost?: boolean }) {
  const { name, photoId } = useContext(Ctx), still = ghost && "live-still";
  const title = on === "home" ? `Hello, ${name.split(" ")[0]}` : name;
  const media = photoId ? <div data-depth="12" className="absolute -inset-3"><img src={`/api/v1/files/${photoId}`} alt={ghost ? "" : "Your profile photo"} className={cx("w-full object-cover object-[50%_15%] max-sm:h-[29rem] sm:h-full", ghost ? "live-still" : "live-self")} />{!ghost && <Framed />}</div>
    : on === "home" ? <LivePhoto name="home" behind={ghost ? undefined : "ring"} at="50% 12%" sizes="(min-width: 640px) 26rem, 70vw" className={cx("size-full [--ring-h:33%] [--ring-t:12%]", still)} />
      : <div aria-hidden className="grid size-full place-items-center bg-[#1d3159] sm:bg-transparent"><Mark onDark size={420} className="absolute -right-24 -top-16 opacity-[0.07]" /><span className="pb-40 font-display text-[7.5rem] leading-none font-extrabold tracking-tighter text-white/90 sm:pb-0">{initials(name)}</span></div>;
  return (
    <Scene ghost={ghost} label={on === "home" ? "Protection overview" : "You"} media={media} className={on === "home" ? "min-h-[31rem] sm:min-h-80" : "min-h-[27rem] sm:min-h-72"}>
      <h1 className={cx("leading-[1.02] font-extrabold tracking-[-0.035em]", on === "home" ? "text-[2.9rem] sm:text-5xl" : "text-[2.5rem] sm:text-5xl")}>{ghost ? title : <Rise>{title}</Rise>}</h1>
      {children}
    </Scene>
  );
}
/** Each digit is a wheel that rolls up to its number. */
const Roll = ({ n }: { n: number }) => <span aria-hidden className="flex">{[...String(n)].map((c, i) => <span key={i} className="roll block" style={{ "--turns": Number(c) + 10, animationDelay: `${0.35 + i * 0.12}s` } as CSSProperties}>{Array.from({ length: Number(c) + 11 }, (_, k) => <span key={k} className="block h-9">{k % 10}</span>)}</span>)}</span>;
/** One fact in a scene. */
export const Stat = ({ n, label, href }: { n: number | null; label: string; href: string }) => <Link href={href} className="block min-w-0 rounded-xl py-1"><span className="block h-9 overflow-hidden font-display text-4xl leading-9 font-extrabold tabular-nums">{n === null ? <span className="mt-1.5 block h-6 w-6 rounded-md bg-white/20" /> : <><span className="sr-only">{n}</span><Roll n={n} /></>}</span><span className="mt-1 block truncate text-sm text-white/80">{label}</span></Link>;
/** Profile while it loads. Its sub-pages share this file, and they have no picture. */
export function ProfileGhost() {
  if (usePathname() !== "/profile") return <PageSkeleton />;
  return <><MeScene on="profile" ghost><div className="mt-2.5 h-12" /><div className="mt-5 h-11 w-36 rounded-2xl bg-white/18" /></MeScene><Sheet><div role="status" aria-label="Loading"><Skeleton className="h-85" /></div></Sheet></>;
}
