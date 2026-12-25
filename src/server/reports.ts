import { audit, review } from "./audit";
import { db, tx, type Db } from "./db";
import { bad, conflict, forbidden, notFound } from "./errors";
import { ACTIVE_REPORT, handOver, ownDevice, withReference } from "./devices";
import { assertOwnFiles } from "./files";
import { notify } from "./notify";
import { setVerified } from "./ownership";
import { limit } from "./ratelimit";
import type { User } from "./session";

const event = (t: Db, id: string, status: string, note: string | null, staff = false) =>
  t.one(`insert into report_events (report_id, status, note, by_staff) values ($1,$2,$3,$4)`, [id, status, note, staff]);

export async function createReport(u: User, i: { deviceId: string; kind: "lost" | "stolen"; date: string; location: string; description: string; policeReference?: string; fileIds: string[] }) {
  await limit("report", u.id, 6, 86_400);
  return tx(async (t) => {
    const d = await ownDevice(t, u.id, i.deviceId, true);
    if (await t.one(`select 1 from device_reports where device_id = $1 and status in ${ACTIVE_REPORT}`, [d.id])) throw conflict("This device already has an active report.");
    await assertOwnFiles(t, u.id, i.fileIds);
    // A report stops any transfer in flight.
    const x = await t.one(`update ownership_transfers set status = 'cancelled', decided_at = now() where device_id = $1 and status = 'pending' returning to_user_id`, [d.id]);
    if (x?.to_user_id) await notify(t, x.to_user_id, { kind: "transfer", title: "Transfer cancelled", body: `The transfer of ${d.brand} ${d.model} was cancelled because the device was reported.` });
    const r = await withReference("RPT", t, (ref) => t.one<{ id: string; reference: string }>(
      `insert into device_reports (reference, device_id, reporter_id, kind, incident_date, location, description, police_reference) values ($1,$2,$3,$4,$5,$6,$7,$8) on conflict (reference) do nothing returning id, reference`,
      [ref, d.id, u.id, i.kind, i.date, i.location, i.description, i.policeReference || null]));
    for (const f of i.fileIds) await t.one(`insert into report_evidence (report_id, file_id) values ($1,$2)`, [r.id, f]);
    await t.one(`update devices set device_status = $2 where id = $1`, [d.id, i.kind === "lost" ? "reported_lost" : "reported_stolen"]);
    await event(t, r.id, "submitted", null);
    await notify(t, u.id, { kind: "report", title: "Report submitted", body: `${r.reference} is active. Anyone who checks this device will see that you reported it ${i.kind}.`, href: `/reports/${r.reference}`, email: true });
    await audit(t, { id: u.id, kind: "user" }, "report.submitted", ["report", r.id], { device: d.id, kind: i.kind });
    return r;
  });
}

export const myReports = (u: User) => db.many(
  `select r.reference, r.kind, r.status, r.created_at, d.id as device_id, d.name, d.brand, d.model, c.icon from device_reports r join devices d on d.id = r.device_id join device_categories c on c.slug = d.category_slug
   where r.reporter_id = $1 order by r.created_at desc limit 100`, [u.id]);

export async function getReport(u: User, reference: string) {
  const r = await db.one(`select r.*, d.name, d.brand, d.model, d.reference as device_reference, d.current_owner_id = $2 as owns, c.icon,
      a.status as appeal_status, a.decision_note as appeal_note
    from device_reports r join devices d on d.id = r.device_id join device_categories c on c.slug = d.category_slug left join appeals a on a.report_id = r.id
    where r.reference = $1 and r.reporter_id = $2`, [reference.toUpperCase(), u.id]);
  if (!r) throw notFound("We could not find that report.");
  const [events, files, contacts] = await Promise.all([
    db.many(`select status, note, by_staff, created_at from report_events where report_id = $1 order by id`, [r.id]),
    db.many(`select f.id, f.original_name from report_evidence e join files f on f.id = e.file_id where e.report_id = $1`, [r.id]),
    db.one(`select count(*)::int as n from contact_requests where report_id = $1 and owner_id = $2`, [r.id, u.id]),
  ]);
  return { report: r, events, files, contacts: contacts.n as number };
}

