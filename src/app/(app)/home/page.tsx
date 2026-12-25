import type { Metadata } from "next";
import Link from "next/link";
import { PhotoPicker } from "@/components/avatar";
import { DeviceCard } from "@/components/device-card";
import { Icon } from "@/components/icon";
import { Photo } from "@/components/photo";
import { Empty, LinkButton, Notice, Section } from "@/components/ui";
import { ago } from "@/lib/format";
import { db } from "@/server/db";
import { listDevices } from "@/server/devices";
import { incomingTransfers } from "@/server/ownership";
import { pageUser } from "@/server/session";
export const metadata: Metadata = { title: "Home" };

const PORTRAIT = "absolute! top-0 right-0 -z-10 h-44 w-3/5 [mask-image:linear-gradient(to_right,transparent,#000_55%),linear-gradient(to_top,transparent,#000_45%)] [mask-composite:intersect]";

export default async function Home() {
  const u = await pageUser();
  const [devices, transfers, counts, activity] = await Promise.all([
    listDevices(u.id), incomingTransfers(u),
    db.one(`select (select count(*)::int from contact_requests where owner_id = $1 and status = 'pending') as contacts, (select count(*)::int from ownership_verifications where user_id = $1 and status = 'more_info') as more`, [u.id]),
    db.many(`select id, title, body, href, created_at from notifications where user_id = $1 and kind <> 'staff' order by id desc limit 4`, [u.id]),
  ]);
  const verified = devices.filter((d) => d.ownership_status === "verified").length;
  const reported = devices.filter((d) => ["reported_lost", "reported_stolen", "under_investigation"].includes(d.device_status));
  const next = devices.find((d) => ["unverified", "rejected"].includes(d.ownership_status));
  return (
    <>
      <section aria-label="Protection overview" className="relative isolate overflow-hidden rounded-3xl bg-plate p-5 text-white sm:p-6">
        {u.photoId ? <img src={`/api/v1/files/${u.photoId}`} alt="Your profile photo" className={`${PORTRAIT} max-w-56 object-cover object-[50%_10%]`} /> : <Photo name="home" at="50% 16%" eager sizes="(min-width: 640px) 20rem, 60vw" className={`${PORTRAIT} max-w-80`} />}
        <div className="flex min-h-32 max-w-[62%] flex-col items-start justify-center gap-3 pb-3"><h1 className="text-[1.75rem] leading-tight font-extrabold sm:text-4xl">Hello, {u.fullName.split(" ")[0]}</h1>
          {!u.photoId && <PhotoPicker label="Add your photo" className="flex min-h-11 items-center gap-2 rounded-xl bg-white/15 px-3.5 text-sm font-semibold hover:bg-white/25"><Icon name="camera" size={18} />Add your photo</PhotoPicker>}</div>
        {u.photoId && <PhotoPicker label="Change your photo" className="absolute top-3 right-3 grid size-11 place-items-center rounded-full bg-[#101b32]/60 hover:bg-[#101b32]/80"><Icon name="camera" size={19} /></PhotoPicker>}
        <div className="grid grid-cols-3 divide-x divide-white/15">{[[devices.length, "Registered"], [verified, "Verified"], [reported.length, "Reported"]].map(([n, l], i) => <Link key={l} href="/assets" className={i ? "pl-4 sm:pl-6" : ""}><span className="block font-display text-4xl leading-none font-extrabold tabular-nums">{n}</span><span className="mt-1.5 block text-sm text-white/75">{l}</span></Link>)}</div>
        <p className="mt-5 border-t border-white/15 pt-4 text-[0.95rem] text-white/85">{!devices.length ? "Register your first device to start protecting it." : reported.length ? `${reported[0].name} has an active report.` : next ? <>Next step: <Link href={`/assets/${next.id}/verify-ownership`} className="font-semibold text-white underline decoration-white/40 underline-offset-4">verify you own {next.name}</Link></> : "Every device you registered is verified or in review."}</p>
      </section>

      <div className="mt-4 grid gap-3 empty:hidden">
        {transfers.map((t) => <Notice key={t.id} tone="blue" icon="transfer" title={`A ${t.brand} ${t.model} is being transferred to you`} action={<LinkButton href={`/transfers/${t.id}`} size="sm">Review the transfer</LinkButton>} />)}
        {counts.contacts > 0 && <Notice tone="amber" icon="message" title={counts.contacts === 1 ? "Someone wrote about your device" : `${counts.contacts} people wrote about your devices`} action={<LinkButton href="/messages" size="sm">Read and respond</LinkButton>} />}
        {counts.more > 0 && <Notice tone="amber" title="A reviewer needs more evidence" action={<LinkButton href="/assets" size="sm">Open my assets</LinkButton>} />}
      </div>

      <nav aria-label="Quick actions" className="mt-4 grid grid-cols-3 gap-2.5">{[["/register", "plus", "Register a device", "bg-blue text-white"], ["/verify", "scan", "Verify a device", "bg-blue-soft text-blue-ink"], ["/report", "flag", "Report lost or stolen", "bg-red-soft text-red-ink"]].map(([h, i, l, c]) => <Link key={h} href={h} className="card flex flex-col gap-3 p-3.5 text-sm leading-snug font-semibold transition-[border-color,scale] duration-150 hover:border-line-strong active:scale-[0.97] sm:p-4 sm:text-[0.95rem]"><span className={`grid size-10 place-items-center rounded-xl ${c}`}><Icon name={i} size={21} /></span>{l}</Link>)}</nav>

      <Section title="Recently registered" action={devices.length > 3 && <Link href="/assets" className="link text-sm">See all {devices.length}</Link>}>
        {devices.length ? <div className="grid gap-3">{devices.slice(0, 3).map((d) => <DeviceCard key={d.id} d={d} />)}</div> : <Empty icon="smartphone" photo={{ name: "start", at: "50% 22%" }} title="No devices yet" action={<LinkButton href="/register">Register a device</LinkButton>}>Start with the phone in your hand. You only need its IMEI or serial number.</Empty>}
      </Section>
      {activity.length > 0 && <Section title="Recent activity" action={<Link href="/notifications" className="link text-sm">See all</Link>}><ul className="card divide-y divide-line">{activity.map((n) => <li key={n.id}><Link href={n.href ?? "/notifications"} className="flex items-baseline justify-between gap-4 px-4 py-3.5 hover:bg-sunken"><span className="min-w-0"><span className="block font-semibold">{n.title}</span><span className="block text-sm text-muted">{n.body}</span></span><time className="shrink-0 text-sm text-muted">{ago(n.created_at)}</time></Link></li>)}</ul></Section>}
    </>
  );
}
