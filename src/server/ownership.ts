import { audit, review } from "./audit";
import { db, tx, type Db } from "./db";
import { bad, conflict, forbidden, notFound } from "./errors";
import { ACTIVE_REPORT, handOver, ownDevice, withReference, type NewDevice } from "./devices";
import { assertOwnFiles } from "./files";
import { notify, sendMail } from "./notify";
import { limit } from "./ratelimit";
import { confirmPassword } from "./accounts";
import type { User } from "./session";

const openDispute = (t: Db, id: string) => t.one(`select reference from disputes where device_id = $1 and status in ('open','investigating') limit 1`, [id]);

// ───────────────────────── verification
export async function submitVerification(u: User, deviceId: string, i: { method: "receipt" | "dealer" | "other"; statement?: string; dealerId?: string; evidence: NewDevice["evidence"]; reuse: string[] }) {
  await limit("verification", u.id, 10, 86_400);
  return tx(async (t) => {
    const d = await ownDevice(t, u.id, deviceId, true);
    if (d.ownership_status === "verified") throw conflict("Ownership of this device is already verified.");
    if (d.ownership_status === "pending") throw conflict("This device already has a request in review.");
    if (d.ownership_status === "disputed" || await openDispute(t, deviceId)) throw conflict("Ownership is under dispute, so it will be decided there.");
    await assertOwnFiles(t, u.id, i.evidence.map((e) => e.fileId));
    const reuse = i.reuse.length ? await t.many(`select e.id from ownership_evidence e join files f on f.id = e.file_id where e.device_id = $1 and f.uploader_id = $2 and e.id = any($3)`, [deviceId, u.id, i.reuse]) : [];
    if (i.method !== "dealer" && !i.evidence.length && !reuse.length) throw bad("Attach at least one document so a reviewer has something to check.", "evidence_required");
    if (i.method === "other" && (i.statement ?? "").trim().length < 20) throw bad("Tell the reviewer what your evidence shows (at least 20 characters).");
    let dealerUser: string | null = null;
    if (i.method === "dealer") {
      const dealer = i.dealerId ? await t.one(`select user_id from dealers where id = $1 and status = 'authorized'`, [i.dealerId]) : null;
      if (!dealer) throw bad("Choose an authorised dealer from the list.");
      if (dealer.user_id === u.id) throw forbidden("You cannot confirm your own purchase.");
      dealerUser = dealer.user_id;
    }
    const v = await withReference("OWN", t, (ref) => t.one<{ id: string; reference: string }>(
      `insert into ownership_verifications (reference, device_id, user_id, method, statement, dealer_id) values ($1,$2,$3,$4,$5,$6) on conflict (reference) do nothing returning id, reference`,
      [ref, deviceId, u.id, i.method, i.statement || null, i.method === "dealer" ? i.dealerId : null]));
    for (const e of i.evidence)
      await t.one(`insert into ownership_evidence (device_id, verification_id, file_id, kind) values ($1,$2,$3,$4) on conflict (device_id, file_id) do update set verification_id = $2`, [deviceId, v.id, e.fileId, e.kind]);
    if (reuse.length) await t.one(`update ownership_evidence set verification_id = $1 where id = any($2)`, [v.id, reuse.map((r) => r.id)]);
    await t.one(`update devices set ownership_status = 'pending' where id = $1`, [deviceId]);
    await notify(t, u.id, { kind: "verification", title: "Ownership request received", body: `${v.reference} is waiting for a reviewer. We will tell you as soon as there is a decision.`, href: `/assets/${deviceId}` });
    if (dealerUser) await notify(t, dealerUser, { kind: "dealer", title: "A customer asked you to confirm a purchase", body: `Request ${v.reference} is waiting for your answer.`, href: "/dealer", email: true });
    await audit(t, { id: u.id, kind: "user" }, "verification.submitted", ["verification", v.id], { device: deviceId, method: i.method });
    return v;
  });
}

