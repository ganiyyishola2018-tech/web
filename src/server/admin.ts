import { decrypt } from "@/lib/crypto";
import { parseReference } from "@/lib/identifiers";
import { audit, review } from "./audit";
import { db, tx } from "./db";
import { bad, conflict, forbidden, notFound } from "./errors";
import { lookupHash } from "./devices";
import { notify } from "./notify";
import type { StaffRole } from "./permissions";
import { limit } from "./ratelimit";
import type { User } from "./session";

export const PAGE = 30;
const page = (n: number) => (Math.max(1, n) - 1) * PAGE;

export async function overview() {
  const [totals, daily, searches] = await Promise.all([
    db.one(`select
      (select count(*) from devices where archived_at is null) as devices,
      (select count(*) from users where status = 'active' and email_verified_at is not null) as users,
      (select count(*) from devices where ownership_status = 'verified' and archived_at is null) as verified,
      (select count(*) from ownership_verifications where status = 'pending') as pending,
      (select count(*) from device_reports where status in ('submitted','under_review','confirmed','disputed') and kind = 'lost') as lost,
      (select count(*) from device_reports where status in ('submitted','under_review','confirmed','disputed') and kind = 'stolen') as stolen,
      (select count(*) from device_reports where status = 'submitted') as new_reports,
      (select count(*) from disputes where status in ('open','investigating')) as disputes,
      (select count(*) from appeals where status = 'open') as appeals,
      (select count(*) from abuse_reports where status = 'open') as abuse,
      (select count(*) from dealers where status = 'pending') as dealers,
      (select count(*) from users where deletion_requested_at is not null and status <> 'deleted') as deletions,
      (select count(*) from device_reports where status = 'recovered' and resolved_at > now() - interval '30 days') as recovered,
      (select count(*) from contact_requests where created_at > now() - interval '30 days') as contacts,
      (select min(created_at) from ownership_verifications where status = 'pending') as oldest_pending`),
    db.many<{ day: string; n: number }>(`select to_char(g, 'YYYY-MM-DD') as day, count(d.id) as n from generate_series(current_date - 29, current_date, '1 day') g
      left join devices d on d.created_at >= g and d.created_at < g + interval '1 day' group by g order by g`),
    db.one(`select count(*) as n, count(*) filter (where matched) as matched from verification_searches where created_at > now() - interval '30 days'`),
  ]);
  return { totals, daily, searches };
}

export async function searchDevices(q: string, filter: string, p: number) {
  const where: string[] = [], params: unknown[] = [PAGE, page(p)];
  const arg = (v: unknown) => `$${params.push(v)}`;
  const s = q.trim();
  if (s) {
    const ref = parseReference(s);
    const like = arg(`%${s.replace(/[%_\\]/g, "\\$&")}%`);
    const hashes = arg((["imei", "serial", "manufacturer_id", "other"] as const).map((k) => lookupHash(k, s)));
    where.push(`(d.reference = ${arg(ref ?? s.toUpperCase())} or d.brand ilike ${like} or d.model ilike ${like} or d.brand || ' ' || d.model ilike ${like} or d.id in (select device_id from device_identifiers where lookup_hash = any(${hashes})))`);
  }
  if (filter === "alternative") where.push(`d.identification = 'alternative'`);
  else if (filter === "reported") where.push(`d.device_status in ('reported_lost','reported_stolen','under_investigation')`);
  else if (["verified", "disputed", "pending"].includes(filter)) where.push(`d.ownership_status = ${arg(filter)}`);
  return db.many(`select d.id, d.reference, d.brand, d.model, d.identification, d.device_status, d.ownership_status, d.created_at, d.archived_at, d.is_sample, c.name as category, count(*) over () as total
    from devices d join device_categories c on c.slug = d.category_slug ${where.length ? `where ${where.join(" and ")}` : ""} order by d.created_at desc limit $1 offset $2`, params);
}

