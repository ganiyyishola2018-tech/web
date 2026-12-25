import { KIND_LABEL, type IdentifierKind } from "@/lib/identifiers";
import { month } from "@/lib/format";
import { DEVICE, DISCLAIMER } from "@/lib/status";
import type { PublicCheck, PublicResult } from "@/server/public";
import { Icon } from "./icon";
import { Badge, cx, LinkButton, SampleTag, Seal, tones } from "./ui";

function explain(r: PublicResult): string {
  const kind = r.deviceStatus === "reported_lost" ? "lost" : "stolen";
  switch (r.deviceStatus) {
    case "reported_lost": case "reported_stolen":
      return r.reportBasis === "reviewed"
        ? `The registered user reported this device ${kind} in ${month(r.reportedMonth!)}, and IDENTRA reviewed the evidence. This is not a court or police finding.`
        : `The registered user reported this device ${kind} in ${month(r.reportedMonth!)}. IDENTRA has not reviewed the report yet, so treat it as an allegation.`;
    case "under_investigation": return "There is a report about this device that someone disputes. Our team is looking into it.";
    case "recovered": return "This device was reported in the past, and the registered user has since marked it as recovered.";
    case "ownership_disputed": return "More than one person says they own this device. Wait for the outcome before buying it.";
    default: return "Nobody has an active report about this device in IDENTRA.";
  }
}
const OWNER = {
  verified: { tone: "green", icon: "badge-check", label: "Verified", text: "IDENTRA reviewed evidence from the registered user. Ask the seller to start an IDENTRA transfer, which only that user can do." },
  unverified: { tone: "neutral", icon: "circle-dashed", label: "Unverified", text: "Someone registered this device, but has not proven that they own it." },
  disputed: { tone: "amber", icon: "scale", label: "Disputed", text: "The ownership of this device is being contested." },
} as const;

export function ResultCard({ r }: { r: PublicResult }) {
  const s = DEVICE[r.deviceStatus], o = OWNER[r.ownershipStatus];
  if (r.retired) return (
    <article className="card p-5"><p className="ref text-lg">{r.reference}</p><h2 className="mt-2 text-xl font-bold">This record has been retired</h2><p className="mt-1 text-muted">Its owner removed the device from IDENTRA, so there is no current status to show. Check the device again with its IMEI or serial number.</p></article>
  );
  return (
    <article className="card stagger overflow-hidden">
      <div className={cx("p-5 pt-6", tones[s.tone])}>
        <Seal icon={s.icon} size={72} className="mb-5" />
        <div><p className="text-sm font-semibold">Device status</p><h2 className="text-[2.1rem] leading-[1.05] font-extrabold tracking-[-0.035em]">{s.label}</h2>
          {r.reportBasis && <p className="mt-2"><span className="inline-flex rounded-lg bg-surface px-2 py-1 text-[0.8rem] font-semibold">{r.reportBasis === "reviewed" ? "Reviewed by IDENTRA" : "User-submitted, not reviewed"}</span></p>}
          <p className="mt-2 text-[0.95rem] text-ink">{explain(r)}</p></div>
      </div>
      <div className="flex gap-3.5 border-t border-line p-5">
        <Icon name={o.icon} size={28} className={cx("mt-0.5 shrink-0", o.tone === "green" ? "text-green-ink" : o.tone === "amber" ? "text-amber-ink" : "text-muted")} />
        <div><p className="text-sm font-semibold text-muted">Ownership status</p><h3 className="text-2xl font-extrabold">{o.label}</h3><p className="mt-1 text-[0.95rem] text-muted">{o.text}</p></div>
      </div>
      <div className="border-t border-line p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3"><span className="grid size-12 place-items-center rounded-xl bg-sunken text-muted"><Icon name={r.icon} size={24} /></span><div><p className="font-semibold">{r.brand} {r.model}</p><p className="text-sm text-muted">{[r.category, r.colour].filter(Boolean).join(", ")}</p></div></div>
          <p className="ref">{r.reference}</p>
        </div>
        <div className="mt-3 flex flex-wrap gap-1.5">{r.isSample && <SampleTag />}{r.identification === "alternative" && <Badge tone="amber" icon="info">Alternative identification only</Badge>}<Badge>Registered {month(r.registeredMonth)}</Badge></div>
        <p className="mt-3 text-sm text-muted">{r.identification === "alternative" ? "This item has no manufacturer number on record. It was described with photos and markings, so the match cannot be confirmed by number." : "Make sure the brand, model and colour match the device in your hand."}</p>
      </div>
      {r.contactable && <div className="grid gap-2 border-t border-line p-5"><p className="font-semibold">Do you have this device?</p><p className="text-sm text-muted">Send its owner a protected message. Neither of you sees the other&apos;s contact details.</p><LinkButton href={`/contact/${r.reference}`} className="mt-1"><Icon name="message" />Contact the owner</LinkButton></div>}
      <div className="border-t border-line px-5 py-4 text-sm"><a href={`/disputes/new?ref=${r.reference}`} className="link inline-block py-1">{r.reportBasis ? "This is my device, or the report is wrong" : "This device belongs to me"}</a></div>
    </article>
  );
}

export const Disclaimer = () => <p className="rounded-2xl bg-sunken p-4 text-sm text-ink">{DISCLAIMER}</p>;

export function Results({ check, kind }: { check: PublicCheck; kind?: IdentifierKind }) {
  const n = check.results.length;
  return (
    <div className="grid gap-4" aria-live="polite">
      {kind && <p className="text-muted">{KIND_LABEL[kind]} {check.query}</p>}
      {n > 1 && <p className="rounded-2xl bg-amber-soft p-4 text-sm font-medium text-amber-ink">{n} records share this number, because different brands can use the same serial. Look for the one that matches your device.</p>}
      {n === 0 && <article className="card p-5 pt-6"><Seal icon="search" size={72} className="text-muted" /><h2 className="mt-5 text-[2.1rem] leading-[1.05] font-extrabold tracking-[-0.035em]">No matching report found</h2><p className="mt-1.5 text-muted">Nobody has registered or reported this number in IDENTRA. That tells you nothing about who owns the device, so ask the seller for proof of purchase.</p></article>}
      {check.results.map((r) => <ResultCard key={r.reference} r={r} />)}
      <Disclaimer />
      <p className="text-sm text-muted">{check.external.length ? check.external.map((e) => `${e.provider}: ${e.detail}`).join(" ") : "Only IDENTRA's own records were checked. No manufacturer, network or police database was searched."}</p>
    </div>
  );
}
