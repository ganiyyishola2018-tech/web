import Link from "next/link";
import { StaffReveal } from "@/components/admin";
import { Head, Split } from "@/components/admin-ui";
import { Badge, DeviceBadges, Row, Rows, StatusBadge } from "@/components/ui";
import { date, dateTime } from "@/lib/format";
import { KIND_LABEL, type IdentifierKind } from "@/lib/identifiers";
import { CASE, REPORT } from "@/lib/status";
import { deviceRecord } from "@/server/admin";
import { or404 } from "@/server/page";
import { can } from "@/server/permissions";
import { pageStaff } from "@/server/session";
export const metadata = { title: "Device record" };
const BASIS: Record<string, string> = { registration: "Registered", transfer: "Received by transfer", dispute_resolution: "Assigned after a dispute" };
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const u = await pageStaff("devices.view"), { id } = await params, x = await or404(deviceRecord(id)), { d } = x, names = u.staff.role !== "auditor";
  const cases = [...x.verifications.map((v) => ({ ...v, href: `/admin/verifications/${v.id}`, label: "Ownership request", map: CASE, p: can(u.staff.role, "verifications.decide") })), ...x.reports.map((v) => ({ ...v, href: `/admin/reports/${v.id}`, label: `Reported ${v.kind}`, map: REPORT, p: can(u.staff.role, "reports.decide") })), ...x.disputes.map((v) => ({ ...v, href: `/admin/disputes/${v.id}`, label: "Dispute", map: CASE, p: can(u.staff.role, "disputes.decide") }))].sort((a, b) => +b.created_at - +a.created_at);
  return (<><Head title={`${d.brand} ${d.model}`} sub={<span className="ref">{d.reference}</span>} back={{ href: "/admin/devices", label: "Devices" }} action={<span className="flex flex-wrap gap-1.5">{d.archived_at && <Badge>Retired</Badge>}<DeviceBadges device={d.device_status} ownership={d.ownership_status} /></span>} />
    <Split side={<><section className="card p-5"><h2 className="text-lg font-bold">Ownership history</h2><ol className="mt-3 grid gap-3">{x.owners.map((o, i) => <li key={i} className="text-[0.93rem]"><p className="font-semibold">{!names ? "Owner" : can(u.staff.role, "users.view") ? <Link href={`/admin/users?q=${encodeURIComponent(o.full_name)}`} className="hover:underline">{o.full_name}</Link> : o.full_name}{!o.ended_at && <span className="font-normal text-muted"> (current)</span>}</p><p className="text-sm text-muted">{BASIS[o.basis]} {date(o.started_at)}{o.ended_at && `, until ${date(o.ended_at)}`}</p>{o.verified_at && <p className="text-sm text-green-ink">Verified {date(o.verified_at)}</p>}</li>)}</ol></section>
      <section className="card p-5"><h2 className="text-lg font-bold">Activity</h2><ol className="mt-3 grid gap-2.5 text-[0.93rem]">{x.trail.map((t, i) => <li key={i}>{t.action.replace(/[._]/g, " ")}<span className="block text-sm text-muted">{t.actor_kind}, {dateTime(t.occurred_at)}</span></li>)}</ol></section></>}>
      <Rows>{x.identifiers.map((i) => <Row key={i.id} label={i.label || KIND_LABEL[i.kind as IdentifierKind]}>{can(u.staff.role, "identifiers.reveal") ? <StaffReveal path={`admin/devices/${id}/identifiers/${i.id}/reveal`} last4={i.last4} /> : `•••• ${i.last4}`}</Row>)}<Row label="Identification">{d.identification === "alternative" ? "Alternative (photos and marks)" : "Manufacturer number"}</Row><Row label="Category">{d.category}</Row>{d.colour && <Row label="Colour">{d.colour}</Row>}{d.distinctive_marks && <Row label="Distinctive marks">{d.distinctive_marks}</Row>}<Row label="Registered">{dateTime(d.created_at)} UTC</Row></Rows>
      <section className="card p-5"><h2 className="text-lg font-bold">Cases</h2>{cases.length ? <ul className="mt-2 divide-y divide-line">{cases.map((c) => <li key={c.id} className="flex flex-wrap items-center justify-between gap-2 py-3">{c.p ? <Link href={c.href} className="font-semibold hover:underline">{c.label} {c.reference}</Link> : <span className="font-semibold">{c.label} {c.reference}</span>}<span className="flex items-center gap-3 text-sm text-muted">{date(c.created_at)}<StatusBadge map={c.map} value={c.status} /></span></li>)}</ul> : <p className="mt-2 text-muted">No requests, reports or disputes.</p>}</section>
      {x.transfers.length > 0 && <section className="card p-5"><h2 className="text-lg font-bold">Transfers</h2><ul className="mt-2 divide-y divide-line">{x.transfers.map((t, i) => <li key={i} className="flex items-center justify-between py-3"><span>{date(t.created_at)}</span><StatusBadge map={CASE} value={t.status} /></li>)}</ul></section>}</Split></>);
}
