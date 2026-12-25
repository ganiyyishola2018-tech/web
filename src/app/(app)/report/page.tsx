import type { Metadata } from "next";
import Link from "next/link";
import { ReportForm } from "@/components/forms";
import { Icon } from "@/components/icon";
import { Empty, LinkButton, PageHeader, Section, StatusBadge } from "@/components/ui";
import { date } from "@/lib/format";
import { REPORT } from "@/lib/status";
import { listDevices } from "@/server/devices";
import { myReports } from "@/server/reports";
import { pageUser } from "@/server/session";
export const metadata: Metadata = { title: "Report lost or stolen" };
export default async function Page({ searchParams }: { searchParams: Promise<{ device?: string }> }) {
  const u = await pageUser(), [devices, reports, { device }] = await Promise.all([listDevices(u.id), myReports(u), searchParams]);
  const free = devices.filter((d) => !["reported_lost", "reported_stolen", "under_investigation"].includes(d.device_status));
  return (<><PageHeader title="Report lost or stolen" sub="Anyone who checks the device will see your report." />
    {reports.length > 0 && <Section title="Your reports" className="mt-0 mb-8"><ul className="card divide-y divide-line">{reports.map((r) => <li key={r.reference}><Link href={`/reports/${r.reference}`} className="flex items-center gap-3 px-4 py-3.5 hover:bg-sunken"><Icon name={r.icon} size={24} className="shrink-0 text-muted" /><span className="min-w-0 flex-1"><span className="block font-semibold">{r.brand} {r.model}</span><span className="mt-0.5 mb-1.5 block text-sm text-muted"><span className="whitespace-nowrap">{r.reference}</span>, {date(r.created_at)}</span><StatusBadge map={REPORT} value={r.status} /></span><Icon name="chevron-right" size={18} className="shrink-0 text-muted" /></Link></li>)}</ul></Section>}
    {free.length ? <ReportForm devices={free.map((d) => ({ id: d.id, name: d.name, line: d.name === `${d.brand} ${d.model}` ? d.reference : `${d.brand} ${d.model}, ${d.reference}`, icon: d.icon, photoId: d.photo_id }))} initial={free.some((d) => d.id === device) ? device! : free.length === 1 ? free[0].id : null} />
      : <Empty icon="flag" title={devices.length ? "Every device already has a report" : "Register the device first"} action={<LinkButton href="/register">Register a device</LinkButton>}>{devices.length ? "Register another device to report it." : "A report is attached to a registered device. You can register one from its box or receipt, even if it is already missing."}</Empty>}</>);
}
