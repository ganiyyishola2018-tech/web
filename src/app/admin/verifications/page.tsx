import Link from "next/link";
import { Head, Pager, pageNo, Table, Tabs, type SP } from "@/components/admin-ui";
import { SampleTag, StatusBadge } from "@/components/ui";
import { ago } from "@/lib/format";
import { CASE } from "@/lib/status";
import { verificationQueue } from "@/server/admin";
import { pageStaff } from "@/server/session";
export const metadata = { title: "Ownership requests" };
const METHOD: Record<string, string> = { receipt: "Receipt", dealer: "Dealer", other: "Other evidence" };
export default async function Page({ searchParams }: { searchParams: SP }) {
  await pageStaff("verifications.decide");
  const { show = "open", page } = await searchParams, p = pageNo(page), rows = await verificationQueue(show, p);
  return <><Head title="Ownership requests" sub="Oldest first." /><Tabs base="/admin/verifications" current={show} items={[["open", "Open"], ["done", "Decided"]]} /><Table empty="No requests here" head={["Request", "Device", "Method", "Status", "Assigned to", "Sent"]} rows={rows.map((v) => ({ key: v.id, cells: [<Link key="a" href={`/admin/verifications/${v.id}`} className="font-semibold whitespace-nowrap hover:underline">{v.reference}</Link>, <span key="b">{v.brand} {v.model} {v.is_sample && <SampleTag />}</span>, <span key="m">{METHOD[v.method]}{v.dealer_decision && <span className="block text-sm text-muted">Dealer {v.dealer_decision}</span>}</span>, <StatusBadge key="c" map={CASE} value={v.status} />, v.assignee ?? <span key="n" className="text-muted">Nobody</span>, ago(v.created_at)] }))} /><Pager total={rows[0]?.total ?? 0} page={p} href={`/admin/verifications?show=${show}`} /></>;
}
