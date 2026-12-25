import type { Metadata } from "next";
import Link from "next/link";
import { Icon } from "@/components/icon";
import { Badge, Empty, PageHeader } from "@/components/ui";
import { ago } from "@/lib/format";
import { listThreads } from "@/server/contact";
import { pageUser } from "@/server/session";
export const metadata: Metadata = { title: "Messages" };
export default async function Page() {
  const list = await listThreads(await pageUser());
  return <><PageHeader title="Messages" back={{ href: "/profile", label: "Profile" }} />{list.length ? <ul className="card stagger divide-y divide-line overflow-hidden">{list.map((t) => <li key={t.id}><Link href={`/messages/${t.id}`} className="flex items-center gap-3.5 px-4 py-4 transition-colors hover:bg-sunken active:bg-sunken"><span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-blue-soft text-blue-ink"><Icon name={t.icon} size={21} /></span><span className="min-w-0 flex-1"><span className="block font-semibold">{t.brand} {t.model}</span><span className="block truncate text-sm text-muted">{t.message}</span></span><span className="grid justify-items-end gap-1 text-sm text-muted">{ago(t.last_at ?? t.created_at)}{t.status === "pending" ? <Badge tone="amber">{t.is_owner ? "Needs an answer" : "Waiting"}</Badge> : t.unread > 0 ? <Badge tone="blue">{t.unread} new</Badge> : t.status !== "accepted" && <Badge>{t.status === "rejected" ? "Declined" : "Closed"}</Badge>}</span></Link></li>)}</ul> : <Empty icon="message" title="No messages">When someone finds a device you reported, their message arrives here.</Empty>}</>;
}
