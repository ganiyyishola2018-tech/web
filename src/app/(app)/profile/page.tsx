import type { Metadata } from "next";
import Link from "next/link";
import { Icon } from "@/components/icon";
import { SignOut } from "@/components/nav";
import { ProfileForm, ThemePicker } from "@/components/profile";
import { initials } from "@/components/shell";
import { PageHeader, Section } from "@/components/ui";
import { month } from "@/lib/format";
import { pageUser } from "@/server/session";
export const metadata: Metadata = { title: "Profile" };
export default async function Page() {
  const u = await pageUser();
  const links = [["/assets", "package", "My assets"], ["/messages", "message", "Messages"], ["/disputes", "scale", "Disputes"], ["/profile/security", "lock", "Security and account"], u.isDealer ? ["/dealer", "store", "Dealer requests"] : ["/profile/dealer", "store", "Become an authorised dealer"], ...(u.staff ? [["/admin", "dashboard", "Admin console"]] : [])];
  return (<><PageHeader title="Profile" />
    <div className="flex items-center gap-4"><span className="grid size-16 shrink-0 place-items-center rounded-full bg-blue-soft font-display text-xl font-extrabold text-blue-ink">{initials(u.fullName)}</span><div className="min-w-0"><p className="truncate text-lg font-bold">{u.fullName}</p><p className="truncate text-muted">{u.email}</p><p className="text-sm text-muted">Member since {month(u.createdAt.toISOString().slice(0, 7))}</p></div></div>
    <ul className="card mt-6 divide-y divide-line">{links.map(([h, i, l]) => <li key={h}><Link href={h} className="flex min-h-14 items-center gap-3.5 px-4 font-medium hover:bg-sunken"><Icon name={i} className="text-muted" />{l}<Icon name="chevron-right" className="ml-auto text-muted" /></Link></li>)}</ul>
    <Section title="Your details"><ProfileForm fullName={u.fullName} country={u.country ?? ""} /></Section>
    <Section title="Appearance"><ThemePicker current={u.theme} /></Section>
    <div className="mt-8 lg:hidden"><SignOut className="card justify-center" /></div></>);
}
