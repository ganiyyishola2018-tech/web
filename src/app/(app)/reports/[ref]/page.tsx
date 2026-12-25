import type { Metadata } from "next";
import Link from "next/link";
import { ActionButton } from "@/components/client";
import { Appeal } from "@/components/device-actions";
import { LinkButton, Notice, PageHeader, Row, Rows, Section, StatusBadge } from "@/components/ui";
import { date, dateTime } from "@/lib/format";
import { REPORT } from "@/lib/status";
import { or404 } from "@/server/page";
import { getReport } from "@/server/reports";
import { pageUser } from "@/server/session";
export const metadata: Metadata = { title: "Report" };
const CLOSED: Record<string, string> = { withdrawn_by_owner: "You withdrew this report.", not_upheld: "Our team closed this report because the evidence did not support it.", ownership_changed: "The device was assigned to someone else after a dispute.", resolved: "This report is resolved." };
export default async function Page({ params, searchParams }: { params: Promise<{ ref: string }>; searchParams: Promise<{ new?: string }> }) {
  const { report: r, events, files, contacts } = await or404(getReport(await pageUser(), (await params).ref));
  const open = ["submitted", "under_review", "confirmed"].includes(r.status) && r.owns, path = `reports/${r.reference}/resolve`;
  return (<><PageHeader title={(await searchParams).new === "1" ? "Your report is active" : `Reported ${r.kind}`} sub={<><span className="ref">{r.reference}</span>, {r.brand} {r.model}</>} back={{ href: "/report", label: "Reports" }} action={<StatusBadge map={REPORT} value={r.status} />} />
    <div className="grid gap-3">
      {["submitted", "under_review"].includes(r.status) && <Notice tone="blue" icon="info" title="The public record already shows your report">It is marked as user-submitted until our team reviews it.</Notice>}
      {r.status === "disputed" && <Notice tone="amber" icon="scale" title="Someone disputes this report">An investigator is reviewing both sides. Until then the device shows as under investigation.</Notice>}
      {contacts > 0 && <Notice tone="green" icon="message" title={contacts === 1 ? "Someone wrote to you about this device" : `${contacts} people wrote to you about this device`} action={<LinkButton href="/messages" size="sm">Open messages</LinkButton>} />}
      {r.status === "closed" && <Notice title={CLOSED[r.closed_reason] ?? "Closed"} action={r.closed_reason === "not_upheld" && !r.appeal_status && r.owns ? <Appeal reportReference={r.reference} /> : undefined}>{r.appeal_status === "open" ? "Your appeal is with a different reviewer." : r.appeal_status === "denied" ? `Your appeal was not granted. ${r.appeal_note}` : null}</Notice>}
    </div>
    {open && <Section title="Has something changed?"><div className="grid gap-2 sm:grid-cols-2"><ActionButton variant="primary" path={path} body={{ outcome: "recovered" }} done="Marked as recovered" confirm={{ title: "Do you have it back?", text: "The device will show as recovered. The report stays in its history.", action: "I have it back" }}>I have it back</ActionButton><ActionButton path={path} body={{ outcome: "withdrawn" }} done="Report withdrawn" confirm={{ title: "Withdraw this report?", text: "Use this if the report was a mistake. The device will no longer show as reported.", action: "Withdraw" }}>The report was a mistake</ActionButton></div></Section>}
    <Section title="Progress"><ol className="relative ml-2 border-l-2 border-line">{events.map((e, i) => <li key={i} className="relative pb-5 pl-6 last:pb-0"><span className="absolute top-1.5 -left-[7px] size-3 rounded-full border-2 border-canvas bg-blue" /><p className="font-medium">{REPORT[e.status].label}</p><p className="text-sm text-muted">{dateTime(e.created_at)} UTC</p>{e.note && <p className="mt-1 text-[0.95rem]">{e.note}</p>}</li>)}</ol></Section>
    <Section title="What you told us"><Rows><Row label="Device"><Link className="link" href={r.owns ? `/assets/${r.device_id}` : `/v/${r.device_reference}`}>{r.device_reference}</Link></Row><Row label="Date">{date(r.incident_date)}</Row><Row label="Place">{r.location}</Row>{r.police_reference && <Row label="Police report">{r.police_reference}</Row>}<Row label="Description">{r.description}</Row>{files.length > 0 && <Row label="Evidence">{files.map((f) => <a key={f.id} href={`/api/v1/files/${f.id}`} target="_blank" rel="noreferrer" className="link block">{f.original_name}</a>)}</Row>}</Rows></Section></>);
}
