import { VerifyChain } from "@/components/admin";
import { Head, Pager, pageNo, Search, Table, type SP } from "@/components/admin-ui";
import { dateTime } from "@/lib/format";
import { auditTrail } from "@/server/admin";
import { pageStaff } from "@/server/session";
export const metadata = { title: "Audit log" };
export default async function Page({ searchParams }: { searchParams: SP }) {
  await pageStaff("audit.view");
  const { q = "", page } = await searchParams, p = pageNo(page), rows = await auditTrail(q, p);
  return <><Head title="Audit log" sub="Each entry is linked to the one before it, so an edit or a removal breaks the chain." action={<VerifyChain />} /><Search placeholder="Action or record ID" value={q} /><Table empty="No entries match" head={["Entry", "When (UTC)", "Who", "Action", "Record", "Details"]} rows={rows.map((l) => ({ key: l.id, cells: [<span key="i" title={l.hash} className="tabular-nums">{l.id}</span>, <span key="t" className="whitespace-nowrap">{dateTime(l.occurred_at)}</span>, <span key="w">{l.actor_kind === "staff" ? l.actor : "User"}<span className="block text-sm text-muted capitalize">{l.actor_kind}</span></span>, <span key="a" className="font-medium">{l.action}</span>, <span key="s" className="text-sm">{l.subject_type}<span className="block text-muted" title={l.subject_id}>{l.subject_id?.slice(0, 8)}</span></span>, <span key="d" className="block max-w-64 truncate text-sm text-muted" title={JSON.stringify(l.data)}>{Object.entries(l.data).map(([k, v]) => `${k}: ${String(v).slice(0, 24)}`).join(", ")}</span>] }))} /><Pager total={rows[0]?.total ?? 0} page={p} href={`/admin/audit?q=${encodeURIComponent(q)}`} /></>;
}
