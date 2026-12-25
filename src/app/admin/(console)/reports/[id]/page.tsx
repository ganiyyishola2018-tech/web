import Link from "next/link";
import { ClaimBar, Decide, type Decision } from "@/components/admin";
import { caseState, Evidence, Head, Signal, Split, Trail } from "@/components/admin-ui";
import { Notice, Row, Rows, StatusBadge } from "@/components/ui";
import { date, plural } from "@/lib/format";
import { OWNERSHIP, REPORT } from "@/lib/status";
import { reportCase } from "@/server/admin";
import { or404 } from "@/server/page";
import { pageStaff } from "@/server/session";
export const metadata = { title: "Report" };
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const u = await pageStaff("reports.decide"), { id } = await params, { r, files, trail } = await or404(reportCase(id));
  const state = caseState(u, r.assigned_to, ["submitted", "under_review", "confirmed", "disputed"].includes(r.status)), mine = state === "mine", path = `admin/report/${id}/status`;
  const all: Record<string, Decision> = {
    review: { label: r.status === "confirmed" ? "Reopen the review" : "Mark as under review", path, body: { status: "under_review" }, done: "Report is under review", hint: "The public record says the report has not been reviewed yet." },
    confirm: { label: "Confirm the report", path, body: { status: "confirmed" }, variant: "primary", done: "Report confirmed", hint: "The public record will say that IDENTRA reviewed this report.", noteRequired: true },
    close: { label: "Close, evidence does not support it", path, body: { status: "closed" }, variant: "danger-ghost", done: "Report closed", hint: "The device will no longer show as reported. The owner can appeal.", noteRequired: true } };
  const actions = r.status === "submitted" ? [all.confirm, all.review, all.close] : r.status === "under_review" ? [all.confirm, all.close] : r.status === "confirmed" ? [all.review, all.close] : [];
  return (<><Head title={`${r.brand} ${r.model}, reported ${r.kind}`} sub={r.reference} back={{ href: "/admin/reports", label: "Reports" }} action={<StatusBadge map={REPORT} value={r.status} />} />
    {r.reporter_id === u.id ? <div className="mb-6"><Notice tone="amber" title="This is your own report">A colleague has to review it.</Notice></div> : <ClaimBar type="report" id={id} state={state} assignee={r.assignee} />}
    <Split side={<>{mine && (actions.length ? <Decide actions={actions} /> : <Notice tone="amber" icon="scale" title="This report is disputed">Resolve the dispute to change it.</Notice>)}<Trail items={trail} /></>}>
      <Rows><Row label="Date of incident">{date(r.incident_date)}</Row><Row label="Place">{r.location}</Row><Row label="Police report">{r.police_reference ?? "Not given"}</Row><Row label="What happened"><span className="whitespace-pre-wrap">{r.description}</span></Row><Row label="Reporter">{r.reporter_name}</Row><Row label="Reporter's ownership"><StatusBadge map={OWNERSHIP} value={r.ownership_status} /></Row><Row label="Device record"><Link className="link" href={`/admin/devices/${r.device_id}`}>{r.device_reference}</Link></Row></Rows>
      <Evidence files={files} unlocked={mine} />
      <section className="card p-5"><h2 className="text-lg font-bold">Signals to check</h2><ul className="mt-3 grid gap-2 text-[0.95rem]"><Signal on={r.ownership_status !== "verified"}>{r.ownership_status === "verified" ? "The reporter's ownership is verified" : "The reporter has not proven ownership"}</Signal><Signal on={+r.created_at - +r.registered_at < 86_400_000}>{+r.created_at - +r.registered_at < 86_400_000 ? "Registered less than a day before the report" : "Registered well before the report"}</Signal><Signal on={r.not_upheld > 0}>{r.not_upheld ? `${plural(r.not_upheld, "earlier report")} closed as unsupported` : "No earlier unsupported reports"}</Signal><Signal on={r.other_reports > 2}>{plural(r.other_reports, "other report")} from this account</Signal><Signal on={r.had_other_owner}>{r.had_other_owner ? "The device has had another owner on IDENTRA" : "One owner on record"}</Signal></ul></section></Split></>);
}
