import { ActionButton } from "@/components/client";
import { Head, Table } from "@/components/admin-ui";
import { StatusBadge } from "@/components/ui";
import { date } from "@/lib/format";
import { CASE } from "@/lib/status";
import { listDealers } from "@/server/admin";
import { pageStaff } from "@/server/session";
export const metadata = { title: "Dealers" };
export default async function Page() {
  await pageStaff("dealers.manage");
  const act = (id: string, status: string, label: string, variant: "primary" | "ghost", text: string) => <ActionButton key={status} size="sm" variant={variant} path={`admin/dealers/${id}`} body={{ status }} done="Dealer updated" confirm={{ title: `${label} this dealer?`, text, action: label }}>{label}</ActionButton>;
  return <><Head title="Dealers" sub="Check the company registration before you authorise a dealer. Their confirmations are shown to reviewers as evidence." /><Table empty="No dealer applications" head={["Business", "Registration", "Contact", "Status", "Answers", "Applied", ""]} rows={(await listDealers()).map((d) => ({ key: d.id, cells: [<span key="a" className="font-semibold">{d.business_name}<span className="block text-sm font-normal text-muted">{d.city}</span></span>, d.registration_no ?? <span key="r" className="text-muted">Not given</span>, <span key="c">{d.full_name}<span className="block text-sm text-muted">{d.email}</span></span>, <StatusBadge key="s" map={CASE} value={d.status} />, d.answered, date(d.created_at), <span key="z" className="flex justify-end gap-1">{d.status !== "authorized" && act(d.id, "authorized", "Authorise", "primary", "Customers will be able to choose this shop.")}{d.status === "pending" && act(d.id, "rejected", "Reject", "ghost", "They can correct their details and apply again.")}{d.status === "authorized" && act(d.id, "suspended", "Suspend", "ghost", "They will no longer see customer requests.")}</span>] }))} /></>;
}