export async function deviceRecord(id: string) {
  const d = await db.one(`select d.*, c.name as category, c.icon, p.full_name as owner_name from devices d join device_categories c on c.slug = d.category_slug join user_profiles p on p.user_id = d.current_owner_id where d.id = $1`, [id]);
  if (!d) throw notFound();
  const [identifiers, owners, reports, verifications, disputes, transfers, trail] = await Promise.all([
    db.many(`select id, kind, label, last4 from device_identifiers where device_id = $1 order by created_at`, [id]),
    db.many(`select o.basis, o.started_at, o.ended_at, o.verified_at, o.user_id, p.full_name from ownership_records o join user_profiles p on p.user_id = o.user_id where device_id = $1 order by started_at desc`, [id]),
    db.many(`select id, reference, kind, status, created_at from device_reports where device_id = $1 order by created_at desc`, [id]),
    db.many(`select id, reference, method, status, created_at from ownership_verifications where device_id = $1 order by created_at desc`, [id]),
    db.many(`select id, reference, kind, status, outcome, created_at from disputes where device_id = $1 order by created_at desc`, [id]),
    db.many(`select status, created_at, decided_at, carried_verification from ownership_transfers where device_id = $1 order by created_at desc`, [id]),
    db.many(`select occurred_at, action, actor_kind from audit_logs where (subject_type = 'device' and subject_id = $1) or data->>'device' = $1 order by id desc limit 40`, [id]),
  ]);
  return { d, identifiers, owners, reports, verifications, disputes, transfers, trail };
}

/** The same number registered under different brand names, which the unique index allows. */
export const duplicates = () => db.many(
  `select encode(i.lookup_hash,'hex') as key, i.kind, max(i.last4) as last4, count(*) as n,
     json_agg(json_build_object('id', d.id, 'reference', d.reference, 'brand', d.brand, 'model', d.model, 'ownership', d.ownership_status, 'status', d.device_status, 'created', d.created_at) order by d.created_at) as devices
   from device_identifiers i join devices d on d.id = i.device_id group by i.lookup_hash, i.kind having count(*) > 1 order by max(d.created_at) desc limit 100`);
export const conflictClaims = () => db.many(
  `select x.id, x.reference, x.status, x.created_at, d.reference as device_reference, d.brand, d.model from disputes x join devices d on d.id = x.device_id where x.kind = 'duplicate_identifier' order by x.created_at desc limit 100`);

export async function staffReveal(staff: User, deviceId: string, identifierId: string, reason: string) {
  if (reason.trim().length < 5) throw bad("Give a reason. It is written to the audit log.");
  await limit("staff-reveal", staff.id, 60, 3600);
  return tx(async (t) => {
    const r = await t.one(`select value_enc from device_identifiers where id = $1 and device_id = $2`, [identifierId, deviceId]);
    if (!r) throw notFound();
    await audit(t, { id: staff.id, kind: "staff" }, "identifier.revealed", ["device", deviceId], { identifier: identifierId, reason });
    return { value: decrypt(r.value_enc, `identifier:${deviceId}`) };
  });
}

// ── case queues
const CASES = {
  verification: { table: "ownership_verifications", party: "user_id", open: "('pending','more_info')" },
  report: { table: "device_reports", party: "reporter_id", open: "('submitted','under_review','confirmed','disputed')" },
  dispute: { table: "disputes", party: "claimant_id", open: "('open','investigating')" },
  appeal: { table: "appeals", party: "user_id", open: "('open')" },
} as const;
export type CaseType = keyof typeof CASES;

/** Claiming is what grants access to a case's evidence, so it is logged and conflicts of interest are refused. */
export async function claimCase(staff: User, type: CaseType, id: string, release = false) {
  const c = CASES[type];
  await tx(async (t) => {
    const r = await t.one(`select * from ${c.table} where id = $1 for update`, [id]);
    if (!r) throw notFound();
    if (r[c.party] === staff.id || r.respondent_id === staff.id) throw forbidden("You are involved in this case, so a colleague has to take it.");
    if (type === "appeal" && r.original_decider === staff.id) throw forbidden("You made the original decision, so a colleague has to take this appeal.");
    const open = await t.one(`select 1 from ${c.table} where id = $1 and status in ${c.open}`, [id]);
    if (!open) throw conflict("This case is closed.");
    if (release ? r.assigned_to !== staff.id : r.assigned_to && r.assigned_to !== staff.id && staff.staff?.role !== "super_admin") throw conflict(release ? "This case is not yours." : "A colleague has already claimed this case.");
    await t.one(`update ${c.table} set assigned_to = $2 where id = $1`, [id, release ? null : staff.id]);
    await review(t, staff.id, type, id, release ? "release" : "claim");
    await audit(t, { id: staff.id, kind: "staff" }, release ? "case.released" : "case.claimed", [type, id]);
  });
}

const trail = (type: string, id: string) => db.many(`select r.action, r.note, r.created_at, p.full_name as staff from admin_reviews r join user_profiles p on p.user_id = r.staff_id where r.subject_type = $1 and r.subject_id = $2 order by r.id desc`, [type, id]);

