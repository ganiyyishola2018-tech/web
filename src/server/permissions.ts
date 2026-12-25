// Who on the staff may do what. Private evidence additionally requires having claimed the case.
export type StaffRole = "super_admin" | "verifier" | "investigator" | "support" | "auditor";
export type Permission =
  | "overview.view" | "devices.view" | "identifiers.reveal" | "evidence.view"
  | "verifications.decide" | "reports.decide" | "disputes.decide" | "appeals.decide"
  | "users.view" | "users.manage" | "moderation.decide" | "dealers.manage" | "staff.manage" | "audit.view";

const GRANTS: Record<StaffRole, Permission[]> = {
  super_admin: ["overview.view", "devices.view", "identifiers.reveal", "evidence.view", "verifications.decide", "reports.decide",
    "disputes.decide", "appeals.decide", "users.view", "users.manage", "moderation.decide", "dealers.manage", "staff.manage", "audit.view"],
  verifier: ["overview.view", "devices.view", "identifiers.reveal", "evidence.view", "verifications.decide", "appeals.decide", "dealers.manage"],
  investigator: ["overview.view", "devices.view", "identifiers.reveal", "evidence.view", "reports.decide", "disputes.decide", "appeals.decide", "moderation.decide"],
  support: ["overview.view", "devices.view", "users.view", "users.manage", "moderation.decide"],
  auditor: ["overview.view", "devices.view", "audit.view"],
};
export const ROLE_LABEL: Record<StaffRole, string> = {
  super_admin: "Super admin", verifier: "Ownership verifier", investigator: "Investigator", support: "Support", auditor: "Auditor",
};
export const can = (role: StaffRole, p: Permission) => GRANTS[role].includes(p);
