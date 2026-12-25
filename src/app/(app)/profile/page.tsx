import type { Metadata } from "next";
import Link from "next/link";
import { CameraBadge, PhotoPicker, RemovePhoto } from "@/components/avatar";
import { Icon } from "@/components/icon";
import { SignOut } from "@/components/nav";
import { ProfileForm, ThemePicker } from "@/components/profile";
import { Avatar } from "@/components/shell";
import { PageHeader, Section } from "@/components/ui";
import { month } from "@/lib/format";
import { pageUser } from "@/server/session";
export const metadata: Metadata = { title: "Profile" };
export default async function Page() {
  const u = await pageUser();
  const links = [["/assets", "package", "My assets"], ["/messages", "message", "Messages"], ["/disputes", "scale", "Disputes"], ["/profile/security", "lock", "Security and account"], u.isDealer ? ["/dealer", "store", "Dealer requests"] : ["/profile/dealer", "store", "Become an authorised dealer"]];
  return (<><PageHeader title="Profile" />
    <div className="flex items-center gap-5"><PhotoPicker label={u.photoId ? "Change profile photo" : "Add a profile photo"} className="relative shrink-0 rounded-full"><Avatar user={u} className="size-22 font-display text-2xl" /><CameraBadge /></PhotoPicker><div className="min-w-0"><p className="truncate text-lg font-bold">{u.fullName}</p><p className="truncate text-muted">{u.email}</p><p className="text-sm text-muted">Member since {month(u.createdAt.toISOString().slice(0, 7))}</p></div></div>
    <div className="mt-3 flex min-h-11 flex-wrap items-center gap-x-2 text-sm text-muted">{u.photoId ? <><p>Your photo also shows on your home screen. Only you can see it.</p><RemovePhoto /></> : <p>Tap the circle to add your photo. It will show on your home screen, and only you can see it.</p>}</div>
    <ul className="card mt-4 divide-y divide-line">{links.map(([h, i, l]) => <li key={h}><Link href={h} className="flex min-h-14 items-center gap-3.5 px-4 font-medium hover:bg-sunken"><Icon name={i} className="text-muted" />{l}<Icon name="chevron-right" className="ml-auto text-muted" /></Link></li>)}</ul>
    <Section title="Your details"><ProfileForm fullName={u.fullName} country={u.country ?? ""} /></Section>
    <Section title="Appearance"><ThemePicker current={u.theme} /></Section>
    <div className="mt-8 lg:hidden"><SignOut className="card justify-center" /></div></>);
}
