import Link from "next/link";
import { ActionButton, } from "@/components/client";
import { ClaimBar, Decide, type Decision } from "@/components/admin";
import { caseState, Evidence, Head, Split, Trail } from "@/components/admin-ui";
import { DeviceBadges, Notice, Row, Rows, StatusBadge } from "@/components/ui";
import { CASE, OUTCOME } from "@/lib/status";
import { disputeCase } from "@/server/admin";
import { or404 } from "@/server/page";
import { pageStaff } from "@/server/session";
export const metadata = { title: "Dispute" };
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const u = await pageStaff("disputes.decide"), { id } = await params, { x, claimFiles, ownerFiles, trail } = await or404(disputeCase(id));
  const state = caseState(u, x.assigned_to, ["open", "investigating"].includes(x.status)), mine = state === "mine", path = `admin/dispute/${id}/resolve`, party = [x.claimant_id, x.respondent_id].includes(u.id);
  const act = (label: string, outcome: string, hint: string, variant?: Decision["variant"]): Decision => ({ label, path, body: { outcome }, hint, variant, done: "Dispute decided", noteRequired: true });
  const actions = x.kind === "false_report" ? [act("Remove the report", "report_removed", "The device will no longer show as reported.", "primary"), act("Keep the report", "upheld_current", "The report returns to review."), act("Reassign the device to the claimant", "reassigned", "The claimant becomes the verified owner. The report is closed and the current owner loses the device.", "danger")]
    : [act("Uphold the current owner", "upheld_current", "The record returns to the status it had before the dispute.", "primary"), act("Reassign to the claimant", "reassigned", "The claimant becomes the verified owner. The current owner loses the device from their account.", "danger"), act("Inconclusive", "inconclusive", "The device stays with the current owner but is no longer verified.")];
  return (<><Head title={`${x.brand} ${x.model}`} sub={x.reference} back={{ href: "/admin/disputes", label: "Disputes" }} action={<StatusBadge map={CASE} value={x.status} />} />
    {party ? <div className="mb-6"><Notice tone="amber" title="You are a party to this dispute">A colleague has to decide it.</Notice></div> : <ClaimBar type="dispute" id={id} state={state} assignee={x.assignee} />}
    <Split side={<>{mine && x.status === "open" && <><section className="card p-5"><h2 className="text-lg font-bold">Accept for investigation?</h2><p className="mt-1 mb-4 text-[0.95rem] text-muted">Until you accept, the public record does not change and the other person is not told. Accepting marks the device publicly and notifies both people.</p><ActionButton variant="primary" className="w-full" path={`admin/dispute/${id}/investigate`} done="Investigation started">Start investigation</ActionButton></section><Decide title="Or dismiss it" actions={[act("Dismiss the claim", "dismissed", "Nothing changes on the record. Only the claimant is told.")]} /></>}{mine && x.status === "investigating" && <Decide actions={actions} noteHint="Both people see this text. Do not include names or private details." />}{x.outcome && <Notice title={OUTCOME[x.outcome]}>{x.decision_note}</Notice>}<Trail items={trail} /></>}>
      <section className="card p-5"><h2 className="text-lg font-bold">What the claimant says</h2><p className="mt-2 whitespace-pre-wrap">{x.statement}</p></section>
      <div className="grid gap-5 lg:grid-cols-2"><Evidence title="Claimant's evidence" files={claimFiles} unlocked={mine} /><Evidence title="Current owner's evidence" files={ownerFiles} unlocked={mine} /></div>
      <Rows><Row label="Claimant">{x.claimant}</Row><Row label={["resolved"].includes(x.status) ? "Owner when opened" : "Current owner"}>{x.respondent}</Row><Row label="Status now"><DeviceBadges device={x.device_status} ownership={x.ownership_status} /></Row><Row label="Device record"><Link className="link" href={`/admin/devices/${x.device_id}`}>{x.device_reference}</Link></Row></Rows></Split></>);
}
