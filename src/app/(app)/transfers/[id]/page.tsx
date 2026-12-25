import type { Metadata } from "next";
import { ActionButton } from "@/components/client";
import { Icon } from "@/components/icon";
import { DeviceBadges, LinkButton, Notice, PageHeader, Row, Rows, StatusBadge } from "@/components/ui";
import { date } from "@/lib/format";
import { CASE } from "@/lib/status";
import { getTransfer } from "@/server/ownership";
import { or404 } from "@/server/page";
import { pageUser } from "@/server/session";
export const metadata: Metadata = { title: "Transfer" };
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params, x = await or404(getTransfer(await pageUser(), id)), open = x.status === "pending";
  return (<><PageHeader title={x.sender ? "Transfer request" : `${x.from_name} wants to transfer a device to you`} back={{ href: "/home", label: "Home" }} action={!open && <StatusBadge map={CASE} value={x.status} />} />
    <div className="card p-4"><div className="flex items-center gap-4"><span className="grid size-14 place-items-center rounded-xl bg-sunken text-muted"><Icon name={x.icon} size={28} /></span><div><p className="text-lg font-bold">{x.brand} {x.model}</p><p className="ref text-sm">{x.reference}</p></div></div>{open && <div className="mt-4"><DeviceBadges device={x.device_status} ownership={x.ownership_status} /></div>}</div>
    <div className="mt-4"><Rows>{x.identifiers && <Row label="Numbers">{x.identifiers}</Row>}{x.colour && <Row label="Colour">{x.colour}</Row>}{x.sender && <Row label="To">{x.to_email}</Row>}<Row label="Sent">{date(x.created_at)}</Row>{open && <Row label="Expires">{date(x.expires_at)}</Row>}{x.note && <Row label="Message">{x.note}</Row>}</Rows></div>
    {open && !x.sender && <><div className="mt-5"><Notice tone={x.ownership_status === "verified" ? "green" : "amber"} icon={x.ownership_status === "verified" ? "badge-check" : "circle-alert"} title={x.ownership_status === "verified" ? "This owner is verified" : "This owner has not been verified"}>{x.ownership_status === "verified" ? "The verified status passes to you when you accept." : "The device will be in your account as unverified. Ask for the original receipt."} Compare the last digits above with the device in your hand before you accept or pay.</Notice></div>
      <div className="mt-6 grid gap-2 sm:grid-cols-2"><ActionButton variant="primary" path={`transfers/${id}/accept`} to="/assets" done="The device is now in your account" confirm={{ title: "Accept this device?", text: "Only accept if you have the device and the numbers match.", action: "Accept" }}>Accept the device</ActionButton><ActionButton path={`transfers/${id}/decline`} to="/home" done="Transfer declined">Decline</ActionButton></div></>}
    {open && x.sender && <div className="mt-5"><ActionButton path={`transfers/${id}/cancel`} done="Transfer cancelled">Cancel the transfer</ActionButton></div>}
    {!open && <div className="mt-6"><LinkButton href="/assets" variant="secondary">My assets</LinkButton></div>}</>);
}
