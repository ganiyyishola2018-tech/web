import Link from "next/link";
import { ClaimBar, Decide } from "@/components/admin";
import { caseState, Evidence, Head, Tabs, type SP } from "@/components/admin-ui";
import { Empty, Notice, Row, Rows, StatusBadge } from "@/components/ui";
import { date } from "@/lib/format";
import { CASE } from "@/lib/status";
import { appealQueue, reportCase, verificationCase } from "@/server/admin";
import { pageStaff } from "@/server/session";
export const metadata = { title: "Appeals" };
export default async function Page({ searchParams }: { searchParams: SP }) {
  const u = await pageStaff("appeals.decide"), { show = "open" } = await searchParams, list = await appealQueue(show);
  const files = Object.fromEntries(await Promise.all(list.filter((a) => a.assigned_to === u.id && a.status === "open").map(async (a) => { if (a.verification_id) { const c = await verificationCase(a.verification_id); return [a.id, [...c.files, ...c.photos]]; } return [a.id, (await reportCase(a.report_id)).files]; })));
  return <><Head title="Appeals" sub="Each appeal is decided by someone who did not make the first decision." /><Tabs base="/admin/appeals" current={show} items={[["open", "Open"], ["done", "Decided"]]} />{list.length ? <ul className="grid gap-6">{list.map((a) => { const state = caseState(u, a.assigned_to, a.status === "open"), path = `admin/appeal/${a.id}/decide`; return <li key={a.id}><div className="mb-3 flex flex-wrap items-center justify-between gap-2"><h2 className="text-lg font-bold">{a.brand} {a.model} <span className="text-sm font-medium text-muted">{a.reference}, {date(a.created_at)}</span></h2><StatusBadge map={CASE} value={a.status} /></div>
    {a.original_decider === u.id && a.status === "open" ? <div className="mb-4"><Notice tone="amber" title="You made the original decision">A colleague has to take this appeal.</Notice></div> : <ClaimBar type="appeal" id={a.id} state={state} assignee={a.assignee} />}
    <Rows><Row label="About">{a.verification_id ? "Ownership request" : "Closed report"}{" "}{a.verification_id ? <Link className="link" href={`/admin/verifications/${a.verification_id}`}>Open</Link> : <Link className="link" href={`/admin/reports/${a.report_id}`}>Open</Link>}</Row><Row label={`First decision${a.decider ? `, ${a.decider}` : ""}`}>{a.original_note}</Row><Row label="Reason for the appeal"><span className="whitespace-pre-wrap">{a.reason}</span></Row>{a.decision_note && a.status !== "open" && <Row label="Outcome">{a.decision_note}</Row>}</Rows>
    {state === "mine" && <div className="mt-4 grid items-start gap-4 lg:grid-cols-2"><Evidence files={files[a.id] ?? []} unlocked /><Decide actions={[{ label: "Grant the appeal", path, body: { grant: true }, variant: "primary", done: "Appeal granted", hint: a.verification_id ? "The device becomes verified." : "The report is reopened and assigned to you.", noteRequired: true }, { label: "Do not grant", path, body: { grant: false }, variant: "danger-ghost", done: "Appeal decided", hint: "The first decision stands. This is final.", noteRequired: true }]} /></div>}</li>; })}</ul> : <Empty icon="circle-check" title="No appeals here" />}</>;
}
