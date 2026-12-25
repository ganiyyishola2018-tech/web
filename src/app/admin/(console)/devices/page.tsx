import Link from "next/link";
import { Head, Pager, pageNo, Search, Table, Tabs, type SP } from "@/components/admin-ui";
import { Badge, SampleTag, StatusBadge } from "@/components/ui";
import { date } from "@/lib/format";
import { DEVICE, OWNERSHIP } from "@/lib/status";
import { searchDevices } from "@/server/admin";
import { pageStaff } from "@/server/session";
export const metadata = { title: "Devices" };
export default async function Page({ searchParams }: { searchParams: SP }) {
  await pageStaff("devices.view");
  const { q = "", show = "all", page } = await searchParams, p = pageNo(page), rows = await searchDevices(q, show, p), base = `/admin/devices?q=${encodeURIComponent(q)}`;
  return <><Head title="Devices" sub="Search by IDENTRA ID, brand, model, or a full IMEI or serial number." /><Search placeholder="IDENTRA ID, brand, model or number" value={q} show={show} /><Tabs base={base} current={show} items={[["all", "All"], ["reported", "Reported"], ["verified", "Verified"], ["pending", "In review"], ["disputed", "Disputed"], ["alternative", "Alternative ID"]]} />
    <Table empty="No devices match" head={["Device", "IDENTRA ID", "Device status", "Ownership", "Registered"]} rows={rows.map((d) => ({ key: d.id, cells: [<Link key="a" href={`/admin/devices/${d.id}`} className="font-semibold hover:underline">{d.brand} {d.model}<span className="block text-sm font-normal text-muted">{d.category}</span></Link>, <span key="b" className="ref">{d.reference}</span>, d.archived_at ? <Badge key="c">Retired</Badge> : <StatusBadge key="c" map={DEVICE} value={d.device_status} />, <span key="d" className="flex gap-1.5"><StatusBadge map={OWNERSHIP} value={d.ownership_status} />{d.identification === "alternative" && <Badge tone="amber">Alternative ID</Badge>}{d.is_sample && <SampleTag />}</span>, date(d.created_at)] }))} /><Pager total={rows[0]?.total ?? 0} page={p} href={`${base}&show=${show}`} /></>;
}
