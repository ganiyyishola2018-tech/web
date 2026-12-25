import type { Metadata } from "next";
import { EditDevice } from "@/components/forms";
import { PageHeader } from "@/components/ui";
import { deviceDetail } from "@/server/devices";
import { or404 } from "@/server/page";
import { pageUser } from "@/server/session";
export const metadata: Metadata = { title: "Edit device" };
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params, { device: d } = await or404(deviceDetail(await pageUser(), id));
  return <><PageHeader title="Edit details" sub={`The brand, model and numbers of ${d.reference} cannot be changed, because its history depends on them.`} back={{ href: `/assets/${id}`, label: d.name }} /><EditDevice d={{ id, name: d.name, colour: d.colour ?? "", purchaseDate: d.purchase_date ?? "", details: d.details ?? "", marks: d.distinctive_marks ?? "", alternative: d.identification === "alternative" }} /></>;
}
