// Everything an anonymous visitor may learn about a device. Nothing here reads owner details.
import { parseReference, type IdentifierKind } from "@/lib/identifiers";
import { db } from "./db";
import { bad } from "./errors";
import { lookupHash } from "./devices";
import { registries, type ExternalResult } from "./external";
import { limit } from "./ratelimit";

export type PublicResult = {
  reference: string; category: string; icon: string; brand: string; model: string; colour: string | null;
  identification: "manufacturer" | "alternative";
  deviceStatus: "no_report" | "reported_lost" | "reported_stolen" | "under_investigation" | "recovered" | "ownership_disputed";
  /** Who stands behind an active report. An allegation is never presented as a finding. */
  reportBasis: "user_submitted" | "reviewed" | null;
  reportedMonth: string | null;
  ownershipStatus: "verified" | "unverified" | "disputed";
  registeredMonth: string; contactable: boolean; retired: boolean; isSample: boolean;
};
export type PublicCheck = { query: string; results: PublicResult[]; external: ExternalResult[] };

const SELECT = `select d.reference, c.name as category, c.icon, d.brand, d.model, d.colour, d.identification, d.device_status, d.ownership_status,
  to_char(d.created_at,'YYYY-MM') as registered, d.archived_at is not null as retired, d.is_sample, r.status as report_status, r.reviewed, to_char(r.created_at,'YYYY-MM') as reported
  from devices d join device_categories c on c.slug = d.category_slug
  left join device_reports r on r.device_id = d.id and r.status in ('submitted','under_review','confirmed','disputed')`;

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function present(r: any): PublicResult {
  const active = ["reported_lost", "reported_stolen", "under_investigation"].includes(r.device_status);
  return {
    reference: r.reference, category: r.category, icon: r.icon, brand: r.brand, model: r.model, colour: r.colour, identification: r.identification,
    deviceStatus: r.device_status !== "clear" ? r.device_status : r.ownership_status === "disputed" ? "ownership_disputed" : "no_report",
    reportBasis: active ? (r.reviewed && r.report_status === "confirmed" ? "reviewed" : "user_submitted") : null,
    reportedMonth: active ? r.reported : null,
    // Pending and rejected are private to the owner; in public both simply mean "not verified".
    ownershipStatus: r.ownership_status === "verified" ? "verified" : r.ownership_status === "disputed" ? "disputed" : "unverified",
    registeredMonth: r.registered, contactable: active && !r.retired, retired: r.retired, isSample: r.is_sample,
  };
}

async function throttle(ip: string) {
  await limit("check-min", ip, 15, 60);
  await limit("check-day", ip, 200, 86_400);
}
const record = (method: string, matched: boolean) => db.one(`insert into verification_searches (method, matched) values ($1,$2)`, [method, matched]);

export async function checkReference(raw: string, ip: string): Promise<PublicCheck> {
  await throttle(ip);
  const ref = parseReference(raw);
  if (!ref) throw bad("An IDENTRA ID looks like IDT-8K42-M91X.", "bad_reference");
  const rows = await db.many(`${SELECT} where d.reference = $1`, [ref]);
  await record("reference", rows.length > 0);
  return { query: ref, results: rows.map(present), external: [] };
}

export async function checkIdentifier(kind: IdentifierKind, value: string, ip: string): Promise<PublicCheck> {
  await throttle(ip);
  const rows = await db.many(`${SELECT} where d.archived_at is null and d.id in (select device_id from device_identifiers where lookup_hash = $1) order by d.created_at limit 10`, [lookupHash(kind, value)]);
  await record(kind, rows.length > 0);
  const external = await Promise.all(registries.map((r) => r.check(kind, value).catch((): ExternalResult =>
    ({ provider: r.name, status: "unavailable", detail: "This registry did not answer.", checkedAt: new Date().toISOString() }))));
  return { query: `ending ${value.slice(-4)}`, results: rows.map(present), external };
}
