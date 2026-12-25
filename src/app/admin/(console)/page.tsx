import Link from "next/link";
import { DailyChart } from "@/components/admin";
import { Head } from "@/components/admin-ui";
import { Icon } from "@/components/icon";
import { ago, plural } from "@/lib/format";
import { overview } from "@/server/admin";
import { db } from "@/server/db";
import { can, type Permission } from "@/server/permissions";
import { pageStaff } from "@/server/session";
export default async function Page() {
  const u = await pageStaff("overview.view"), { totals: t, daily, searches } = await overview(), news = await db.many<{ id: string; title: string; href: string | null; created_at: Date }>(`select id, title, href, created_at from notifications where user_id = $1 and kind = 'staff' and created_at > now() - interval '14 days' order by id desc limit 5`, [u.id]), n = (v: number) => v.toLocaleString("en");
  const queue = ([[t.pending, "ownership requests to review", "/admin/verifications", "verifications.decide", t.oldest_pending && `Oldest: ${ago(t.oldest_pending)}`], [t.new_reports, "new lost or stolen reports", "/admin/reports", "reports.decide"], [t.disputes, "open disputes", "/admin/disputes", "disputes.decide"], [t.appeals, "appeals waiting", "/admin/appeals", "appeals.decide"], [t.abuse, "conversations reported", "/admin/moderation", "moderation.decide"], [t.dealers, "dealer applications", "/admin/dealers", "dealers.manage"], [t.deletions, "account deletions requested", "/admin/users?show=deletion", "users.manage"]] as [number, string, string, Permission, string?][]).filter(([c, , , p]) => c > 0 && can(u.staff.role, p));
  return (<><Head title="Overview" />
    <section aria-label="Totals" className="card grid grid-cols-2 gap-px overflow-hidden bg-line md:grid-cols-3">{[["Registered devices", n(t.devices)], ["Registered users", n(t.users)], ["Verified ownership", n(t.verified), t.devices ? `${Math.round((t.verified / t.devices) * 100)}% of devices` : ""], ["Active lost reports", n(t.lost)], ["Active stolen reports", n(t.stolen)], ["Recovered in 30 days", n(t.recovered), plural(t.contacts, "contact request")]].map(([l, v, s]) => <div key={l} className="bg-surface p-4 sm:p-5"><p className="text-sm text-muted">{l}</p><p className="mt-1 font-display text-3xl font-extrabold tabular-nums">{v}</p>{s && <p className="mt-0.5 text-sm text-muted">{s}</p>}</div>)}</section>
    <div className="mt-6 grid items-start gap-6 lg:grid-cols-[1fr_20rem]">
      <section className="card min-w-0 p-5"><h2 className="mb-4 text-lg font-bold">Registrations per day</h2><DailyChart data={daily} /><p className="mt-3 border-t border-line pt-3 text-sm text-muted">{n(searches.n)} public checks in 30 days, {n(searches.matched)} matched a record.</p></section>
      <div className="grid gap-6"><section className="card p-5"><h2 className="mb-2 text-lg font-bold">Needs attention</h2>{queue.length ? <ul className="-mx-2">{queue.map(([c, l, h, , s]) => <li key={l}><Link href={h} className="flex min-h-12 items-center gap-3 rounded-xl px-2 py-2 hover:bg-sunken"><span className="min-w-8 font-display text-xl font-extrabold tabular-nums">{c}</span><span className="flex-1 text-[0.93rem]">{l}{s && <span className="block text-sm text-muted">{s}</span>}</span><Icon name="chevron-right" size={18} className="text-muted" /></Link></li>)}</ul> : <p className="text-muted">Your queues are clear.</p>}</section>
        {news.length > 0 && <section className="card p-5"><h2 className="mb-2 text-lg font-bold">Updates on your cases</h2><ul className="-mx-2">{news.map((i) => <li key={i.id}><Link href={i.href ?? "/admin"} className="block rounded-xl px-2 py-2 text-[0.93rem] hover:bg-sunken">{i.title}<span className="block text-sm text-muted">{ago(i.created_at)}</span></Link></li>)}</ul></section>}</div></div></>);
}