export async function ownerResolve(u: User, reference: string, outcome: "recovered" | "withdrawn", note?: string) {
  await tx(async (t) => {
    const head = await t.one(`select id, device_id from device_reports where reference = $1 and reporter_id = $2`, [reference, u.id]);
    if (!head) throw notFound("We could not find that report.");
    await ownDevice(t, u.id, head.device_id, true);
    const r = await t.one(`select status from device_reports where id = $1 for update`, [head.id]);
    if (r.status === "disputed") throw conflict("This report is under dispute, so only our team can close it.");
    if (!["submitted", "under_review", "confirmed"].includes(r.status)) throw conflict("This report is already closed.");
    const recovered = outcome === "recovered";
    await t.one(`update device_reports set status = $2, closed_reason = $3, resolved_at = now() where id = $1`, [head.id, recovered ? "recovered" : "closed", recovered ? null : "withdrawn_by_owner"]);
    await t.one(`update devices set device_status = $2 where id = $1`, [head.device_id, recovered ? "recovered" : "clear"]);
    await t.one(`update contact_requests set status = 'closed' where report_id = $1 and status = 'pending'`, [head.id]);
    await event(t, head.id, recovered ? "recovered" : "closed", note || null);
    await audit(t, { id: u.id, kind: "user" }, `report.${outcome}`, ["report", head.id], { device: head.device_id });
  });
}

const STAFF_MOVES: Record<string, string[]> = {
  submitted: ["under_review", "confirmed", "closed"], under_review: ["confirmed", "closed"], confirmed: ["under_review", "closed"],
};
export async function staffReportStatus(staff: User, id: string, status: "under_review" | "confirmed" | "closed", note: string) {
  await tx(async (t) => {
    const head = await t.one(`select device_id from device_reports where id = $1`, [id]);
    if (!head) throw notFound();
    const d = await t.one(`select id, brand, model from devices where id = $1 for update`, [head.device_id]);
    const r = await t.one(`select * from device_reports where id = $1 for update`, [id]);
    if (r.reporter_id === staff.id) throw forbidden("You cannot review your own report.");
    if (r.assigned_to !== staff.id) throw forbidden("Claim this case before deciding it.");
    if (r.status === "disputed") throw conflict("Resolve the dispute to change this report.");
    if (!STAFF_MOVES[r.status]?.includes(status)) throw conflict("That change is not possible from the current status.");
    if (note.trim().length < 10 && status !== "under_review") throw bad("Explain the decision (at least 10 characters).");
    const closed = status === "closed";
    await t.one(`update device_reports set status = $2, reviewed = $3, decided_by = $4, closed_reason = $5, resolved_at = case when $6 then now() end where id = $1`,
      [id, status, status === "confirmed", status === "under_review" ? r.decided_by : staff.id, closed ? "not_upheld" : null, closed]);
    if (closed) await t.one(`update devices set device_status = 'clear' where id = $1`, [d.id]);
    await event(t, id, status, note || null, true);
    const say = { under_review: "Your report is being reviewed", confirmed: "Your report was confirmed", closed: "Your report was closed" }[status];
    await notify(t, r.reporter_id, { kind: "report", title: say, body: `${r.reference}, ${d.brand} ${d.model}. ${note}`.trim(), href: `/reports/${r.reference}`, email: status !== "under_review" });
    await review(t, staff.id, "report", id, status, note);
    await audit(t, { id: staff.id, kind: "staff" }, `report.${status}`, ["report", id], { device: d.id });
  });
}

