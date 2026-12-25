import { AdminNav, type NavItem } from "@/components/admin";
import { db } from "@/server/db";
import { can, ROLE_LABEL, type Permission } from "@/server/permissions";
import { pageStaff } from "@/server/session";
export { consoleMetadata as generateMetadata } from "@/server/session";
export default async function Layout({ children }: { children: React.ReactNode }) {
  const u = await pageStaff("overview.view");
  const c = await db.one(`select (select count(*) from ownership_verifications where status = 'pending') as v, (select count(*) from device_reports where status = 'submitted') as r, (select count(*) from disputes where status in ('open','investigating')) as d, (select count(*) from appeals where status = 'open') as a, (select count(*) from abuse_reports where status = 'open') as m, (select count(*) from dealers where status = 'pending') as x`);
  const all: { title?: string; items: (NavItem & { p: Permission })[] }[] = [
    { items: [{ href: "/admin", label: "Overview", icon: "dashboard", p: "overview.view" }] },
    { title: "Work", items: [{ href: "/admin/verifications", label: "Ownership", icon: "badge-check", p: "verifications.decide", count: c.v }, { href: "/admin/reports", label: "Lost and stolen", icon: "flag", p: "reports.decide", count: c.r }, { href: "/admin/disputes", label: "Disputes", icon: "scale", p: "disputes.decide", count: c.d }, { href: "/admin/appeals", label: "Appeals", icon: "rotate-ccw", p: "appeals.decide", count: c.a }, { href: "/admin/moderation", label: "Moderation", icon: "shield-alert", p: "moderation.decide", count: c.m }, { href: "/admin/dealers", label: "Dealers", icon: "store", p: "dealers.manage", count: c.x }] },
    { title: "Records", items: [{ href: "/admin/devices", label: "Devices", icon: "smartphone", p: "devices.view" }, { href: "/admin/duplicates", label: "Duplicate numbers", icon: "copy", p: "devices.view" }, { href: "/admin/users", label: "Users", icon: "users", p: "users.view" }] },
    { title: "Control", items: [{ href: "/admin/staff", label: "Staff access", icon: "key", p: "staff.manage" }, { href: "/admin/audit", label: "Audit log", icon: "scroll", p: "audit.view" }] },
  ];
  const groups = all.map((g) => ({ title: g.title, items: g.items.filter((i) => can(u.staff.role, i.p)).map(({ p: _p, ...i }) => i) })).filter((g) => g.items.length);
  return <div className="lg:grid lg:min-h-dvh lg:grid-cols-[13.5rem_minmax(0,1fr)] lg:grid-rows-[auto_1fr] lg:[&>header]:col-span-2"><AdminNav groups={groups} who={u.fullName} role={ROLE_LABEL[u.staff.role]} /><main id="main" className="w-full max-w-[90rem] min-w-0 px-4 py-6 sm:px-6 lg:px-8">{children}</main></div>;
}
