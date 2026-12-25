import Link from "next/link";
import { Head, Pager, pageNo, Table, Tabs, type SP } from "@/components/admin-ui";
import { SampleTag, StatusBadge } from "@/components/ui";
import { ago } from "@/lib/format";
import { OWNERSHIP, REPORT } from "@/lib/status";
import { reportQueue } from "@/server/admin";
import { pageStaff } from "@/server/session";
export const metadata = { title: "Lost and stolen reports" };
export default async function Page({ searchParams }: { searchParams: SP }) {
  await pageStaff("reports.decide");
  const { show = "open", page } = await searchParams, p = pageNo(page), rows = await reportQueue(show, p);
  return <><Head title="Lost and stolen reports" sub="A report is an allegation until you confirm it." /><Tabs base="/admin/reports" current={show} items={[["open", "To review"], ["confirmed", "Confirmed"], ["closed", "Recovered and closed"]]} /><Table empty="No reports here" head={["Report", "Device", "Type", "Status", "Reporter's ownership", "Assigned to", "Sent"]} rows={rows.map((r) => ({ key: r.id, cells: [<Link key="a" href={`/admin/reports/${r.id}`} className="font-semibold whitespace-nowrap hover:underline">{r.reference}</Link>, <span key="b">{r.brand} {r.model} {r.is_sample && <SampleTag />}</span>, <span key="k" className="capitalize">{r.kind}</span>, <StatusBadge key="c" map={REPORT} value={r.status} />, <StatusBadge key="o" map={OWNERSHIP} value={r.ownership_status} />, r.assignee ?? <span key="n" className="text-muted">Nobody</span>, ago(r.created_at)] }))} /><Pager total={rows[0]?.total ?? 0} page={p} href={`/admin/reports?show=${show}`} /></>;
}
