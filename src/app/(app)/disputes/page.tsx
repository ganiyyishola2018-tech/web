import type { Metadata } from "next";
import { Empty, LinkButton, PageHeader, StatusBadge } from "@/components/ui";
import { date } from "@/lib/format";
import { CASE, OUTCOME } from "@/lib/status";
import { myDisputes } from "@/server/reports";
import { pageUser } from "@/server/session";
export const metadata: Metadata = { title: "Disputes" };
export default async function Page() {
  const list = await myDisputes(await pageUser());
  return <><PageHeader title="Disputes" back={{ href: "/profile", label: "Profile" }} action={<LinkButton href="/disputes/new" size="sm">Open a dispute</LinkButton>} />{list.length ? <ul className="grid gap-3">{list.map((x) => <li key={x.reference} className="card p-4"><div className="flex flex-wrap items-start justify-between gap-2"><div><p className="font-semibold">{x.brand} {x.model}</p><p className="text-sm text-muted">{x.reference}, {x.mine ? "opened by you" : "opened by someone else"} on {date(x.created_at)}</p></div><StatusBadge map={CASE} value={x.status} /></div>{x.outcome && <p className="mt-3 border-t border-line pt-3"><strong>{OUTCOME[x.outcome]}.</strong> {x.decision_note}</p>}</li>)}</ul> : <Empty icon="scale" title="No disputes">If someone registered a device that belongs to you, or a report about your device is wrong, open a dispute.</Empty>}</>;
}