export const verificationQueue = (status: string, p: number) => db.many(
  `select v.id, v.reference, v.method, v.status, v.created_at, v.dealer_decision, d.brand, d.model, d.is_sample, a.full_name as assignee, count(*) over () as total from ownership_verifications v join devices d on d.id = v.device_id left join user_profiles a on a.user_id = v.assigned_to
   where case when $3 = 'open' then v.status in ('pending','more_info') else v.status not in ('pending','more_info') end order by case when $3 = 'open' then v.created_at end asc, v.created_at desc limit $1 offset $2`, [PAGE, page(p), status]);
export async function verificationCase(id: string) {
  const v = await db.one(`select v.*, d.reference as device_reference, d.brand, d.model, d.colour, d.purchase_date, d.identification, d.distinctive_marks, d.ownership_status, d.device_status, p.full_name as owner_name, a.full_name as assignee, x.business_name as dealer_name, u.created_at as owner_since,
      (select count(*) from devices z where z.current_owner_id = v.user_id and z.archived_at is null) as owner_devices,
      (select count(*) from ownership_verifications z where z.user_id = v.user_id and z.status = 'rejected') as owner_rejections
    from ownership_verifications v join devices d on d.id = v.device_id join users u on u.id = v.user_id join user_profiles p on p.user_id = v.user_id left join user_profiles a on a.user_id = v.assigned_to left join dealers x on x.id = v.dealer_id where v.id = $1`, [id]);
  if (!v) throw notFound();
  const [files, photos, identifiers, reuse] = await Promise.all([
    db.many(`select f.id, f.original_name as name, f.mime, e.kind from ownership_evidence e join files f on f.id = e.file_id where e.verification_id = $1 order by e.created_at`, [id]),
    db.many(`select f.id, f.original_name as name, f.mime, 'photo' as kind from device_photos p join files f on f.id = p.file_id where p.device_id = $1 and f.uploader_id = $2`, [v.device_id, v.user_id]),
    db.many(`select id, kind, label, last4 from device_identifiers where device_id = $1`, [v.device_id]),
    // The identical document used on another device is a strong fraud signal.
    db.many(`select distinct d.id, d.reference from ownership_evidence e join files f on f.id = e.file_id join files g on g.sha256 = f.sha256 and g.id <> f.id join ownership_evidence e2 on e2.file_id = g.id join devices d on d.id = e2.device_id where e.verification_id = $1 and d.id <> $2 limit 10`, [id, v.device_id]),
  ]);
  return { v, files, photos, identifiers, reuse, trail: await trail("verification", id) };
}

export const reportQueue = (status: string, p: number) => db.many(
  `select r.id, r.reference, r.kind, r.status, r.created_at, r.location, d.brand, d.model, d.ownership_status, d.is_sample, a.full_name as assignee, count(*) over () as total from device_reports r join devices d on d.id = r.device_id left join user_profiles a on a.user_id = r.assigned_to
   where case when $3 = 'open' then r.status in ('submitted','under_review','disputed') when $3 = 'confirmed' then r.status = 'confirmed' else r.status in ('recovered','closed') end order by r.created_at desc limit $1 offset $2`, [PAGE, page(p), status]);
export async function reportCase(id: string) {
  const r = await db.one(`select r.*, d.reference as device_reference, d.brand, d.model, d.ownership_status, d.device_status, d.created_at as registered_at, p.full_name as reporter_name, a.full_name as assignee, u.created_at as reporter_since,
      (select count(*) from device_reports z where z.reporter_id = r.reporter_id and z.id <> r.id) as other_reports,
      (select count(*) from device_reports z where z.reporter_id = r.reporter_id and z.closed_reason = 'not_upheld') as not_upheld,
      exists (select 1 from ownership_records o where o.device_id = d.id and o.user_id <> r.reporter_id) as had_other_owner
    from device_reports r join devices d on d.id = r.device_id join users u on u.id = r.reporter_id join user_profiles p on p.user_id = r.reporter_id left join user_profiles a on a.user_id = r.assigned_to where r.id = $1`, [id]);
  if (!r) throw notFound();
  const [files, events] = await Promise.all([
    db.many(`select f.id, f.original_name as name, f.mime, 'evidence' as kind from report_evidence e join files f on f.id = e.file_id where e.report_id = $1`, [id]),
    db.many(`select status, note, by_staff, created_at from report_events where report_id = $1 order by id desc`, [id]),
  ]);
  return { r, files, events, trail: await trail("report", id) };
}