export async function addToVerification(u: User, id: string, i: { note?: string; evidence: NewDevice["evidence"] }) {
  await tx(async (t) => {
    const v = await t.one(`select * from ownership_verifications where id = $1 and user_id = $2 for update`, [id, u.id]);
    if (!v) throw notFound();
    if (v.status !== "more_info") throw conflict("The reviewer is not waiting for anything more.");
    if (!i.evidence.length && !i.note?.trim()) throw bad("Add a document or a note for the reviewer.");
    await assertOwnFiles(t, u.id, i.evidence.map((e) => e.fileId));
    for (const e of i.evidence) await t.one(`insert into ownership_evidence (device_id, verification_id, file_id, kind) values ($1,$2,$3,$4) on conflict (device_id, file_id) do update set verification_id = $2`, [v.device_id, id, e.fileId, e.kind]);
    await t.one(`update ownership_verifications set status = 'pending', statement = left(concat_ws(E'\\n\\n', statement, $2::text), 2000) where id = $1`, [id, i.note?.trim() || null]);
    if (v.assigned_to) await notify(t, v.assigned_to, { kind: "staff", title: `${v.reference} has new evidence`, body: "The owner answered your request.", href: `/admin/verifications/${id}` });
    await audit(t, { id: u.id, kind: "user" }, "verification.evidence_added", ["verification", id], { files: i.evidence.length });
  });
}

export async function withdrawVerification(u: User, id: string) {
  await tx(async (t) => {
    const v = await t.one(`select device_id from ownership_verifications where id = $1 and user_id = $2 and status in ('pending','more_info')`, [id, u.id]);
    if (!v) throw notFound("That request is no longer open.");
    await ownDevice(t, u.id, v.device_id, true);
    const done = await t.one(`update ownership_verifications set status = 'withdrawn' where id = $1 and status in ('pending','more_info') returning id`, [id]);
    if (!done) throw conflict("That request was just decided.");
    await t.one(`update devices set ownership_status = 'unverified' where id = $1 and ownership_status = 'pending'`, [v.device_id]);
    await audit(t, { id: u.id, kind: "user" }, "verification.withdrawn", ["verification", id]);
  });
}

export async function setVerified(t: Db, deviceId: string) {
  await t.one(`update devices set ownership_status = 'verified' where id = $1`, [deviceId]);
  await t.one(`update ownership_records set verified_at = coalesce(verified_at, now()) where device_id = $1 and ended_at is null`, [deviceId]);
}

export async function decideVerification(staff: User, id: string, decision: "approve" | "reject" | "more_info", note: string) {
  await tx(async (t) => {
    const head = await t.one(`select device_id from ownership_verifications where id = $1`, [id]);
    if (!head) throw notFound();
    const d = await t.one(`select id, brand, model, ownership_status from devices where id = $1 for update`, [head.device_id]);
    const v = await t.one(`select * from ownership_verifications where id = $1 for update`, [id]);
    if (v.user_id === staff.id) throw forbidden("You cannot review your own request.");
    if (v.assigned_to !== staff.id) throw forbidden("Claim this case before deciding it.");
    if (!["pending", "more_info"].includes(v.status)) throw conflict("This request has already been decided.");
    if (decision !== "approve" && note.trim().length < 10) throw bad("Explain the decision so the owner knows what to do next.");
    if (decision === "approve" && (d.ownership_status === "disputed" || await openDispute(t, d.id))) throw conflict("Ownership is under dispute. Resolve the dispute first.");
    const what = `${d.brand} ${d.model}`;
    if (decision === "more_info") {
      await t.one(`update ownership_verifications set status = 'more_info', decision_note = $2 where id = $1`, [id, note]);
      await notify(t, v.user_id, { kind: "verification", title: "We need a little more evidence", body: `About ${what}: ${note}`, href: `/assets/${d.id}`, email: true });
    } else {
      await t.one(`update ownership_verifications set status = $2, decision_note = $3, decided_by = $4, decided_at = now() where id = $1`, [id, decision === "approve" ? "approved" : "rejected", note || null, staff.id]);
      if (decision === "approve") await setVerified(t, d.id);
      else await t.one(`update devices set ownership_status = 'rejected' where id = $1 and ownership_status = 'pending'`, [d.id]);
      await notify(t, v.user_id, decision === "approve"
        ? { kind: "verification", title: "Ownership verified", body: `Your ownership record for ${what} is now verified.`, href: `/assets/${d.id}`, email: true }
        : { kind: "verification", title: "Ownership not verified", body: `We could not verify ${what}. ${note} You can appeal or send different evidence.`, href: `/assets/${d.id}`, email: true });
    }
    await review(t, staff.id, "verification", id, decision, note);
    await audit(t, { id: staff.id, kind: "staff" }, `verification.${decision}`, ["verification", id], { device: d.id });
  });
}

