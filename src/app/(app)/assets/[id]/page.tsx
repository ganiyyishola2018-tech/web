import type { Metadata } from "next";
import Link from "next/link";
import QRCode from "qrcode";
import { ActionButton } from "@/components/client";
import { AddFiles, AddIdentifier, Appeal, MoreEvidence, Reveal } from "@/components/device-actions";
import { Icon } from "@/components/icon";
import { Burst } from "@/components/orbit";
import { PlateDeck } from "@/components/plate";
import { Badge, LinkButton, Notice, PageHeader, Row, Rows, Section } from "@/components/ui";
import { env } from "@/lib/env";
import { date } from "@/lib/format";
import { KIND_LABEL, type IdentifierKind } from "@/lib/identifiers";
import { plateData } from "@/lib/plate-data";
import { REGISTRATION_NOTE } from "@/lib/status";
import { deviceDetail } from "@/server/devices";
import { or404 } from "@/server/page";
import { pageUser } from "@/server/session";
export const metadata: Metadata = { title: "Device" };

export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ new?: string }> }) {
  const { id } = await params, isNew = (await searchParams).new === "1";
  const { device: d, identifiers, photos, evidence, verification: v, report, transfer, dispute, history } = await or404(deviceDetail(await pageUser(), id));
  const url = `${env.appUrl}/v/${d.reference}`;
  const qr = await QRCode.toString(url, { type: "svg", margin: 0, errorCorrectionLevel: "M", color: { dark: "#101B32", light: "#FFFFFF" } });
  const o = d.ownership_status, active = !!report, canVerify = ["unverified", "rejected"].includes(o) && !dispute;
  const canTransfer = !active && !dispute && o !== "pending" && o !== "disputed" && !transfer;
  return (
    <>
      {isNew ? <PageHeader title="Your device is registered" sub="Keep the IDENTRA ID with your purchase papers. You can show it to anyone." back={{ href: "/assets", label: "My assets" }} />
        : <p data-still className="mb-4"><Link href="/assets" data-back className="-ml-1 inline-flex min-h-10 items-center gap-1.5 rounded-lg px-1 text-sm font-medium text-muted hover:text-ink"><Icon name="arrow-left" size={18} />My assets</Link></p>}
      {isNew && <div data-still className="relative h-0"><Burst /></div>}<PlateDeck d={plateData({ ...d, photo_id: photos[0]?.id ?? null })} lock={isNew} qr={qr} url={url} />

      <div className="mt-6 grid gap-3 empty:hidden">
        {d.identification === "alternative" && <Notice icon="info" title="Alternative identification">This record is based on photos and markings, not a manufacturer number. Add a number if you find one.</Notice>}
        {report && <Notice tone={report.kind === "stolen" ? "red" : "amber"} icon="flag" title={`Reported ${report.kind}`} action={<LinkButton href={`/reports/${report.reference}`} size="sm" variant="secondary">Track report {report.reference}</LinkButton>}>Anyone who checks this device can see the report.</Notice>}
        {dispute && <Notice tone="amber" icon="scale" title="Someone has raised a claim about this device">Reference {dispute.reference}. Add any proof of purchase you have below. The device cannot be transferred or removed until this is resolved.</Notice>}
        {transfer && <Notice tone="blue" icon="transfer" title={`Waiting for ${transfer.to_email}`} action={<ActionButton size="sm" path={`transfers/${transfer.id}/cancel`} done="Transfer cancelled">Cancel the transfer</ActionButton>}>They have until {date(transfer.expires_at)} to accept. The device stays yours until they do.</Notice>}
      </div>

      <Section title="Ownership">
        <div className="card p-4 sm:p-5">
          {o === "verified" && <p className="flex gap-3"><Icon name="badge-check" className="mt-0.5 shrink-0 text-green-ink" /><span><strong className="block">Your ownership is verified</strong><span className="text-muted">If you sell this device, transfer it so the new owner keeps the verified status.</span></span></p>}
          {o === "pending" && v && <>
            <p className="flex gap-3"><Icon name="clock" className="mt-0.5 shrink-0 text-blue-ink" /><span><strong className="block">{v.status === "more_info" ? "The reviewer needs more evidence" : "A reviewer is checking your evidence"}</strong><span className="text-muted">{v.status === "more_info" ? v.decision_note : `Request ${v.reference}, sent ${date(v.created_at)}.`}{v.dealer_decision && ` The dealer has ${v.dealer_decision === "confirmed" ? "confirmed the sale" : "not confirmed the sale"}.`}</span></span></p>
            {v.status === "more_info" && <MoreEvidence id={v.id} />}
            <ActionButton className="mt-3 -ml-2" variant="ghost" size="sm" path={`verifications/${v.id}/withdraw`} confirm={{ title: "Withdraw this request?", text: "Your device stays registered and unverified. You can send a new request later.", action: "Withdraw" }}>Withdraw request</ActionButton></>}
          {o === "disputed" && <p className="text-muted">Our team is deciding who owns this device. We will notify you.</p>}
          {o === "rejected" && v && <><p className="flex gap-3"><Icon name="circle-x" className="mt-0.5 shrink-0 text-red-ink" /><span><strong className="block">We could not verify your ownership</strong><span className="text-muted">{v.decision_note}</span></span></p>
            <p className="mt-3 text-sm text-muted">{v.appeal_status === "open" ? "Your appeal is with a different reviewer." : v.appeal_status === "denied" ? `Your appeal was not granted. ${v.appeal_note ?? ""}` : "If you think this is wrong, a different reviewer can look again."}</p></>}
          {o === "unverified" && <p><strong className="block">Not verified yet</strong><span className="text-muted">{REGISTRATION_NOTE} Verify it to show buyers and finders that the device is yours.</span></p>}
          {canVerify && <div className="mt-4 flex flex-wrap gap-2"><LinkButton href={`/assets/${id}/verify-ownership`} size="sm">{o === "rejected" ? "Send different evidence" : "Verify ownership"}</LinkButton>{o === "rejected" && v?.status === "rejected" && !v.appeal_status && <Appeal verificationId={v.id} />}</div>}
        </div>
      </Section>

      <Section title="Details"><Rows>
        {identifiers.map((i) => <Row key={i.id} label={i.label || KIND_LABEL[i.kind as IdentifierKind]}><Reveal path={`devices/${id}/identifiers/${i.id}/reveal`} last4={i.last4} /></Row>)}
        <Row label="Category">{d.category}</Row>{d.purchase_date && <Row label="Bought">{date(d.purchase_date)}</Row>}<Row label="Registered">{date(d.created_at)}</Row>
        {d.distinctive_marks && <Row label="Distinctive marks">{d.distinctive_marks}</Row>}{d.details && <Row label="Notes">{d.details}</Row>}
      </Rows>{canVerify && identifiers.length < 6 && <div className="mt-2"><AddIdentifier id={id} brand={d.brand} /></div>}</Section>

      <Section title="Photos and documents" action={<Badge icon="lock">Private</Badge>}>
        {photos.length > 0 && <ul className="mb-3 grid grid-cols-3 gap-2 sm:grid-cols-4">{photos.map((p, i) => <li key={p.id}><a href={`/api/v1/files/${p.id}`} target="_blank" rel="noreferrer" className="block aspect-square overflow-hidden rounded-2xl bg-sunken"><img src={`/api/v1/files/${p.id}`} alt={`Photo ${i + 1} of ${d.name}`} loading="lazy" className="size-full object-cover" /></a></li>)}</ul>}
        {evidence.length > 0 && <ul className="card mb-3 divide-y divide-line">{evidence.map((e) => <li key={e.id}><a href={`/api/v1/files/${e.file_id}`} target="_blank" rel="noreferrer" className="flex items-center gap-3 px-4 py-3 hover:bg-sunken"><Icon name="file" className="text-muted" /><span className="min-w-0 flex-1 truncate font-medium">{e.original_name}</span><span className="text-sm text-muted capitalize">{e.kind}</span></a></li>)}</ul>}
        <AddFiles id={id} />
      </Section>

      <Section title="Manage"><div className="card divide-y divide-line overflow-hidden">
        {!active && <Link href={`/report?device=${id}`} className="flex min-h-16 items-center gap-3 px-4 font-semibold transition-colors hover:bg-sunken active:bg-sunken"><Icon name="flag" className="text-red-ink" />Report lost or stolen<Icon name="chevron-right" className="ml-auto text-muted" /></Link>}
        {canTransfer ? <Link href={`/assets/${id}/transfer`} className="flex min-h-16 items-center gap-3 px-4 font-semibold transition-colors hover:bg-sunken active:bg-sunken"><Icon name="transfer" className="text-blue-ink" />Transfer to a new owner<Icon name="chevron-right" className="ml-auto text-muted" /></Link>
          : !transfer && <p className="flex min-h-14 items-center gap-3 px-4 py-3 text-muted"><Icon name="transfer" className="shrink-0" />Transfers are paused while {active ? "a report is active" : dispute || o === "disputed" ? "a dispute is open" : "ownership is in review"}.</p>}
      </div></Section>

      <Section title="History"><ol className="relative ml-2 border-l-2 border-line">{history.map((h, i) => <li key={i} className="reveal relative pb-5 pl-6 last:pb-0"><span className={`absolute top-1.5 -left-[7px] size-3 rounded-full border-2 border-canvas ${h.kind === "report" ? "bg-red" : h.kind === "verified" ? "bg-green" : h.kind === "dispute" ? "bg-amber" : "bg-blue"}`} /><p className="font-medium">{h.title}</p><p className="text-sm text-muted">{date(h.at)}{h.detail && `, ${h.detail}`}</p></li>)}</ol></Section>
      {!active && !dispute && <div className="mt-10 border-t border-line pt-4"><ActionButton variant="danger-ghost" size="sm" method="DELETE" path={`devices/${id}`} to="/assets" done="Device removed" confirm={{ title: "Remove this device?", text: "Its IDENTRA ID will show as retired, and its numbers become free for someone else to register. If you are selling the device, transfer it instead.", action: "Remove", danger: true }}><Icon name="trash" size={17} />Remove from my account</ActionButton></div>}
    </>
  );
}
