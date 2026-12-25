import Link from "next/link";
import { Head, Table } from "@/components/admin-ui";
import { DeviceBadges, Empty, Section, StatusBadge } from "@/components/ui";
import { date } from "@/lib/format";
import { KIND_LABEL, type IdentifierKind } from "@/lib/identifiers";
import { CASE } from "@/lib/status";
import { conflictClaims, duplicates } from "@/server/admin";
import { can } from "@/server/permissions";
import { pageStaff } from "@/server/session";
export const metadata = { title: "Duplicate numbers" };
type D = { id: string; reference: string; brand: string; model: string; ownership: string; status: string };
export default async function Page() {
  const u = await pageStaff("devices.view"), [dups, claims] = await Promise.all([duplicates(), conflictClaims()]), open = can(u.staff.role, "disputes.decide");
  return <><Head title="Duplicate numbers" sub="IDENTRA refuses the same number twice within a brand. These records share a number under different brand names, which can be a coincidence, a typing mistake or a copied number." />
    {dups.length ? <ul className="grid gap-4">{dups.map((x) => <li key={x.key + x.kind} className="card p-5"><h2 className="font-bold">{KIND_LABEL[x.kind as IdentifierKind]} ending {x.last4}, on {x.n} records</h2><ul className="mt-2 divide-y divide-line">{x.devices.map((d: D) => <li key={d.id} className="flex flex-wrap items-center justify-between gap-2 py-3"><Link href={`/admin/devices/${d.id}`} className="font-semibold hover:underline">{d.brand} {d.model} <span className="ref ml-1 text-sm">{d.reference}</span></Link><DeviceBadges device={d.status} ownership={d.ownership} /></li>)}</ul></li>)}</ul> : <Empty icon="circle-check" title="No shared numbers" />}
    <Section title="Claims on numbers already registered"><Table empty="No claims" head={["Dispute", "Device", "Status", "Opened"]} rows={claims.map((c) => ({ key: c.id, cells: [open ? <Link key="a" href={`/admin/disputes/${c.id}`} className="font-semibold hover:underline">{c.reference}</Link> : c.reference, `${c.brand} ${c.model}`, <StatusBadge key="s" map={CASE} value={c.status} />, date(c.created_at)] }))} /></Section></>;
}
