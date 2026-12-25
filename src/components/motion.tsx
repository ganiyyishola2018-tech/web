"use client";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";

/** Tab order, left to right. Moving between tabs slides the way the dock does. */
export const TABS = [
  { href: "/home", label: "Home", icon: "home", also: ["/assets", "/notifications", "/transfers"] },
  { href: "/verify", label: "Verify", icon: "scan", also: ["/v/"] },
  { href: "/register", label: "Register", icon: "plus", also: [] },
  { href: "/report", label: "Report", icon: "flag", also: ["/reports"] },
  { href: "/profile", label: "Profile", icon: "user", also: ["/messages", "/disputes", "/dealer"] },
];
export const isAt = (path: string, i: { href: string; also: string[] }, loose: boolean) => path === i.href || path.startsWith(i.href + "/") || (loose && i.also.some((a) => path.startsWith(a)));

type Dir = "load" | "forward" | "back" | "left" | "right";
let next: Dir = "load";
function choose(to: string, back: boolean): Dir {
  if (back) return "back";
  const from = TABS.findIndex((t) => isAt(location.pathname, t, true)), at = TABS.findIndex((t) => t.href === to);
  return at < 0 || at === from ? "forward" : at > from ? "right" : "left";
}
/** Reads where the person is going from the link they pressed, so no page has to say so. */
function Screen({ children, className }: { children: ReactNode; className: string }) {
  const [dir] = useState(() => next);
  useEffect(() => { next = "forward"; }, []);
  return <div className={`page ${className}`} data-dir={dir}>{children}</div>;
}
export function PageMotion({ children, className = "" }: { children: ReactNode; className?: string }) {
  useEffect(() => {
    const click = (e: MouseEvent) => { const a = (e.target as Element).closest?.("a[href]"); if (a instanceof HTMLAnchorElement && a.origin === location.origin) next = choose(a.pathname, a.hasAttribute("data-back")); };
    const pop = () => { next = "back"; };
    document.addEventListener("click", click, true); window.addEventListener("popstate", pop, true);
    return () => { document.removeEventListener("click", click, true); window.removeEventListener("popstate", pop, true); };
  }, []);
  return <Screen key={usePathname()} className={className}>{children}</Screen>;
}
