import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ActionButton } from "@/components/client";
import { Badge, Empty, PageHeader, Row, Rows } from "@/components/ui";
import { date } from "@/lib/format";
import { dealerQueue } from "@/server/ownership";
import { pageUser } from "@/server/session";
export const metadata: Metadata = { title: "Dealer requests" };
export default async function Page() {
  const u = await pageUser();
  if (!u.isDealer) redirect("/profile/dealer");
  const list = await dealerQueue(u);
  return <><PageHeader title="Dealer requests" sub="Compare each request with your own sales records. Confirm only what you can find." />{list.length ? <ul className="grid gap-4">{list.map((v) => { const open = !v.dealer_decision && ["pending", "more_info"].includes(v.status); return <li key={v.id}><Rows><Row label={v.reference}>{v.dealer_decision ? <Badge tone={v.dealer_decision === "confirmed" ? "green" : "neutral"}>{v.dealer_decision === "confirmed" ? "You confirmed" : "You declined"}</Badge> : open ? <Badge tone="blue">Waiting for you</Badge> : <Badge>Closed</Badge>}</Row><Row label="Device">{v.brand} {v.model}{v.colour && `, ${v.colour}`}</Row>{v.identifiers && <Row label="Numbers">{v.identifiers}</Row>}{v.purchase_date && <Row label="Purchase date">{date(v.purchase_date)}</Row>}{v.statement && <Row label="Customer's note">{v.statement}</Row>}{open && v.files.length > 0 && <Row label="Documents">{v.files.map((f: { id: string; name: string }) => <a key={f.id} className="link block" href={`/api/v1/files/${f.id}`} target="_blank" rel="noreferrer">{f.name}</a>)}</Row>}
    {open && <div className="grid grid-cols-2 gap-2 py-4"><ActionButton path={`dealers/requests/${v.id}`} body={{ decision: "declined" }} note={{ label: "Note for the reviewer", key: "note" }} confirm={{ title: "Decline this request?", text: "Use this if you have no record of the sale.", action: "Decline" }}>No record of it</ActionButton><ActionButton variant="primary" path={`dealers/requests/${v.id}`} body={{ decision: "confirmed" }} note={{ label: "Invoice number or note", key: "note" }} confirm={{ title: "Confirm the sale?", text: "You confirm that your business sold this device to this customer.", action: "Confirm sale" }}>Confirm sale</ActionButton></div>}</Rows></li>; })}</ul> : <Empty icon="store" title="No requests">Customers who bought from you can choose your shop when they verify a device.</Empty>}</>;
}
