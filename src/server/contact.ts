import { audit, review } from "./audit";
import { db, tx } from "./db";
import { bad, conflict, notFound } from "./errors";
import { notify } from "./notify";
import { limit } from "./ratelimit";
import type { User } from "./session";

export async function requestContact(u: User, i: { reference: string; reason: "found" | "offered_for_sale" | "other"; message: string }) {
  await limit("contact", u.id, 8, 86_400);
  return tx(async (t) => {
    const d = await t.one(`select id, current_owner_id, brand, model, device_status from devices where reference = $1 and archived_at is null for update`, [i.reference]);
    if (!d) throw notFound("We could not find that IDENTRA ID.");
    if (d.current_owner_id === u.id) throw bad("This is your own device.");
    if (!["reported_lost", "reported_stolen", "under_investigation"].includes(d.device_status)) throw conflict("You can only contact the owner of a device with an active report.");
    if (await t.one(`select 1 from abuse_reports a join contact_requests c on c.id = a.contact_request_id where a.subject_id = $1 and c.device_id = $2 and a.status <> 'dismissed'`, [u.id, d.id])) throw conflict("You cannot contact this owner.");
    const r = await t.one(`select id from device_reports where device_id = $1 and status in ('submitted','under_review','confirmed','disputed')`, [d.id]);
    const c = await t.one<{ id: string }>(`insert into contact_requests (device_id, report_id, requester_id, owner_id, reason, message) values ($1,$2,$3,$4,$5,$6)
      on conflict (device_id, requester_id) where status in ('pending','accepted') do nothing returning id`, [d.id, r?.id ?? null, u.id, d.current_owner_id, i.reason, i.message]);
    if (!c) throw conflict("You already have a request open with this owner.");
    await notify(t, d.current_owner_id, { kind: "contact", title: i.reason === "found" ? "Someone may have found your device" : "Someone has information about your device", body: `Review a message about your ${d.brand} ${d.model}. Your contact details stay private.`, href: `/messages/${c.id}`, email: true });
    await audit(t, { id: u.id, kind: "user" }, "contact.requested", ["contact", c.id], { device: d.id });
    return c;
  });
}

const THREAD = `select c.id, c.reason, c.message, c.status, c.created_at, c.owner_id = $1 as is_owner, d.brand, d.model, d.reference, ic.icon,
   (select count(*)::int from messages m where m.contact_request_id = c.id and m.sender_id <> $1 and m.read_at is null) as unread,
   (select max(created_at) from messages m where m.contact_request_id = c.id) as last_at,
   exists (select 1 from abuse_reports a where a.contact_request_id = c.id and a.reporter_id = $1) as reported
   from contact_requests c join devices d on d.id = c.device_id join device_categories ic on ic.slug = d.category_slug`;
export const listThreads = (u: User) => db.many(`${THREAD} where c.owner_id = $1 or c.requester_id = $1 order by coalesce((select max(created_at) from messages m where m.contact_request_id = c.id), c.created_at) desc limit 100`, [u.id]);

export async function getThread(u: User, id: string, after = 0) {
  const c = await db.one(`${THREAD} where c.id = $2 and (c.owner_id = $1 or c.requester_id = $1)`, [u.id, id]);
  if (!c) throw notFound("We could not find that conversation.");
  await db.one(`update messages set read_at = now() where contact_request_id = $1 and sender_id <> $2 and read_at is null`, [id, u.id]);
  const messages = await db.many<{ id: number; body: string; mine: boolean; created_at: Date }>(`select id, body, sender_id = $2 as mine, created_at from messages where contact_request_id = $1 and id > $3 order by id limit 500`, [id, u.id, after]);
  return { thread: c, messages };
}

export async function answerContact(u: User, id: string, action: "accept" | "reject" | "close") {
  await tx(async (t) => {
    const c = await t.one(`select * from contact_requests where id = $1 and (owner_id = $2 or (requester_id = $2 and $3)) for update`, [id, u.id, action === "close"]);
    if (!c) throw notFound();
    if (action === "close" ? !["pending", "accepted"].includes(c.status) : c.status !== "pending") throw conflict("This request has already been answered.");
    const status = { accept: "accepted", reject: "rejected", close: "closed" }[action];
    await t.one(`update contact_requests set status = $2, decided_at = now() where id = $1`, [id, status]);
    if (action === "accept") await notify(t, c.requester_id, { kind: "contact", title: "The owner accepted your request", body: "You can now exchange messages in the app.", href: `/messages/${id}`, email: true });
    if (action === "reject") await notify(t, c.requester_id, { kind: "contact", title: "The owner declined your request", body: "Thank you for getting in touch. If you have the device, consider handing it to the police.", href: `/messages/${id}` });
    await audit(t, { id: u.id, kind: "user" }, `contact.${action}`, ["contact", id]);
  });
}

export async function sendMessage(u: User, id: string, body: string) {
  await limit("message", u.id, 30, 300);
  return tx(async (t) => {
    const c = await t.one(`select owner_id, requester_id, status from contact_requests where id = $1 and (owner_id = $2 or requester_id = $2) for share`, [id, u.id]);
    if (!c) throw notFound();
    if (c.status !== "accepted") throw conflict("This conversation is not open.");
    const other = c.owner_id === u.id ? c.requester_id : c.owner_id;
    const quiet = await t.one(`select 1 from messages where contact_request_id = $1 and sender_id = $2 and read_at is null limit 1`, [id, u.id]);
    const m = await t.one(`insert into messages (contact_request_id, sender_id, body) values ($1,$2,$3) returning id, body, created_at, true as mine`, [id, u.id, body]);
    if (!quiet) await notify(t, other, { kind: "message", title: "New message about a device", body: "Open the conversation to read it.", href: `/messages/${id}` });
    return m;
  });
}

export async function reportAbuse(u: User, id: string, reason: string, details?: string) {
  await tx(async (t) => {
    const c = await t.one(`select owner_id, requester_id from contact_requests where id = $1 and (owner_id = $2 or requester_id = $2) for update`, [id, u.id]);
    if (!c) throw notFound();
    const a = await t.one(`insert into abuse_reports (contact_request_id, reporter_id, subject_id, reason, details) values ($1,$2,$3,$4,$5) on conflict do nothing returning id`,
      [id, u.id, c.owner_id === u.id ? c.requester_id : c.owner_id, reason, details || null]);
    if (!a) throw conflict("You have already reported this conversation.");
    await t.one(`update contact_requests set status = 'closed' where id = $1 and status in ('pending','accepted')`, [id]);
    await audit(t, { id: u.id, kind: "user" }, "contact.reported", ["contact", id], { reason });
  });
}

export async function decideAbuse(staff: User, id: string, action: "actioned" | "dismissed", note: string) {
  await tx(async (t) => {
    const a = await t.one(`select * from abuse_reports where id = $1 for update`, [id]);
    if (!a) throw notFound();
    if ([a.reporter_id, a.subject_id].includes(staff.id)) throw conflict("You are a party to this conversation.");
    if (a.status !== "open") throw conflict("This was already decided.");
    await t.one(`update abuse_reports set status = $2, decided_by = $3, decision_note = $4, decided_at = now() where id = $1`, [id, action, staff.id, note]);
    await notify(t, a.reporter_id, { kind: "safety", title: "We reviewed your report", body: action === "actioned" ? "We took action on the conversation you reported. Thank you." : "We reviewed the conversation and did not find a breach of our rules. It stays closed." });
    await review(t, staff.id, "abuse_report", id, action, note);
    await audit(t, { id: staff.id, kind: "staff" }, `moderation.${action}`, ["abuse_report", id]);
  });
}
