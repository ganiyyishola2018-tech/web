import Link from "next/link";
import { ClaimBar, Decide, StaffReveal } from "@/components/admin";
import { caseState, Evidence, Head, Signal, Split, Trail } from "@/components/admin-ui";
import { Notice, Row, Rows, StatusBadge } from "@/components/ui";
import { date, isRecent, plural } from "@/lib/format";
import { KIND_LABEL, type IdentifierKind } from "@/lib/identifiers";
import { CASE } from "@/lib/status";
import { verificationCase } from "@/server/admin";
import { or404 } from "@/server/page";
import { pageStaff } from "@/server/session";
export const metadata = { title: "Ownership request" };
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const u = await pageStaff("verifications.decide"), { id } = await params, { v, files, photos, identifiers, reuse, trail } = await or404(verificationCase(id));
  const state = caseState(u, v.assigned_to, ["pending", "more_info"].includes(v.status)), mine = state === "mine", path = `admin/verification/${id}/decide`, own = v.user_id === u.id;
  return (<><Head title={`${v.brand} ${v.model}`} sub={v.reference} back={{ href: "/admin/verifications", label: "Ownership requests" }} action={<StatusBadge map={CASE} value={v.status} />} />
    {own ? <div className="mb-6"><Notice tone="amber" title="This is your own request">A colleague has to review it.</Notice></div> : <ClaimBar type="verification" id={id} state={state} assignee={v.assignee} />}
    <Split side={<>{mine && <Decide actions={[{ label: "Approve ownership", path, body: { decision: "approve" }, variant: "primary", done: "Ownership approved", hint: "The device will show as verified to anyone who checks it." }, { label: "Ask for more evidence", path, body: { decision: "more_info" }, done: "Request sent", hint: "The owner will be asked to add what you described.", noteRequired: true }, { label: "Reject", path, body: { decision: "reject" }, variant: "danger-ghost", done: "Request rejected", hint: "The owner can appeal to a different reviewer.", noteRequired: true }]} />}<Trail items={trail} /></>}>
      <Evidence files={files} unlocked={mine} />
      {photos.length > 0 && <Evidence title="Device photos" files={photos} unlocked={mine} />}
      <section className="card p-5"><h2 className="text-lg font-bold">Signals to check</h2><ul className="mt-3 grid gap-2 text-[0.95rem]"><Signal on={reuse.length > 0}>{reuse.length ? <>The same document is attached to {reuse.map((r) => <Link key={r.id} href={`/admin/devices/${r.id}`} className="ref mx-1 underline">{r.reference}</Link>)}</> : "Documents not seen on another device"}</Signal><Signal on={v.owner_rejections > 0}>{v.owner_rejections ? `${plural(v.owner_rejections, "earlier request")} rejected` : "No earlier rejections"}</Signal><Signal on={isRecent(v.owner_since, 2)}>Account created {date(v.owner_since)}, {plural(v.owner_devices, "device")}</Signal><Signal on={v.identification === "alternative"}>{v.identification === "alternative" ? "No manufacturer number to compare" : "Has a manufacturer number"}</Signal></ul></section>
      <Rows><Row label="Name on the account">{v.owner_name}</Row>{identifiers.map((i) => <Row key={i.id} label={i.label || KIND_LABEL[i.kind as IdentifierKind]}>{mine ? <StaffReveal path={`admin/devices/${v.device_id}/identifiers/${i.id}/reveal`} last4={i.last4} /> : `•••• ${i.last4}`}</Row>)}{v.purchase_date && <Row label="Stated purchase date">{date(v.purchase_date)}</Row>}{v.distinctive_marks && <Row label="Distinctive marks">{v.distinctive_marks}</Row>}{v.dealer_name && <Row label={`Dealer: ${v.dealer_name}`}>{v.dealer_decision ? `${v.dealer_decision === "confirmed" ? "Confirmed the sale" : "Has no record of it"}${v.dealer_note ? `. ${v.dealer_note}` : ""}` : "Has not answered yet"}</Row>}{v.statement && <Row label="Owner's note"><span className="whitespace-pre-wrap">{v.statement}</span></Row>}<Row label="Device record"><Link className="link" href={`/admin/devices/${v.device_id}`}>{v.device_reference}</Link></Row></Rows></Split></>);
}
