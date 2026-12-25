import type { Metadata } from "next";
import Link from "next/link";
import { ActionButton } from "@/components/client";
import { Icon } from "@/components/icon";
import { PushToggle } from "@/components/profile";
import { Empty, PageHeader } from "@/components/ui";
import { env } from "@/lib/env";
import { ago } from "@/lib/format";
import { db } from "@/server/db";
import { pageUser } from "@/server/session";
export const metadata: Metadata = { title: "Notifications" };
const ICON: Record<string, string> = { registration: "circle-check", verification: "badge-check", report: "flag", contact: "message", message: "message", transfer: "transfer", dispute: "scale", appeal: "scale", security: "shield-alert", dealer: "store" };
export default async function Page() {
  const u = await pageUser(), list = await db.many(`select id, kind, title, body, href, read_at, created_at from notifications where user_id = $1 and kind <> 'staff' order by id desc limit 100`, [u.id]);
  return (<><PageHeader title="Notifications" action={list.some((n) => !n.read_at) && <ActionButton size="sm" path="notifications/read" body={{}}>Mark all as read</ActionButton>} />
    {env.vapid && <div className="mb-5"><PushToggle publicKey={env.vapid.publicKey} /></div>}
    {list.length ? <ul className="card stagger divide-y divide-line overflow-hidden">{list.map((n) => { const body = <><span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-blue-soft text-blue-ink"><Icon name={ICON[n.kind] ?? "bell"} size={21} /></span><span className="min-w-0 flex-1"><span className="flex items-baseline justify-between gap-3"><span className={n.read_at ? "font-medium" : "font-bold"}>{n.title}{!n.read_at && <span className="sr-only"> (unread)</span>}</span><time className="shrink-0 text-sm text-muted">{ago(n.created_at)}</time></span><span className="mt-0.5 block text-[0.93rem] text-muted">{n.body}</span></span></>; const c = `flex gap-3.5 px-4 py-4 ${n.read_at ? "" : "bg-blue-soft/55"}`; return <li key={n.id}>{n.href ? <Link href={n.href} className={`${c} transition-colors hover:bg-sunken active:bg-sunken`}>{body}</Link> : <div className={c}>{body}</div>}</li>; })}</ul> : <Empty icon="bell" title="Nothing yet">We will let you know about reviews, reports, transfers and messages.</Empty>}</>);
}
