// One vocabulary for every status, shared by the app, the public portal and the admin console.
export type Tone = "neutral" | "blue" | "green" | "amber" | "red";
type S = { label: string; tone: Tone; icon: string };

export const OWNERSHIP: Record<string, S> = {
  unverified: { label: "Unverified", tone: "neutral", icon: "circle-dashed" },
  pending: { label: "In review", tone: "blue", icon: "clock" },
  verified: { label: "Verified", tone: "green", icon: "badge-check" },
  rejected: { label: "Not verified", tone: "red", icon: "circle-x" },
  disputed: { label: "Disputed", tone: "amber", icon: "scale" },
};
export const DEVICE: Record<string, S> = {
  clear: { label: "No report", tone: "neutral", icon: "circle-check" },
  no_report: { label: "No matching report found", tone: "neutral", icon: "circle-check" },
  reported_lost: { label: "Reported lost", tone: "amber", icon: "map-pin-off" },
  reported_stolen: { label: "Reported stolen", tone: "red", icon: "triangle-alert" },
  under_investigation: { label: "Under investigation", tone: "amber", icon: "search" },
  recovered: { label: "Recovered", tone: "green", icon: "rotate-ccw" },
  ownership_disputed: { label: "Ownership disputed", tone: "amber", icon: "scale" },
};
export const REPORT: Record<string, S> = {
  submitted: { label: "Report submitted", tone: "blue", icon: "clock" },
  under_review: { label: "Under review", tone: "blue", icon: "search" },
  confirmed: { label: "Confirmed report", tone: "red", icon: "triangle-alert" },
  disputed: { label: "Disputed", tone: "amber", icon: "scale" },
  recovered: { label: "Recovered", tone: "green", icon: "rotate-ccw" },
  closed: { label: "Closed", tone: "neutral", icon: "circle-check" },
};
export const CASE: Record<string, S> = {
  pending: { label: "Pending", tone: "blue", icon: "clock" }, more_info: { label: "Waiting for owner", tone: "amber", icon: "clock" },
  approved: { label: "Approved", tone: "green", icon: "badge-check" }, rejected: { label: "Rejected", tone: "red", icon: "circle-x" }, withdrawn: { label: "Withdrawn", tone: "neutral", icon: "circle-x" },
  open: { label: "Open", tone: "blue", icon: "clock" }, investigating: { label: "Investigating", tone: "amber", icon: "search" },
  resolved: { label: "Resolved", tone: "green", icon: "circle-check" }, dismissed: { label: "Dismissed", tone: "neutral", icon: "circle-x" },
  granted: { label: "Granted", tone: "green", icon: "badge-check" }, denied: { label: "Not granted", tone: "red", icon: "circle-x" }, actioned: { label: "Action taken", tone: "green", icon: "circle-check" },
  accepted: { label: "Accepted", tone: "green", icon: "circle-check" }, declined: { label: "Declined", tone: "neutral", icon: "circle-x" }, cancelled: { label: "Cancelled", tone: "neutral", icon: "circle-x" }, expired: { label: "Expired", tone: "neutral", icon: "clock" }, closed: { label: "Closed", tone: "neutral", icon: "circle-check" },
  authorized: { label: "Authorised", tone: "green", icon: "badge-check" }, suspended: { label: "Suspended", tone: "red", icon: "circle-x" }, active: { label: "Active", tone: "green", icon: "circle-check" },
};
export const OUTCOME: Record<string, string> = {
  upheld_current: "Current owner upheld", reassigned: "Reassigned to the claimant", report_removed: "Report removed", inconclusive: "Inconclusive", dismissed: "Dismissed",
};
export const DISCLAIMER = "No matching report found means this device has no matching report in IDENTRA's records. It does not guarantee that the device is genuine, legally owned or free from reports in external databases.";
export const REGISTRATION_NOTE = "Registration records a device in your account. It is not proof of legal ownership.";
/** Turns an audit action such as "verification.approve" into words for staff. */
const DONE: Record<string, string> = { approve: "approved", reject: "rejected", more_info: "more evidence requested", claim: "claimed", release: "released" };
export function actionLabel(action: string) {
  const [a, ...rest] = action.split("."), t = [a, ...rest.map((x) => DONE[x] ?? x)].join(" ").replace(/_/g, " ");
  return (rest.length ? t : (DONE[action] ?? t)).replace(/^./, (c) => c.toUpperCase());
}