// ───────────────────────── dealers
export async function applyAsDealer(u: User, i: { businessName: string; registrationNo?: string; city?: string }) {
  await tx(async (t) => {
    const made = await t.one(`insert into dealers (user_id, business_name, registration_no, city) values ($1,$2,$3,$4)
      on conflict (user_id) do update set business_name = $2, registration_no = $3, city = $4, status = 'pending' where dealers.status = 'rejected' returning id`, [u.id, i.businessName, i.registrationNo || null, i.city || null]);
    if (!made) throw conflict("You already have a dealer application.");
    await audit(t, { id: u.id, kind: "user" }, "dealer.applied", ["dealer", made.id]);
  });
}
export const myDealer = (u: User) => db.one(`select id, business_name, city, status from dealers where user_id = $1`, [u.id]);
export const authorizedDealers = () => db.many<{ id: string; business_name: string; city: string | null }>(`select id, business_name, city from dealers where status = 'authorized' order by business_name`);
export const dealerQueue = (u: User) => db.many(
  `select v.id, v.reference, v.statement, v.status, v.dealer_decision, v.dealer_note, v.created_at, d.brand, d.model, d.colour, d.purchase_date,
     (select string_agg(upper(i.kind::text) || ' ending ' || i.last4, ', ') from device_identifiers i where i.device_id = d.id) as identifiers,
     coalesce((select json_agg(json_build_object('id', f.id, 'name', f.original_name)) from ownership_evidence e join files f on f.id = e.file_id where e.verification_id = v.id), '[]') as files
   from ownership_verifications v join dealers x on x.id = v.dealer_id join devices d on d.id = v.device_id
   where x.user_id = $1 and x.status = 'authorized' order by v.dealer_decision is not null, v.created_at desc limit 100`, [u.id]);

/** A dealer's answer is evidence for the reviewer. It does not verify anything by itself. */
export async function dealerAnswer(u: User, id: string, decision: "confirmed" | "declined", note?: string) {
  await tx(async (t) => {
    const v = await t.one(`update ownership_verifications v set dealer_decision = $3, dealer_note = $4, dealer_decided_at = now() from dealers d
      where v.id = $1 and d.id = v.dealer_id and d.user_id = $2 and d.status = 'authorized' and v.dealer_decision is null and v.status in ('pending','more_info') returning v.id`, [id, u.id, decision, note || null]);
    if (!v) throw conflict("This request has already been answered or closed.");
    await audit(t, { id: u.id, kind: "user" }, `dealer.${decision}`, ["verification", id]);
  });
}

// ───────────────────────── transfers
async function assertTransferable(t: Db, deviceId: string, ownership: string) {
  if (await t.one(`select 1 from device_reports where device_id = $1 and status in ${ACTIVE_REPORT}`, [deviceId])) throw conflict("This device has an active report, so it cannot be transferred.", "active_report");
  if (ownership === "disputed" || await openDispute(t, deviceId)) throw conflict("This device has an open dispute, so it cannot be transferred.", "open_dispute");
}

export async function startTransfer(u: User, deviceId: string, i: { email: string; note?: string; password: string }) {
  if (i.email === u.email) throw bad("That is your own email address.");
  await limit("transfer", u.id, 10, 86_400);
  await confirmPassword(u, i.password);
  return tx(async (t) => {
    const d = await ownDevice(t, u.id, deviceId, true);
    await assertTransferable(t, deviceId, d.ownership_status);
    if (d.ownership_status === "pending") throw conflict("Wait for the ownership review to finish, or withdraw it, before transferring.");
    await t.one(`update ownership_transfers set status = 'expired', decided_at = now() where device_id = $1 and status = 'pending' and expires_at <= now()`, [deviceId]);
    if (await t.one(`select 1 from ownership_transfers where device_id = $1 and status = 'pending'`, [deviceId])) throw conflict("A transfer is already waiting for this device.");
    const to = await t.one(`select id from users where email = $1 and status = 'active' and email_verified_at is not null`, [i.email]);
    const x = await t.one<{ id: string }>(`insert into ownership_transfers (device_id, from_user_id, to_email, to_user_id, note) values ($1,$2,$3,$4,$5) returning id`, [deviceId, u.id, i.email, to?.id ?? null, i.note || null]);
    const text = { subject: "A device is being transferred to you", text: `Someone wants to transfer a ${d.brand} ${d.model} to you on IDENTRA.\n\nSign in with this email address to review it. Only accept if you have the device. The request expires in 7 days.`, href: `/transfers/${x!.id}` };
    if (to) await notify(t, to.id, { kind: "transfer", title: text.subject, body: `Review the transfer of ${d.brand} ${d.model}.`, href: text.href, email: true });
    else await sendMail(t, null, { to: i.email, ...text });
    // The sender is not told whether the address has an account.
    await audit(t, { id: u.id, kind: "user" }, "transfer.started", ["transfer", x!.id], { device: deviceId });
    return x!;
  });
}

