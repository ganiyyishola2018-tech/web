import Link from "next/link";
import { Head, Pager, pageNo, Table, Tabs, type SP } from "@/components/admin-ui";
import { SampleTag, StatusBadge } from "@/components/ui";
import { ago } from "@/lib/format";
import { CASE, OUTCOME } from "@/lib/status";
import { disputeQueue } from "@/server/admin";
import { pageStaff } from "@/server/session";
export const metadata = { title: "Disputes" };
const KIND: Record<string, string> = { ownership: "Ownership", duplicate_identifier: "Number already registered", false_report: "Report is wrong" };
export default async function Page({ searchParams }: { searchParams: SP }) {
  await pageStaff("disputes.decide");
  const { show = "open", page } = await searchParams, p = pageNo(page), rows = await disputeQueue(show, p);
  return <><Head title="Disputes" /><Tabs base="/admin/disputes" current={show} items={[["open", "Open"], ["done", "Decided"]]} /><Table empty="No disputes here" head={["Dispute", "Device", "About", "Status", "Assigned to", "Opened"]} rows={rows.map((x) => ({ key: x.id, cells: [<Link key="a" href={`/admin/disputes/${x.id}`} className="font-semibold whitespace-nowrap hover:underline">{x.reference}</Link>, <span key="b">{x.brand} {x.model} {x.is_sample && <SampleTag />}</span>, KIND[x.kind], <span key="c"><StatusBadge map={CASE} value={x.status} />{x.outcome && <span className="mt-1 block text-sm text-muted">{OUTCOME[x.outcome]}</span>}</span>, x.assignee ?? <span key="n" className="text-muted">Nobody</span>, ago(x.created_at)] }))} /><Pager total={rows[0]?.total ?? 0} page={p} href={`/admin/disputes?show=${show}`} /></>;
}