// ───────────────────────── disputes
export async function openDispute(u: User, i: { reference: string; kind: "ownership" | "duplicate_identifier" | "false_report"; statement: string; fileIds: string[] }) {
  await limit("dispute", u.id, 5, 86_400);
  return tx(async (t) => {
    const d = await t.one(`select id, current_owner_id, brand, model from devices where reference = $1 and archived_at is null for update`, [i.reference]);
    if (!d) throw notFound("We could not find that IDENTRA ID.");
    if (d.current_owner_id === u.id) throw bad("This device is already in your account.");
    if (i.kind === "false_report" && !(await t.one(`select 1 from device_reports where device_id = $1 and status in ${ACTIVE_REPORT}`, [d.id]))) throw conflict("This device has no active report to dispute.");
    if (await t.one(`select 1 from disputes where device_id = $1 and claimant_id = $2 and status in ('open','investigating')`, [d.id, u.id])) throw conflict("You already have an open dispute about this device.");
    await assertOwnFiles(t, u.id, i.fileIds);
    const x = await withReference("DSP", t, (ref) => t.one<{ id: string; reference: string }>(
      `insert into disputes (reference, device_id, claimant_id, respondent_id, kind, statement) values ($1,$2,$3,$4,$5,$6) on conflict (reference) do nothing returning id, reference`,
      [ref, d.id, u.id, d.current_owner_id, i.kind, i.statement]));
    for (const f of i.fileIds) await t.one(`insert into dispute_evidence (dispute_id, file_id) values ($1,$2)`, [x.id, f]);
    // The public record does not change on a claim alone. That waits until staff accept it for investigation.
    await notify(t, u.id, { kind: "dispute", title: "Dispute received", body: `${x.reference} is waiting for an investigator.`, href: "/disputes" });
    await audit(t, { id: u.id, kind: "user" }, "dispute.opened", ["dispute", x.id], { device: d.id, kind: i.kind });
    return x;
  });
}
export const myDisputes = (u: User) => db.many(
  `select x.reference, x.kind, x.status, x.outcome, x.decision_note, x.created_at, x.claimant_id = $1 as mine, d.reference as device_reference, d.brand, d.model from disputes x join devices d on d.id = x.device_id
   where x.claimant_id = $1 or (x.respondent_id = $1 and x.prior_ownership_status is not null) order by x.created_at desc limit 50`, [u.id]);

const loadDispute = async (t: Db, staff: User, id: string) => {
  const head = await t.one(`select device_id from disputes where id = $1`, [id]);
  if (!head) throw notFound();
  const d = await t.one(`select * from devices where id = $1 for update`, [head.device_id]);
  const x = await t.one(`select * from disputes where id = $1 for update`, [id]);
  if ([x.claimant_id, x.respondent_id].includes(staff.id)) throw forbidden("You are a party to this dispute.");
  if (x.assigned_to !== staff.id) throw forbidden("Claim this case before deciding it.");
  return { d, x };
};

export async function investigateDispute(staff: User, id: string) {
  await tx(async (t) => {
    const { d, x } = await loadDispute(t, staff, id);
    if (x.status !== "open") throw conflict("This dispute is not waiting to be accepted.");
    if (await t.one(`select 1 from disputes where device_id = $1 and status = 'investigating'`, [d.id])) throw conflict("Another dispute about this device is already being investigated.");
    await t.one(`update disputes set status = 'investigating', prior_ownership_status = $2, prior_device_status = $3 where id = $1`, [id, d.ownership_status, d.device_status]);
    if (x.kind === "false_report") {
      const r = await t.one(`update device_reports set status = 'disputed', reviewed = false where device_id = $1 and status in ('submitted','under_review','confirmed') returning id`, [d.id]);
      if (r) await event(t, r.id, "disputed", null, true);
      await t.one(`update devices set device_status = 'under_investigation' where id = $1 and device_status in ('reported_lost','reported_stolen')`, [d.id]);
    } else {
      await t.one(`update ownership_verifications set status = 'withdrawn' where device_id = $1 and status in ('pending','more_info')`, [d.id]);
      await t.one(`update devices set ownership_status = 'disputed' where id = $1`, [d.id]);
    }
    await t.one(`update ownership_transfers set status = 'cancelled', decided_at = now() where device_id = $1 and status = 'pending'`, [d.id]);
    await notify(t, x.respondent_id, { kind: "dispute", title: "Your device record is being investigated", body: `Someone has raised a claim about ${d.brand} ${d.model} (${x.reference}). Add any proof of purchase you have to the device record.`, href: `/assets/${d.id}`, email: true });
    await notify(t, x.claimant_id, { kind: "dispute", title: "Your dispute is being investigated", body: `An investigator accepted ${x.reference}.`, href: "/disputes" });
    await review(t, staff.id, "dispute", id, "investigate");
    await audit(t, { id: staff.id, kind: "staff" }, "dispute.investigating", ["dispute", id], { device: d.id });
  });
}