export const disputeQueue = (status: string, p: number) => db.many(
  `select x.id, x.reference, x.kind, x.status, x.outcome, x.created_at, d.brand, d.model, d.is_sample, a.full_name as assignee, count(*) over () as total from disputes x join devices d on d.id = x.device_id left join user_profiles a on a.user_id = x.assigned_to
   where (x.status in ('open','investigating')) = ($3 = 'open') order by x.created_at desc limit $1 offset $2`, [PAGE, page(p), status]);
export async function disputeCase(id: string) {
  const x = await db.one(`select x.*, d.reference as device_reference, d.brand, d.model, d.ownership_status, d.device_status, c.full_name as claimant, r.full_name as respondent, a.full_name as assignee from disputes x join devices d on d.id = x.device_id
    join user_profiles c on c.user_id = x.claimant_id join user_profiles r on r.user_id = x.respondent_id left join user_profiles a on a.user_id = x.assigned_to where x.id = $1`, [id]);
  if (!x) throw notFound();
  const [claimFiles, ownerFiles] = await Promise.all([
    db.many(`select f.id, f.original_name as name, f.mime, 'claimant' as kind from dispute_evidence e join files f on f.id = e.file_id where e.dispute_id = $1`, [id]),
    db.many(`select f.id, f.original_name as name, f.mime, e.kind from ownership_evidence e join files f on f.id = e.file_id where e.device_id = $1 and f.uploader_id = $2`, [x.device_id, x.respondent_id]),
  ]);
  return { x, claimFiles, ownerFiles, trail: await trail("dispute", id) };
}

export const appealQueue = (status: string) => db.many(
  `select a.id, a.reference, a.status, a.reason, a.created_at, a.decision_note, a.assigned_to, a.original_decider, a.verification_id, a.report_id, d.brand, d.model, d.is_sample, p.full_name as assignee, o.full_name as decider,
     coalesce(v.decision_note, (select note from report_events e where e.report_id = r.id and e.by_staff order by e.id desc limit 1)) as original_note
   from appeals a left join ownership_verifications v on v.id = a.verification_id left join device_reports r on r.id = a.report_id join devices d on d.id = coalesce(v.device_id, r.device_id)
   left join user_profiles p on p.user_id = a.assigned_to left join user_profiles o on o.user_id = a.original_decider where (a.status = 'open') = ($1 = 'open') order by a.created_at desc limit 100`, [status]);

// ── people
export async function searchUsers(q: string, filter: string, p: number) {
  return db.many(`select u.id, u.email, p.full_name, u.status, u.created_at, u.email_verified_at, u.deletion_requested_at, u.is_sample, a.role,
      (select count(*) from devices d where d.current_owner_id = u.id and d.archived_at is null) as devices,
      (select count(*) from abuse_reports r where r.subject_id = u.id and r.status <> 'dismissed') as flags, count(*) over () as total
    from users u join user_profiles p on p.user_id = u.id left join admin_users a on a.user_id = u.id and a.active
    where u.status <> 'deleted' and ($3 = '' or u.email ilike $4 or p.full_name ilike $4)
      and case $5 when 'suspended' then u.status = 'suspended' when 'deletion' then u.deletion_requested_at is not null
        when 'flagged' then exists (select 1 from abuse_reports r where r.subject_id = u.id and r.status <> 'dismissed') else true end
    order by u.created_at desc limit $1 offset $2`, [PAGE, page(p), q.trim(), `%${q.trim().replace(/[%_\\]/g, "\\$&")}%`, filter]);
}

export async function suspendUser(staff: User, id: string, suspend: boolean, reason: string) {
  if (id === staff.id) throw forbidden("You cannot suspend yourself.");
  if (suspend && reason.trim().length < 5) throw bad("Give a reason for the suspension.");
  await tx(async (t) => {
    if (await t.one(`select 1 from admin_users where user_id = $1 and active`, [id])) throw conflict("Remove this person's staff role first.");
    const u = await t.one(`update users set status = $2, suspended_reason = $3 where id = $1 and status = $4 returning id`, [id, suspend ? "suspended" : "active", suspend ? reason : null, suspend ? "active" : "suspended"]);
    if (!u) throw conflict("That change does not apply to this account.");
    if (suspend) {
      await t.one(`delete from sessions where user_id = $1`, [id]);
      await t.one(`update ownership_transfers set status = 'cancelled', decided_at = now() where from_user_id = $1 and status = 'pending'`, [id]);
    }
    await review(t, staff.id, "user", id, suspend ? "suspend" : "reinstate", reason);
    await audit(t, { id: staff.id, kind: "staff" }, suspend ? "user.suspended" : "user.reinstated", ["user", id], { reason });
  });
}