export async function getTransfer(u: User, id: string) {
  const x = await db.one(`select x.id, x.status, x.note, x.expires_at, x.expires_at <= now() as lapsed, x.created_at, x.carried_verification, x.from_user_id = $2 as sender, x.to_email,
      p.full_name as from_name, d.id as device_id, d.reference, d.brand, d.model, d.colour, d.ownership_status, d.device_status, d.identification, c.icon,
      (select string_agg(upper(i.kind::text) || ' ending ' || i.last4, ', ') from device_identifiers i where i.device_id = d.id) as identifiers
    from ownership_transfers x join devices d on d.id = x.device_id join device_categories c on c.slug = d.category_slug join user_profiles p on p.user_id = x.from_user_id
    where x.id = $1 and (x.from_user_id = $2 or x.to_email = $3)`, [id, u.id, u.email]);
  if (!x) throw notFound("That transfer is not addressed to this account.");
  if (x.status === "pending" && x.lapsed) x.status = "expired";
  return x;
}
export const incomingTransfers = (u: User) => db.many(`select x.id, d.brand, d.model, x.expires_at from ownership_transfers x join devices d on d.id = x.device_id where x.to_email = $1 and x.status = 'pending' and x.expires_at > now() order by x.created_at desc`, [u.email]);

export async function answerTransfer(u: User, id: string, action: "accept" | "decline" | "cancel") {
  return tx(async (t) => {
    const head = await t.one(`select device_id, from_user_id, to_email from ownership_transfers where id = $1`, [id]);
    const allowed = head && (action === "cancel" ? head.from_user_id === u.id : head.to_email === u.email);
    if (!allowed) throw notFound("That transfer is not addressed to this account.");
    // Device first, then transfer: the same lock order everywhere.
    const d = await t.one(`select * from devices where id = $1 for update`, [head.device_id]);
    const x = await t.one(`select *, expires_at <= now() as lapsed from ownership_transfers where id = $1 for update`, [id]);
    if (x.status !== "pending" || x.lapsed) throw conflict("This transfer is no longer open.");
    const what = `${d.brand} ${d.model}`;
    if (action === "accept") {
      if (d.current_owner_id !== x.from_user_id || d.archived_at) throw conflict("The sender no longer owns this device.");
      await assertTransferable(t, d.id, d.ownership_status);
      const verified = d.ownership_status === "verified";
      await t.one(`update ownership_transfers set status = 'accepted', to_user_id = $2, carried_verification = $3, decided_at = now() where id = $1`, [id, u.id, verified]);
      await handOver(t, d.id, u.id, "transfer", verified);
      await notify(t, x.from_user_id, { kind: "transfer", title: "Transfer complete", body: `${what} now belongs to its new owner. It is no longer in your account.`, href: "/assets", email: true });
      await notify(t, u.id, { kind: "transfer", title: "Transfer complete", body: `${what} is now in your account.`, href: `/assets/${d.id}`, email: true });
    } else {
      await t.one(`update ownership_transfers set status = $2, decided_at = now() where id = $1`, [id, action === "decline" ? "declined" : "cancelled"]);
      if (action === "decline") await notify(t, x.from_user_id, { kind: "transfer", title: "Transfer declined", body: `The transfer of ${what} was declined. It stays in your account.`, href: `/assets/${d.id}` });
      else if (x.to_user_id) await notify(t, x.to_user_id, { kind: "transfer", title: "Transfer cancelled", body: `The transfer of ${what} was cancelled by its owner.` });
    }
    await audit(t, { id: u.id, kind: "user" }, `transfer.${action}`, ["transfer", id], { device: d.id });
    return { deviceId: action === "accept" ? d.id as string : null };
  });
}