export async function resolveDispute(staff: User, id: string, outcome: "upheld_current" | "reassigned" | "report_removed" | "inconclusive" | "dismissed", note: string) {
  if (note.trim().length < 10) throw bad("Explain the decision (at least 10 characters).");
  await tx(async (t) => {
    const { d, x } = await loadDispute(t, staff, id);
    if (outcome === "dismissed" ? x.status !== "open" : x.status !== "investigating") throw conflict(x.status === "open" ? "Accept the dispute for investigation first." : "This dispute is already closed.");
    if (outcome === "report_removed" && x.kind !== "false_report") throw bad("That outcome is only for disputed reports.");
    const report = await t.one(`select id, kind, reporter_id, reference from device_reports where device_id = $1 and status in ${ACTIVE_REPORT} for update`, [d.id]);
    // Close first, so the integrity triggers see the final state.
    await t.one(`update disputes set status = $2, outcome = $3, decision_note = $4, decided_by = $5, decided_at = now() where id = $1`, [id, outcome === "dismissed" ? "dismissed" : "resolved", outcome, note, staff.id]);

    const closeReport = async (reason: string) => {
      if (!report) return;
      await t.one(`update device_reports set status = 'closed', closed_reason = $2, decided_by = $3, resolved_at = now() where id = $1`, [report.id, reason, staff.id]);
      await t.one(`update devices set device_status = 'clear' where id = $1`, [d.id]);
      await event(t, report.id, "closed", note, true);
    };
    const restore = async () => {
      if (x.kind === "false_report" && report) {
        await t.one(`update device_reports set status = 'under_review' where id = $1 and status = 'disputed'`, [report.id]);
        await t.one(`update devices set device_status = $2 where id = $1`, [d.id, report.kind === "lost" ? "reported_lost" : "reported_stolen"]);
        await event(t, report.id, "under_review", note, true);
      }
    };
    if (outcome === "reassigned") {
      await closeReport("ownership_changed");
      await handOver(t, d.id, x.claimant_id, "dispute_resolution", true);
    } else if (outcome === "report_removed") await closeReport("not_upheld");
    else if (outcome === "upheld_current") {
      await restore();
      if (x.kind !== "false_report") {
        if (x.prior_ownership_status === "verified") await setVerified(t, d.id);
        else await t.one(`update devices set ownership_status = case when $2 = 'rejected' then 'rejected' else 'unverified' end::ownership_status where id = $1`, [d.id, x.prior_ownership_status]);
      }
    } else if (outcome === "inconclusive") {
      await restore();
      if (x.kind !== "false_report") {
        await t.one(`update devices set ownership_status = 'unverified' where id = $1`, [d.id]);
        await t.one(`update ownership_records set verified_at = null where device_id = $1 and ended_at is null`, [d.id]);
      }
    }
    await notify(t, x.claimant_id, { kind: "dispute", title: "Dispute decided", body: `${x.reference}: ${note}`, href: outcome === "reassigned" ? `/assets/${d.id}` : "/disputes", email: true });
    if (outcome !== "dismissed") await notify(t, x.respondent_id, { kind: "dispute", title: "Dispute decided", body: `${x.reference}, ${d.brand} ${d.model}: ${note}`, href: "/disputes", email: true });
    await review(t, staff.id, "dispute", id, outcome, note);
    await audit(t, { id: staff.id, kind: "staff" }, `dispute.${outcome}`, ["dispute", id], { device: d.id });
  });
}

