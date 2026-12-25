import type { Metadata } from "next";
import Link from "next/link";
import { PhotoPicker } from "@/components/avatar";
import { Icon } from "@/components/icon";
import { PlateStack } from "@/components/plate";
import { MeScene, Sheet, Stat } from "@/components/scene";
import { Empty, LinkButton, Notice, Section } from "@/components/ui";
import { ago } from "@/lib/format";
import { plateData } from "@/lib/plate-data";
import { db } from "@/server/db";
import { listDevices } from "@/server/devices";
import { incomingTransfers } from "@/server/ownership";
import { pageUser } from "@/server/session";
export const metadata: Metadata = { title: "Home" };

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
  const tile = "relative flex flex-col justify-between overflow-hidden rounded-3xl p-4 text-[1.05rem] leading-tight font-bold transition-[scale,filter] duration-200 active:scale-[0.97] active:duration-75 hover:brightness-105 sm:p-5";
  return (
    <>
      <MeScene on="home">
        <div className="mt-6 grid grid-cols-3 gap-4 sm:max-w-sm"><Stat n={devices.length} label="Registered" href="/assets" /><Stat n={verified} label="Verified" href="/assets" /><Stat n={reported.length} label="Reported" href="/assets" /></div>
        <PhotoPicker label={u.photoId ? "Change your photo" : "Add your photo"} className={`mt-5 flex min-h-11 w-fit items-center gap-2 rounded-2xl bg-white/18 px-4 text-sm font-semibold backdrop-blur-sm transition-[background-color,scale] duration-150 hover:bg-white/28 active:scale-[0.97] ${u.photoId ? "max-sm:absolute max-sm:right-5 max-sm:bottom-40 max-sm:mt-0 max-sm:px-3" : ""}`}><Icon name="camera" size={18} />{u.photoId ? <span className="max-sm:sr-only">Change photo</span> : "Add your photo"}</PhotoPicker>
      </MeScene>
      <Sheet>
        <div className="grid gap-3 empty:hidden stagger">
          {transfers.map((t) => <Notice key={t.id} tone="blue" icon="transfer" title={`A ${t.brand} ${t.model} is being transferred to you`} action={<LinkButton href={`/transfers/${t.id}`} size="sm">Review the transfer</LinkButton>} />)}
          {counts.contacts > 0 && <Notice tone="amber" icon="message" title={counts.contacts === 1 ? "Someone wrote about your device" : `${counts.contacts} people wrote about your devices`} action={<LinkButton href="/messages" size="sm">Read and respond</LinkButton>} />}
          {counts.more > 0 && <Notice tone="amber" title="A reviewer needs more evidence" action={<LinkButton href="/assets" size="sm">Open my assets</LinkButton>} />}
          {reported.length > 0 ? <p className="px-1 text-muted">{reported[0].name} has an active report.</p>
            : next && <Link href={`/assets/${next.id}/verify-ownership`} className="card flex items-center gap-3.5 p-4 transition-[scale] duration-200 active:scale-[0.98]"><span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-blue-soft text-blue-ink"><Icon name="badge-check" size={23} /></span><span className="min-w-0 flex-1"><span className="block text-sm text-muted">Next step</span><span className="line-clamp-2 leading-snug font-bold">Verify you own {next.name}</span></span><Icon name="arrow-right" className="nudge-on shrink-0 text-blue-ink" /></Link>}
        </div>

        <nav aria-label="Quick actions" className="stagger mt-3 grid grid-cols-2 grid-rows-[6.5rem_6.5rem] gap-3">
          <Link href="/register" className={`${tile} row-span-2 bg-[#2563eb] text-white`}><svg aria-hidden viewBox="0 0 100 100" className="halves absolute -top-7 -right-16 size-44 opacity-25" fill="none" stroke="#fff" strokeWidth="9"><path d="M64 5H28A23 23 0 0 0 5 28V64" /><path d="M36 95H72A23 23 0 0 0 95 72V36" /></svg><span className="grid size-12 place-items-center rounded-2xl bg-white text-[#2563eb]"><Icon name="plus" size={26} strokeWidth={2.4} /></span><span className="text-[1.45rem] leading-[1.08] font-extrabold tracking-[-0.02em]">Register<br />a device</span></Link>
          <Link href="/verify" className={`${tile} bg-plate text-white`}><span aria-hidden className="beam absolute inset-0 opacity-60" /><Icon name="scan" size={25} />Verify a device</Link>
          <Link href="/report" className={`${tile} bg-red-soft text-red-ink`}><Icon name="flag" size={24} />Report lost or stolen</Link>
        </nav>

        <Section title="Recently registered" action={devices.length > 3 && <Link href="/assets" className="link text-sm">See all {devices.length}</Link>}>
          {devices.length ? <PlateStack devices={devices.slice(0, 3).map(plateData)} /> : <Empty icon="smartphone" photo={{ name: "start", at: "50% 22%" }} title="No devices yet" action={<LinkButton href="/register">Register a device</LinkButton>}>Start with the phone in your hand. You only need its IMEI or serial number.</Empty>}
        </Section>
        {activity.length > 0 && <Section title="Recent activity" action={<Link href="/notifications" className="link text-sm">See all</Link>}><ul className="card divide-y divide-line overflow-hidden">{activity.map((n) => <li key={n.id} className="reveal"><Link href={n.href ?? "/notifications"} className="flex items-baseline justify-between gap-4 px-4 py-4 transition-colors hover:bg-sunken active:bg-sunken"><span className="min-w-0"><span className="block font-semibold">{n.title}</span><span className="block text-sm text-muted">{n.body}</span></span><time className="shrink-0 text-sm text-muted">{ago(n.created_at)}</time></Link></li>)}</ul></Section>}
      </Sheet>
    </>
  );
}
