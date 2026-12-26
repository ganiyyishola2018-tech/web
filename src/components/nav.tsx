"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { api } from "./client";
import { Icon } from "./icon";
import { isAt, TABS as MAIN } from "./motion";
import { cx } from "./ui";

const SIDE = [MAIN[0], { href: "/assets", label: "My assets", icon: "package", also: [] }, MAIN[1], MAIN[2], MAIN[3], { href: "/messages", label: "Messages", icon: "message", also: [] }, { href: "/notifications", label: "Notifications", icon: "bell", also: [] }, MAIN[4]];

export function AppNav({ layout, unread, dealer }: { layout: "bottom" | "side"; unread: number; dealer: boolean }) {
  const path = usePathname();
  const active = (i: { href: string; also: string[] }) => isAt(path, i, layout === "bottom");
  if (layout === "bottom") return (
    <nav aria-label="Main" className="dock fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-30 mx-auto max-w-md text-white lg:hidden">
      <ul className="relative grid grid-cols-5 rounded-[1.75rem] border-6 border-plate bg-plate shadow-[0_18px_40px_-12px_rgb(10_17_33/0.6)] ring-1 ring-white/10">{MAIN.some(active) && <li aria-hidden className="pointer-events-none absolute inset-y-0 left-0 w-1/5 p-0.5 transition-transform duration-500 ease-(--ease-spring)" style={{ transform: `translateX(${MAIN.findIndex(active) * 100}%)` }}><span className="block size-full rounded-[1.35rem] bg-[#2563eb]" /></li>}{MAIN.map((i) => {
        const on = active(i), key = i.href === "/register";
        return <li key={i.href} className="relative"><Link href={i.href} aria-current={on ? "page" : undefined} className={cx("flex h-15 flex-col items-center justify-center gap-1 rounded-[1.35rem] text-[0.7rem] font-semibold transition-[color,scale] duration-200 active:scale-[0.92]", on ? "text-white" : "text-white/75")}>
          <span className={cx("dock-icon grid h-7 place-items-center rounded-full transition-[background-color,color] duration-200", key && (on ? "w-7" : "w-7 bg-white text-[#101b32]"))}><Icon name={i.icon} size={key ? 19 : 22} strokeWidth={on || key ? 2.4 : 1.9} /></span>{i.label}</Link></li>;
      })}</ul>
    </nav>
  );
  const items = [...SIDE, ...(dealer ? [{ href: "/dealer", label: "Dealer requests", icon: "store", also: [] }] : [])];
  return <nav aria-label="Main"><ul className="grid gap-1">{items.map((i) => {
    const on = active(i);
    return <li key={i.href}><Link href={i.href} aria-current={on ? "page" : undefined} className={cx("flex min-h-11 items-center gap-3 rounded-2xl px-3 text-[0.93rem] font-semibold transition-[background-color,color,scale] duration-150 active:scale-[0.98]", on ? "bg-blue-soft text-blue-ink" : "text-muted hover:bg-sunken hover:text-ink")}><Icon name={i.icon} />{i.label}{i.href === "/notifications" && unread > 0 && <span className="ml-auto rounded-full bg-red px-2 text-xs leading-5 font-bold text-white">{unread}</span>}</Link></li>;
  })}</ul></nav>;
}
export const SignOut = ({ className, to = "/" }: { className?: string; to?: string }) => (
  <button type="button" onClick={() => api("POST", "auth/signout", {}).finally(() => window.location.assign(to))} className={cx("flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-[0.93rem] font-semibold text-muted hover:bg-sunken hover:text-ink", className)}><Icon name="logout" />Sign out</button>
);