// ───────────────────────── appeals
export async function openAppeal(u: User, i: { verificationId?: string; reportReference?: string; reason: string }) {
  return tx(async (t) => {
    const v = i.verificationId ? await t.one(`select id, decided_by from ownership_verifications where id = $1 and user_id = $2 and status = 'rejected'`, [i.verificationId, u.id]) : null;
    const r = i.reportReference ? await t.one(`select id, decided_by from device_reports where reference = $1 and reporter_id = $2 and status = 'closed' and closed_reason = 'not_upheld'`, [i.reportReference, u.id]) : null;
    const s = v ?? r;
    if (!s) throw conflict("Only a rejected request or a report we closed can be appealed.");
    const a = await withReference("APL", t, async (ref) => {
      if (await t.one(`select 1 from appeals where verification_id = $1 or report_id = $2`, [v?.id ?? null, r?.id ?? null])) throw conflict("You have already appealed this decision.");
      return t.one<{ id: string; reference: string }>(`insert into appeals (reference, user_id, verification_id, report_id, reason, original_decider) values ($1,$2,$3,$4,$5,$6) on conflict (reference) do nothing returning id, reference`,
        [ref, u.id, v?.id ?? null, r?.id ?? null, i.reason, s.decided_by]);
    });
    await notify(t, u.id, { kind: "appeal", title: "Appeal received", body: `${a.reference} will be decided by a different reviewer.` });
    await audit(t, { id: u.id, kind: "user" }, "appeal.opened", ["appeal", a.id]);
    return a;
  });
}

export async function decideAppeal(staff: User, id: string, grant: boolean, note: string) {
  if (note.trim().length < 10) throw bad("Explain the decision (at least 10 characters).");
  await tx(async (t) => {
    const head = await t.one(`select coalesce(v.device_id, r.device_id) as device_id from appeals a left join ownership_verifications v on v.id = a.verification_id left join device_reports r on r.id = a.report_id where a.id = $1`, [id]);
    if (!head) throw notFound();
    const d = await t.one(`select * from devices where id = $1 for update`, [head.device_id]);
    const a = await t.one(`select * from appeals where id = $1 for update`, [id]);
    if (a.status !== "open") throw conflict("This appeal is already decided.");
    if (a.user_id === staff.id) throw forbidden("You cannot decide your own appeal.");
    if (a.original_decider === staff.id) throw forbidden("Someone other than the original reviewer must decide this appeal.");
    if (a.assigned_to !== staff.id) throw forbidden("Claim this case before deciding it.");
    let href = `/assets/${d.id}`;
    if (grant && a.verification_id) {
      if (d.current_owner_id !== a.user_id || d.archived_at) throw conflict("This person no longer owns the device.");
      if (!["rejected", "unverified"].includes(d.ownership_status)) throw conflict("The ownership status has changed since the appeal. Review the device record.");
      if (await t.one(`select 1 from disputes where device_id = $1 and status in ('open','investigating')`, [d.id])) throw conflict("Resolve the open dispute first.");
      await t.one(`update ownership_verifications set status = 'approved', decision_note = $2, decided_by = $3, decided_at = now() where id = $1`, [a.verification_id, note, staff.id]);
      await setVerified(t, d.id);
    }
    if (a.report_id) {
      const r = await t.one(`select reference, kind from device_reports where id = $1 for update`, [a.report_id]);
      href = `/reports/${r.reference}`;
      if (grant) {
        if (d.current_owner_id !== a.user_id) throw conflict("This person no longer owns the device.");
        if (await t.one(`select 1 from device_reports where device_id = $1 and status in ${ACTIVE_REPORT}`, [d.id])) throw conflict("The device already has another active report.");
        await t.one(`update device_reports set status = 'under_review', closed_reason = null, resolved_at = null, assigned_to = $2 where id = $1`, [a.report_id, staff.id]);
        await t.one(`update devices set device_status = $2 where id = $1`, [d.id, r.kind === "lost" ? "reported_lost" : "reported_stolen"]);
        await event(t, a.report_id, "under_review", note, true);
      }
    }
    await t.one(`update appeals set status = $2, decided_by = $3, decision_note = $4, decided_at = now() where id = $1`, [id, grant ? "granted" : "denied", staff.id, note]);
    await notify(t, a.user_id, { kind: "appeal", title: grant ? "Your appeal was granted" : "Your appeal was not granted", body: `${a.reference}: ${note}`, href, email: true });
    await review(t, staff.id, "appeal", id, grant ? "grant" : "deny", note);
    await audit(t, { id: staff.id, kind: "staff" }, grant ? "appeal.granted" : "appeal.denied", ["appeal", id]);
  });
}
