import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { VerifyOwnership } from "@/components/forms";
import { Notice, PageHeader } from "@/components/ui";
import { deviceDetail } from "@/server/devices";
import { authorizedDealers } from "@/server/ownership";
import { or404 } from "@/server/page";
import { pageUser } from "@/server/session";
export const metadata: Metadata = { title: "Verify ownership" };
export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ new?: string }> }) {
  const { id } = await params, { device: d, evidence } = await or404(deviceDetail(await pageUser(), id));
  if (!["unverified", "rejected"].includes(d.ownership_status)) redirect(`/assets/${id}`);
  return <><PageHeader title="Verify ownership" sub={`${d.brand} ${d.model}, ${d.reference}`} back={{ href: `/assets/${id}`, label: d.name }} />{(await searchParams).new === "1" && <div className="mb-5"><Notice tone="green" icon="check" title={`Registered as ${d.reference}`}>Your device is saved. You can finish this step now or come back later.</Notice></div>}<VerifyOwnership id={id} saved={evidence.map((e) => ({ id: e.id, name: e.original_name }))} dealers={await authorizedDealers()} /></>;
}
