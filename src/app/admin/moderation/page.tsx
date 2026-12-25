import Link from "next/link";
import { Decide } from "@/components/admin";
import { Head, Tabs, type SP } from "@/components/admin-ui";
import { Empty, StatusBadge } from "@/components/ui";
import { date } from "@/lib/format";
import { CASE } from "@/lib/status";
import { abuseQueue } from "@/server/admin";
import { can } from "@/server/permissions";
import { pageStaff } from "@/server/session";
export const metadata = { title: "Moderation" };
type M = { body: string; subject: boolean };
export default async function Page({ searchParams }: { searchParams: SP }) {
  const u = await pageStaff("moderation.decide"), { show = "open" } = await searchParams, list = await abuseQueue(show);
  const bubble = (m: M, i: number) => <li key={i} className={`max-w-[85%] rounded-2xl px-4 py-2.5 break-words whitespace-pre-wrap ${m.subject ? "justify-self-start bg-red-soft" : "justify-self-end bg-sunken"}`}><span className="block text-xs font-semibold text-muted">{m.subject ? "Reported person" : "Person who reported"}</span>{m.body}</li>;
  return <><Head title="Moderation" sub="Only conversations that someone reported can be read here." /><Tabs base="/admin/moderation" current={show} items={[["open", "Open"], ["done", "Decided"]]} />{list.length ? <ul className="grid gap-8">{list.map((a) => <li key={a.id}><div className="mb-3 flex flex-wrap items-center justify-between gap-2"><h2 className="text-lg font-bold capitalize">{a.reason} <span className="text-sm font-medium text-muted normal-case">reported {date(a.created_at)}</span></h2><StatusBadge map={CASE} value={a.status} /></div>
    <div className="grid items-start gap-5 xl:grid-cols-[1fr_22rem]"><div className="card p-5"><p className="text-[0.95rem]"><strong>{a.reporter}</strong> reported <strong>{a.subject}</strong>{a.details && `: ${a.details}`}</p><ol className="mt-4 grid gap-2">{bubble({ body: a.opening, subject: a.subject_is_requester }, -1)}{(a.messages ?? []).map(bubble)}</ol>{can(u.staff.role, "users.manage") && <Link href={`/admin/users?q=${encodeURIComponent(a.subject)}`} className="link mt-4 inline-block text-sm">Find {a.subject} to suspend the account</Link>}</div>
    {a.status === "open" ? <Decide noteHint="Kept as an internal note." actions={[{ label: "Record a breach", path: `admin/abuse/${a.id}/decide`, body: { action: "actioned" }, variant: "primary", done: "Recorded", hint: "The conversation stays closed and this person cannot contact the owner about the device again. Suspend the account separately if needed." }, { label: "No breach", path: `admin/abuse/${a.id}/decide`, body: { action: "dismissed" }, done: "Dismissed", hint: "The conversation stays closed." }]} /> : a.decision_note && <p className="card p-5">{a.decision_note}</p>}</div></li>)}</ul> : <Empty icon="circle-check" title="Nothing to moderate" />}</>;
}
