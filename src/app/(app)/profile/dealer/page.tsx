import type { Metadata } from "next";
import { DealerApply } from "@/components/profile";
import { Notice, PageHeader, StatusBadge } from "@/components/ui";
import { CASE } from "@/lib/status";
import { myDealer } from "@/server/ownership";
import { pageUser } from "@/server/session";
export const metadata: Metadata = { title: "Dealer account" };
export default async function Page() {
  const d = await myDealer(await pageUser());
  return <><PageHeader title="Authorised dealers" sub="Shops can confirm that they sold a device. A reviewer still makes the final decision." back={{ href: "/profile", label: "Profile" }} />{d && d.status !== "rejected" ? <div className="card flex items-center justify-between gap-3 p-4"><div><p className="font-semibold">{d.business_name}</p><p className="text-sm text-muted">{d.city}</p></div><StatusBadge map={CASE} value={d.status} /></div> : <>{d && <div className="mb-5"><Notice tone="amber" title="Your last application was not approved">You can correct the details and apply again.</Notice></div>}<DealerApply /></>}</>;
}
