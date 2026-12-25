import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { StartTransfer } from "@/components/forms";
import { PageHeader } from "@/components/ui";
import { deviceDetail } from "@/server/devices";
import { or404 } from "@/server/page";
import { pageUser } from "@/server/session";
export const metadata: Metadata = { title: "Transfer a device" };
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params, { device: d, transfer, report, dispute } = await or404(deviceDetail(await pageUser(), id));
  if (transfer || report || dispute || ["pending", "disputed"].includes(d.ownership_status)) redirect(`/assets/${id}`);
  return <><PageHeader title="Transfer to a new owner" sub={`${d.brand} ${d.model}, ${d.reference}`} back={{ href: `/assets/${id}`, label: d.name }} /><StartTransfer id={id} verified={d.ownership_status === "verified"} /></>;
}
