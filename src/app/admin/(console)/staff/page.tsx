import { ActionButton } from "@/components/client";
import { StaffForm } from "@/components/admin";
import { Head, Table } from "@/components/admin-ui";
import { Badge, Section } from "@/components/ui";
import { date } from "@/lib/format";
import { listStaff } from "@/server/admin";
import { ROLE_LABEL, type StaffRole } from "@/server/permissions";
import { pageStaff } from "@/server/session";
export const metadata = { title: "Staff access" };
const CAN: [string, string][] = [["Ownership verifier", "Ownership requests, appeals, dealers"], ["Investigator", "Reports, disputes, appeals, moderation"], ["Support", "Accounts and moderation. No evidence, no full numbers"], ["Auditor", "The audit log. No personal details, no evidence"], ["Super admin", "Everything, including staff access. Still has to claim a case to open evidence"]];
export default async function Page() {
  const u = await pageStaff("staff.manage");
  return <><Head title="Staff access" sub="Give each person the narrowest role that lets them do their work." /><StaffForm /><Section title="People"><Table empty="No staff" head={["Person", "Role", "Authenticator", "Since", ""]} rows={(await listStaff()).map((s) => { const body = { email: s.email, role: s.role }; return { key: s.user_id, cells: [<span key="a" className="font-semibold">{s.full_name}<span className="block text-sm font-normal text-muted">{s.email}</span></span>, s.active ? ROLE_LABEL[s.role as StaffRole] : <Badge key="r">Access removed</Badge>, s.mfa ? <Badge key="m" tone="green">Set up</Badge> : <Badge key="m" tone="amber">Not set up</Badge>, date(s.created_at), s.user_id === u.id ? null : <span key="z" className="flex justify-end gap-1">{s.active && s.mfa && <ActionButton size="sm" variant="ghost" path="admin/staff" body={{ ...body, active: true, resetMfa: true }} done="Authenticator reset" confirm={{ title: "Reset the authenticator?", text: "Only do this after confirming the person's identity another way.", action: "Reset" }}>Reset authenticator</ActionButton>}<ActionButton size="sm" variant="ghost" path="admin/staff" body={{ ...body, active: !s.active }} done="Access updated" confirm={{ title: s.active ? "Remove staff access?" : "Restore staff access?", text: s.active ? "Their open cases return to the queue." : `They return as ${ROLE_LABEL[s.role as StaffRole]}.`, action: s.active ? "Remove" : "Restore" }}>{s.active ? "Remove access" : "Restore"}</ActionButton></span>] }; })} /></Section>
    <Section title="What each role can do"><dl className="card divide-y divide-line px-5">{CAN.map(([r, t]) => <div key={r} className="grid gap-1 py-3 sm:grid-cols-[12rem_1fr]"><dt className="font-semibold">{r}</dt><dd className="text-muted">{t}</dd></div>)}</dl></Section></>;
}
