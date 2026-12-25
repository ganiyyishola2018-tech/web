import type { Metadata } from "next";
import Link from "next/link";
import { PhotoPicker, RemovePhoto } from "@/components/avatar";
import { Icon } from "@/components/icon";
import { SignOut } from "@/components/nav";
import { MotionSwitch, ProfileForm, ThemePicker } from "@/components/profile";
import { MeScene, Sheet } from "@/components/scene";
import { Section } from "@/components/ui";
import { month } from "@/lib/format";
import { pageUser } from "@/server/session";
export const metadata: Metadata = { title: "Profile" };
export default async function Page() {
  const u = await pageUser();
  const links = [["/assets", "package", "My assets"], ["/messages", "message", "Messages"], ["/disputes", "scale", "Disputes"], ["/profile/security", "lock", "Security and account"], u.isDealer ? ["/dealer", "store", "Dealer requests"] : ["/profile/dealer", "store", "Become an authorised dealer"]];
  return (<>
    <MeScene on="profile">
      <p className="mt-2.5 text-white/85"><span className="block truncate">{u.email}</span><span className="block text-sm">Member since {month(u.createdAt.toISOString().slice(0, 7))}</span></p>
      <PhotoPicker label={u.photoId ? "Change profile photo" : "Add a profile photo"} className="mt-5 flex min-h-11 w-fit items-center gap-2 rounded-2xl bg-white/18 px-4 text-sm font-semibold backdrop-blur-sm transition-[background-color,scale] duration-150 hover:bg-white/28 active:scale-[0.97]"><Icon name="camera" size={18} />{u.photoId ? "Change photo" : "Add your photo"}</PhotoPicker>
    </MeScene>
    <Sheet>
      <ul className="card stagger overflow-hidden">{links.map(([h, i, l]) => <li key={h} className="not-last:border-b not-last:border-line"><Link href={h} className="group flex min-h-17 items-center gap-3.5 px-4 text-[1.05rem] font-semibold transition-colors hover:bg-sunken active:bg-sunken"><span className="grid size-10 place-items-center rounded-2xl bg-blue-soft text-blue-ink"><Icon name={i} size={20} /></span>{l}<Icon name="chevron-right" className="ml-auto text-muted transition-[translate] duration-200 group-hover:translate-x-1 group-active:translate-x-1" /></Link></li>)}</ul>
      <div className="mt-3 flex min-h-11 flex-wrap items-center gap-x-2 px-1 text-sm text-muted">{u.photoId ? <><p>Your photo also shows on your home screen. Only you can see it.</p><RemovePhoto /></> : <p>Your photo will also show on your home screen. Only you can see it.</p>}</div>
      <Section title="Appearance" className="mt-6"><ThemePicker current={u.theme} /><MotionSwitch /></Section>
      <Section title="Your details"><ProfileForm fullName={u.fullName} country={u.country ?? ""} /></Section>
      <div className="mt-8 lg:hidden"><SignOut className="card min-h-14 justify-center" /></div>
    </Sheet></>);
}
