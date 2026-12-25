"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { api } from "./client";
import { Icon } from "./icon";
import { cx } from "./ui";

const MAIN = [
  { href: "/home", label: "Home", icon: "home", also: ["/assets", "/notifications", "/transfers"] },
  { href: "/verify", label: "Verify", icon: "scan", also: ["/v/"] },
  { href: "/register", label: "Register", icon: "plus", also: [] },
  { href: "/report", label: "Report", icon: "flag", also: ["/reports"] },
  { href: "/profile", label: "Profile", icon: "user", also: ["/messages", "/disputes", "/dealer"] },
];
const SIDE = [MAIN[0], { href: "/assets", label: "My assets", icon: "package", also: [] }, MAIN[1], MAIN[2], MAIN[3], { href: "/messages", label: "Messages", icon: "message", also: [] }, { href: "/notifications", label: "Notifications", icon: "bell", also: [] }, MAIN[4]];

export function AppNav({ layout, unread, dealer }: { layout: "bottom" | "side"; unread: number; dealer: boolean }) {
  const path = usePathname();
  const active = (i: { href: string; also: string[] }) => path === i.href || path.startsWith(i.href + "/") || (layout === "bottom" && i.also.some((a) => path.startsWith(a)));
  if (layout === "bottom") return (
    <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] lg:hidden">
      <ul className="relative mx-auto grid max-w-lg grid-cols-5 [&>li]:relative">{MAIN.some(active) && <span aria-hidden className="absolute top-0 left-0 flex w-1/5 justify-center transition-transform duration-200 ease-out" style={{ transform: `translateX(${MAIN.findIndex(active) * 100}%)` }}><span className="h-[3px] w-8 rounded-b-full bg-blue" /></span>}{MAIN.map((i) => {
        const on = active(i), key = i.href === "/register";
        return <li key={i.href}><Link href={i.href} aria-current={on ? "page" : undefined} className={cx("flex h-[4.25rem] transition-colors flex-col items-center justify-center gap-1 text-[0.72rem] font-semibold", on ? "text-blue-ink" : "text-muted")}>
          <span className={cx("grid place-items-center", key ? "h-8 w-12 rounded-xl bg-blue text-white" : "h-7")}><Icon name={i.icon} size={key ? 21 : 23} strokeWidth={on || key ? 2.3 : 1.9} /></span>{i.label}</Link></li>;
      })}</ul>
    </nav>
  );
  const items = [...SIDE, ...(dealer ? [{ href: "/dealer", label: "Dealer requests", icon: "store", also: [] }] : [])];
  return <nav aria-label="Main"><ul className="grid gap-1">{items.map((i) => {
    const on = active(i);
    return <li key={i.href}><Link href={i.href} aria-current={on ? "page" : undefined} className={cx("flex min-h-11 items-center gap-3 rounded-xl px-3 text-[0.93rem] font-semibold", on ? "bg-blue-soft text-blue-ink" : "text-muted hover:bg-sunken hover:text-ink")}><Icon name={i.icon} />{i.label}{i.href === "/notifications" && unread > 0 && <span className="ml-auto rounded-full bg-red px-2 text-xs leading-5 font-bold text-white">{unread}</span>}</Link></li>;
  })}</ul></nav>;
}
export const SignOut = ({ className, to = "/" }: { className?: string; to?: string }) => (
  <button type="button" onClick={() => api("POST", "auth/signout", {}).finally(() => window.location.assign(to))} className={cx("flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-[0.93rem] font-semibold text-muted hover:bg-sunken hover:text-ink", className)}><Icon name="logout" />Sign out</button>
);