export const abuseQueue = (status: string) => db.many(
  `select a.id, a.reason, a.details, a.status, a.decision_note, a.created_at, a.subject_id, s.full_name as subject, r.full_name as reporter, c.message as opening, c.requester_id = a.subject_id as subject_is_requester,
     (select json_agg(json_build_object('body', m.body, 'at', m.created_at, 'subject', m.sender_id = a.subject_id) order by m.id) from (select * from messages where contact_request_id = c.id order by id desc limit 60) m) as messages
   from abuse_reports a join contact_requests c on c.id = a.contact_request_id join user_profiles s on s.user_id = a.subject_id join user_profiles r on r.user_id = a.reporter_id
   where (a.status = 'open') = ($1 = 'open') order by a.created_at desc limit 50`, [status]);

export const listDealers = () => db.many(`select d.*, p.full_name, u.email, (select count(*) from ownership_verifications v where v.dealer_id = d.id and v.dealer_decision is not null) as answered from dealers d join users u on u.id = d.user_id join user_profiles p on p.user_id = d.user_id order by d.status = 'pending' desc, d.created_at desc limit 200`);
export async function decideDealer(staff: User, id: string, status: "authorized" | "rejected" | "suspended") {
  await tx(async (t) => {
    const d = await t.one(`select user_id, status from dealers where id = $1 for update`, [id]);
    if (!d) throw notFound();
    if (d.user_id === staff.id) throw forbidden("You cannot decide your own application.");
    if (d.status === status) throw conflict("Nothing to change.");
    await t.one(`update dealers set status = $2, decided_by = $3, decided_at = now() where id = $1`, [id, status, staff.id]);
    const say = { authorized: "Your dealer account is authorised", rejected: "Your dealer application was not approved", suspended: "Your dealer account was suspended" }[status];
    await notify(t, d.user_id, { kind: "dealer", title: say, body: status === "authorized" ? "You can now confirm purchases for your customers." : "Contact support if you have questions.", href: status === "authorized" ? "/dealer" : "/profile", email: true });
    await review(t, staff.id, "dealer", id, status);
    await audit(t, { id: staff.id, kind: "staff" }, `dealer.${status}`, ["dealer", id]);
  });
}

export const listStaff = () => db.many(`select a.user_id, a.role, a.active, a.created_at, a.totp_confirmed_at is not null as mfa, p.full_name, u.email from admin_users a join users u on u.id = a.user_id join user_profiles p on p.user_id = a.user_id order by a.active desc, a.created_at`);
export async function setStaff(staff: User, i: { email: string; role: StaffRole; active: boolean; resetMfa?: boolean }) {
  await tx(async (t) => {
    const u = await t.one(`select id from users where email = $1 and status = 'active' and email_verified_at is not null`, [i.email]);
    if (!u) throw notFound("No confirmed account uses that email address.");
    if (u.id === staff.id) throw forbidden("Ask another super admin to change your own role.");
    await t.one(`insert into admin_users (user_id, role, active, granted_by) values ($1,$2,$3,$4) on conflict (user_id) do update set role = $2, active = $3,
      totp_secret_enc = case when $5 then null else admin_users.totp_secret_enc end, totp_confirmed_at = case when $5 then null else admin_users.totp_confirmed_at end, totp_last_step = case when $5 then null else admin_users.totp_last_step end`,
      [u.id, i.role, i.active, staff.id, !!i.resetMfa]);
    // A changed role never rides on an old second-factor check.
    await t.one(`update sessions set mfa_at = null where user_id = $1`, [u.id]);
    if (!i.active) for (const { table } of Object.values(CASES)) await t.one(`update ${table} set assigned_to = null where assigned_to = $1`, [u.id]);
    await audit(t, { id: staff.id, kind: "staff" }, "staff.updated", ["user", u.id], { role: i.role, active: i.active, resetMfa: !!i.resetMfa });
  });
}

export const auditTrail = (q: string, p: number) => db.many(
  `select l.id, l.occurred_at, l.actor_kind, l.action, l.subject_type, l.subject_id, l.data, encode(l.hash,'hex') as hash, u.full_name as actor from audit_logs l left join user_profiles u on u.user_id = l.actor_id
   where $3 = '' or l.action ilike $4 or l.subject_id = $3 or l.subject_type = $3 order by l.id desc limit $1 offset $2`, [PAGE, page(p), q.trim(), `%${q.trim().replace(/[%_\\]/g, "\\$&")}%`]);
export const verifyChain = async () => (await db.one(`select audit_verify() as broken, (select max(id) from audit_logs) as length`)) as { broken: number | null; length: number | null };
