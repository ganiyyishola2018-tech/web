import Link from "next/link";
import type { ReactNode } from "react";
import { db } from "@/server/db";
import { currentUser, type User } from "@/server/session";
import { Icon } from "./icon";
import { AppNav, SignOut } from "./nav";
import { MeProvider } from "./scene";
import { initials, LinkButton, Logo } from "./ui";

/** The person's own photo, or their initials. The parent names it. */
export const Avatar = ({ user, className }: { user: User; className: string }) => (
  <span aria-hidden className={`grid shrink-0 place-items-center overflow-hidden rounded-full bg-blue-soft font-bold text-blue-ink ${className}`}>{user.photoId ? <img src={`/api/v1/files/${user.photoId}`} alt="" className="size-full object-cover" /> : initials(user.fullName)}</span>
);

/** The signed-in frame. It never mentions the staff console, even to staff: a bottom bar in thumb reach on phones, a side rail on wide screens. */
export async function AppShell({ user, children, wide }: { user: User; children: ReactNode; wide?: boolean }) {
  const { n } = await db.one(`select count(*)::int as n from notifications where user_id = $1 and read_at is null and kind <> 'staff'`, [user.id]);
  return (
    <MeProvider me={{ name: user.fullName, photoId: user.photoId }}><div className="app-frame relative lg:grid lg:min-h-dvh lg:grid-cols-[15.5rem_1fr]">
      <a href="#main" className="sr-only z-50 rounded-xl bg-plate px-4 py-3 font-semibold text-white focus:not-sr-only focus:fixed focus:top-3 focus:left-3">Skip to content</a>
      <aside className="sticky top-0 hidden h-dvh flex-col border-r border-line bg-surface px-3 py-6 lg:flex">
        <Link href="/home" className="mb-7 px-3"><Logo /></Link>
        <AppNav layout="side" unread={n} dealer={user.isDealer} />
        <div className="mt-auto border-t border-line pt-3"><p className="mb-1 flex items-center gap-2.5 px-3 text-sm font-semibold"><Avatar user={user} className="size-9" /><span className="truncate">{user.fullName}</span></p><SignOut /></div>
      </aside>
      <div className="min-w-0">
        <header className="app-header sticky top-0 z-20 flex h-16 items-center justify-between bg-canvas px-4 sm:px-6 lg:hidden">
          <Link href="/home" aria-label="IDENTRA home"><Logo /></Link>
          <div className="flex items-center gap-1">
            <Link href="/notifications" aria-label={n ? `Notifications, ${n} unread` : "Notifications"} className="relative grid size-11 place-items-center rounded-xl hover:bg-sunken"><Icon name="bell" size={22} />{n > 0 && <span className="absolute top-1.5 right-1.5 grid h-[1.1rem] min-w-[1.1rem] place-items-center rounded-full bg-red px-1 text-[0.68rem] leading-none font-bold text-white">{n > 9 ? "9+" : n}</span>}</Link>
            <Link href="/profile" aria-label="Your profile" className="grid size-11 place-items-center"><Avatar user={user} className="size-9 text-sm" /></Link>
          </div>
        </header>
        <main id="main" className={`mx-auto w-full overflow-x-clip px-4 pt-3 pb-36 [--pull:0.75rem] lg:overflow-x-visible sm:px-6 lg:px-10 lg:pt-10 lg:pb-16 ${wide ? "max-w-5xl" : "max-w-2xl"}`}>{children}</main>
      </div>
      <AppNav layout="bottom" unread={n} dealer={false} />
    </div></MeProvider>
  );
}

export function PublicShell({ children, wide }: { children: ReactNode; wide?: boolean }) {
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="sticky top-0 z-20 bg-canvas"><div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
        <Link href="/" aria-label="IDENTRA home"><Logo /></Link>
        <nav aria-label="Main" className="flex items-center gap-1 sm:gap-2"><Link href="/verify" className="hidden rounded-lg px-3 py-2.5 text-[0.93rem] font-semibold hover:bg-sunken sm:block">Check a device</Link><Link href="/signin" className="rounded-lg px-3 py-2.5 text-[0.93rem] font-semibold hover:bg-sunken">Sign in</Link><LinkButton href="/welcome" size="sm">Get started</LinkButton></nav>
      </div></header>
      <main id="main" className={`mx-auto w-full flex-1 overflow-x-clip px-4 py-8 [--pull:2rem] sm:px-6 sm:py-12 ${wide ? "max-w-6xl" : "max-w-2xl"}`}>{children}</main>
      <Footer />
    </div>
  );
}
export const Footer = () => (
  <footer className="border-t border-line"><div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-8 gap-y-4 px-4 py-8 text-sm text-muted sm:px-6"><p>IDENTRA. Every asset. One identity.</p><nav aria-label="Footer" className="flex flex-wrap gap-x-5 gap-y-2"><Link href="/verify" className="py-1 hover:text-ink">Check a device</Link><Link href="/trust" className="py-1 hover:text-ink">What our records mean</Link><Link href="/privacy" className="py-1 hover:text-ink">Privacy</Link></nav></div></footer>
);
/** Pages open to everyone keep the app navigation for people who are signed in. */
export async function OpenShell({ children }: { children: ReactNode }) {
  const user = await currentUser();
  return user ? <AppShell user={user}>{children}</AppShell> : <PublicShell>{children}</PublicShell>;
}
