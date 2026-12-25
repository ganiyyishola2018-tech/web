import { decrypt, encrypt, keyedHash, newReference } from "@/lib/crypto";
import { normalizeBrand, normalizeIdentifier, type IdentifierKind } from "@/lib/identifiers";
import { audit } from "./audit";
import { db, pgConstraint, tx, type Db } from "./db";
import { bad, conflict, notFound } from "./errors";
import { assertOwnFiles } from "./files";
import { notify } from "./notify";
import { limit } from "./ratelimit";
import type { User } from "./session";

export const ACTIVE_REPORT = `('submitted','under_review','confirmed','disputed')`;
export type Identifier = { kind: IdentifierKind; value: string; label?: string };

/** IMEIs are unique worldwide. Every other number is only unique within a brand. */
export const lookupHash = (kind: IdentifierKind, value: string) => keyedHash(`${kind}|${normalizeIdentifier(kind, value)}`);
const scope = (kind: IdentifierKind, brand: string) => (kind === "imei" ? "" : normalizeBrand(brand));

export async function withReference<T>(prefix: Parameters<typeof newReference>[0], t: Db, insert: (ref: string) => Promise<T | null>): Promise<T> {
  for (let i = 0; i < 5; i++) {
    const r = await insert(newReference(prefix));
    if (r) return r;
  }
  throw new Error("Could not allocate a reference");
}

export async function addIdentifiers(t: Db, u: User, deviceId: string, brand: string, ids: Identifier[]) {
  // Sorted, so two people registering the same numbers at once cannot deadlock.
  const rows = ids.map((x) => ({ ...x, norm: normalizeIdentifier(x.kind, x.value), hash: lookupHash(x.kind, x.value) })).sort((a, b) => Buffer.compare(a.hash, b.hash));
  if (new Set(rows.map((r) => r.hash.toString("hex"))).size !== rows.length) throw bad("You entered the same number twice.");
  for (const r of rows) {
    const made = await t.one(
      `insert into device_identifiers (device_id, kind, label, lookup_hash, brand_scope, value_enc, last4) values ($1,$2,$3,$4,$5,$6,$7)
       on conflict (kind, lookup_hash, brand_scope) do nothing returning id`,
      [deviceId, r.kind, r.label ?? null, r.hash, scope(r.kind, brand), encrypt(r.norm, `identifier:${deviceId}`), r.norm.slice(-4)]);
    if (!made) {
      const x = await t.one(`select d.reference, d.current_owner_id = $3 as mine, d.id from device_identifiers i join devices d on d.id = i.device_id where i.kind = $1 and i.lookup_hash = $2 and i.brand_scope = $4`,
        [r.kind, r.hash, u.id, scope(r.kind, brand)]);
      throw conflict(x?.mine ? "You have already registered this device." : "This number is already registered to another account.", "duplicate_identifier",
        { reference: x?.reference, mine: !!x?.mine, deviceId: x?.mine ? x.id : undefined, kind: r.kind });
    }
  }
}

export type NewDevice = {
  requestId: string; category: string; brand: string; model: string; name?: string; colour?: string | null; purchaseDate?: string | null;
  details?: string | null; marks?: string | null; identification: "manufacturer" | "alternative"; identifiers: Identifier[];
  photoIds: string[]; evidence: { fileId: string; kind: "receipt" | "invoice" | "warranty" | "other" }[];
};

export async function registerDevice(u: User, i: NewDevice) {
  await limit("register", u.id, 40, 86_400);
  if (i.identification === "manufacturer" && !i.identifiers.length) throw bad("Add at least one identifying number, or choose alternative identification.");
  if (i.identification === "alternative") {
    if (i.identifiers.length) throw bad("Alternative identification is for items without a readable number.");
    if (!i.photoIds.length) throw bad("Add at least one photo so the item can be recognised.", "photo_required");
    if ((i.marks ?? "").trim().length < 10) throw bad("Describe what makes this item distinctive (at least 10 characters).", "marks_required");
  }
  try {
    return await tx(async (t) => {
      const again = await t.one(`select id, reference from devices where current_owner_id = $1 and client_request_id = $2`, [u.id, i.requestId]);
      if (again) return again as { id: string; reference: string };
      if (!(await t.one(`select 1 from device_categories where slug = $1 and active`, [i.category]))) throw bad("Choose a category.");
      await assertOwnFiles(t, u.id, [...i.photoIds, ...i.evidence.map((e) => e.fileId)]);
      const d = await withReference("IDT", t, (ref) => t.one<{ id: string; reference: string }>(
        `insert into devices (reference, category_slug, current_owner_id, name, brand, model, colour, purchase_date, details, distinctive_marks, identification, client_request_id)
         values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) on conflict (reference) do nothing returning id, reference`,
        [ref, i.category, u.id, i.name?.trim() || `${i.brand} ${i.model}`.slice(0, 80), i.brand.trim(), i.model.trim(), i.colour || null, i.purchaseDate || null, i.details || null, i.marks || null, i.identification, i.requestId]));
      await addIdentifiers(t, u, d.id, i.brand, i.identifiers);
      for (const f of i.photoIds) await t.one(`insert into device_photos (device_id, file_id) values ($1,$2)`, [d.id, f]);
      for (const e of i.evidence) await t.one(`insert into ownership_evidence (device_id, file_id, kind) values ($1,$2,$3)`, [d.id, e.fileId, e.kind]);
      // Registration starts an ownership record. It never verifies one.
      await t.one(`insert into ownership_records (device_id, user_id, basis) values ($1,$2,'registration')`, [d.id, u.id]);
      await t.one(`delete from registration_drafts where user_id = $1`, [u.id]);
      await notify(t, u.id, { kind: "registration", title: "Device registered", body: `${i.brand} ${i.model} is now ${d.reference}.`, href: `/assets/${d.id}` });
      await audit(t, { id: u.id, kind: "user" }, "device.registered", ["device", d.id], { reference: d.reference, identification: i.identification, identifiers: i.identifiers.length });
      return d;
    });
  } catch (e) {
    if (pgConstraint(e) === "devices_current_owner_id_client_request_id_key") // the same request, sent twice at once
      return (await db.one<{ id: string; reference: string }>(`select id, reference from devices where current_owner_id = $1 and client_request_id = $2`, [u.id, i.requestId]))!;
    throw e;
  }
}

const PHOTO = `(select p.file_id from device_photos p join files f on f.id = p.file_id where p.device_id = d.id and f.uploader_id = d.current_owner_id order by p.created_at limit 1)`;
const CARD = `d.id, d.reference, d.name, d.brand, d.model, d.colour, d.category_slug, c.name as category, c.icon, d.identification,
  d.device_status, d.ownership_status, d.created_at, d.is_sample, ${PHOTO} as photo_id`;
export type DeviceCard = {
  id: string; reference: string; name: string; brand: string; model: string; colour: string | null; category_slug: string; category: string; icon: string;
  identification: "manufacturer" | "alternative"; device_status: string; ownership_status: string; created_at: Date; is_sample: boolean; photo_id: string | null;
};

export const listDevices = (userId: string, max = 200) => db.many<DeviceCard>(
  `select ${CARD} from devices d join device_categories c on c.slug = d.category_slug
   where d.current_owner_id = $1 and d.archived_at is null order by d.created_at desc limit $2`, [userId, max]);

/** Loads a device for its owner, optionally locking it. Everyone else gets "not found". */
export async function ownDevice(t: Db, userId: string, id: string, lock = false) {
  const d = await t.one(`select d.* from devices d where d.id = $1 and d.current_owner_id = $2 and d.archived_at is null ${lock ? "for update" : ""}`, [id, userId]);
  if (!d) throw notFound("We could not find that device in your account.");
  return d;
}

export async function deviceDetail(u: User, id: string) {
  const d = await db.one(`select ${CARD}, d.details, d.distinctive_marks, d.purchase_date, d.updated_at from devices d join device_categories c on c.slug = d.category_slug
    where d.id = $1 and d.current_owner_id = $2 and d.archived_at is null`, [id, u.id]);
  if (!d) throw notFound("We could not find that device in your account.");
  const [identifiers, photos, evidence, verification, report, transfer, dispute] = await Promise.all([
    db.many(`select id, kind, label, last4 from device_identifiers where device_id = $1 order by created_at, id`, [id]),
    db.many(`select f.id from device_photos p join files f on f.id = p.file_id where p.device_id = $1 and f.uploader_id = $2 order by p.created_at`, [id, u.id]),
    db.many(`select e.id, e.kind, e.created_at, f.id as file_id, f.original_name, f.mime from ownership_evidence e join files f on f.id = e.file_id where e.device_id = $1 and f.uploader_id = $2 order by e.created_at`, [id, u.id]),
    db.one(`select v.id, v.reference, v.method, v.status, v.decision_note, v.created_at, v.dealer_decision, a.status as appeal_status, a.decision_note as appeal_note
      from ownership_verifications v left join appeals a on a.verification_id = v.id where v.device_id = $1 and v.user_id = $2 order by v.created_at desc limit 1`, [id, u.id]),
    db.one(`select reference, kind, status from device_reports where device_id = $1 and reporter_id = $2 and status in ${ACTIVE_REPORT}`, [id, u.id]),
    db.one(`select id, to_email, expires_at from ownership_transfers where device_id = $1 and status = 'pending' and expires_at > now()`, [id]),
    db.one(`select reference, status from disputes where device_id = $1 and status in ('open','investigating') limit 1`, [id]),
  ]);
  return { device: d, identifiers, photos, evidence, verification, report, transfer, dispute, history: await deviceHistory(u, id) };
}

/** History as the current owner may see it: earlier owners are never named. */
export async function deviceHistory(u: User, id: string) {
  const rows = await db.many<{ at: Date; kind: string; title: string; detail: string | null }>(
    `select started_at as at, 'owner' as kind,
        case basis when 'registration' then case when user_id = $2 then 'Registered by you' else 'Registered by a previous owner' end
          when 'transfer' then case when user_id = $2 then 'Transferred to you' else 'Transferred to a previous owner' end
          else case when user_id = $2 then 'Assigned to you after a dispute' else 'Assigned to a previous owner after a dispute' end end as title,
        null as detail from ownership_records where device_id = $1
     union all select verified_at, 'verified', case when user_id = $2 then 'Ownership verified' else 'Previous owner verified' end, null from ownership_records where device_id = $1 and verified_at is not null
     union all select created_at, 'report', 'Reported ' || kind, case when reporter_id = $2 then reference end from device_reports where device_id = $1
     union all select resolved_at, 'report', case status when 'recovered' then 'Marked as recovered' else 'Report closed' end, case when reporter_id = $2 then reference end from device_reports where device_id = $1 and resolved_at is not null
     union all select decided_at, 'dispute', 'Ownership dispute resolved', null from disputes where device_id = $1 and decided_at is not null and prior_ownership_status is not null
     order by 1 desc`, [id, u.id]);
  return rows;
}

export async function revealIdentifier(u: User, deviceId: string, identifierId: string) {
  await limit("reveal", u.id, 30, 3600);
  await ownDevice(db, u.id, deviceId);
  const r = await db.one(`select value_enc from device_identifiers where id = $1 and device_id = $2`, [identifierId, deviceId]);
  if (!r) throw notFound();
  return { value: decrypt(r.value_enc, `identifier:${deviceId}`) };
}

export async function updateDevice(u: User, id: string, i: { name: string; colour?: string | null; purchaseDate?: string | null; details?: string | null; marks?: string | null }) {
  await tx(async (t) => {
    const d = await ownDevice(t, u.id, id, true);
    if (d.identification === "alternative" && (i.marks ?? "").trim().length < 10) throw bad("Describe what makes this item distinctive (at least 10 characters).");
    // Brand, model and numbers are what a verification is about, so they cannot be edited afterwards.
    await t.one(`update devices set name=$2, colour=$3, purchase_date=$4, details=$5, distinctive_marks=$6 where id=$1`, [id, i.name, i.colour || null, i.purchaseDate || null, i.details || null, i.marks || null]);
    await audit(t, { id: u.id, kind: "user" }, "device.updated", ["device", id]);
  });
}

export async function addIdentifier(u: User, id: string, x: Identifier) {
  await limit("add-identifier", u.id, 20, 86_400);
  await tx(async (t) => {
    const d = await ownDevice(t, u.id, id, true);
    if (d.ownership_status !== "unverified" && d.ownership_status !== "rejected") throw conflict("Numbers cannot be added while ownership is verified or under review.");
    const n = await t.one(`select count(*)::int as n from device_identifiers where device_id = $1`, [id]);
    if (n.n >= 6) throw bad("A device can have up to 6 identifying numbers.");
    await addIdentifiers(t, u, id, d.brand, [x]);
    await t.one(`update devices set identification = 'manufacturer' where id = $1`, [id]);
    await audit(t, { id: u.id, kind: "user" }, "device.identifier_added", ["device", id], { kind: x.kind });
  });
}

export async function addDeviceFiles(u: User, id: string, i: { photoIds: string[]; evidence: NewDevice["evidence"] }) {
  await tx(async (t) => {
    await ownDevice(t, u.id, id, true);
    await assertOwnFiles(t, u.id, [...i.photoIds, ...i.evidence.map((e) => e.fileId)]);
    for (const f of i.photoIds) await t.one(`insert into device_photos (device_id, file_id) values ($1,$2) on conflict do nothing`, [id, f]);
    for (const e of i.evidence) await t.one(`insert into ownership_evidence (device_id, file_id, kind) values ($1,$2,$3) on conflict do nothing`, [id, e.fileId, e.kind]);
    const n = await t.one(`select count(*)::int as n from device_photos where device_id = $1`, [id]);
    if (n.n > 12) throw bad("A device can have up to 12 photos.");
    await audit(t, { id: u.id, kind: "user" }, "device.files_added", ["device", id], { photos: i.photoIds.length, evidence: i.evidence.length });
  });
}

/** Retires a record and frees its numbers so the next owner can register the device. */
export async function removeDevice(u: User, id: string) {
  await tx(async (t) => {
    const d = await ownDevice(t, u.id, id, true);
    if (await t.one(`select 1 from device_reports where device_id = $1 and status in ${ACTIVE_REPORT}`, [id])) throw conflict("This device has an active report. Close it before removing the device.");
    if (await t.one(`select 1 from disputes where device_id = $1 and status in ('open','investigating')`, [id])) throw conflict("This device has an open dispute, so it cannot be removed yet.");
    await t.one(`update ownership_transfers set status = 'cancelled', decided_at = now() where device_id = $1 and status = 'pending'`, [id]);
    await t.one(`update ownership_verifications set status = 'withdrawn' where device_id = $1 and status in ('pending','more_info')`, [id]);
    await t.one(`update contact_requests set status = 'closed' where device_id = $1 and status in ('pending','accepted')`, [id]);
    await t.one(`delete from device_identifiers where device_id = $1`, [id]);
    await t.one(`update devices set archived_at = now() where id = $1`, [id]);
    await audit(t, { id: u.id, kind: "user" }, "device.removed", ["device", id], { reference: d.reference });
  });
}

// ── saved progress. Encrypted, because a draft can hold a full IMEI.
export async function saveDraft(u: User, step: number, data: unknown) {
  await db.one(`insert into registration_drafts (user_id, data_enc, step) values ($1,$2,$3) on conflict (user_id) do update set data_enc = $2, step = $3, updated_at = now()`,
    [u.id, encrypt(JSON.stringify(data), `draft:${u.id}`), step]);
}
export async function loadDraft(u: User) {
  const r = await db.one(`select data_enc, step, updated_at from registration_drafts where user_id = $1`, [u.id]);
  return r ? { step: r.step as number, data: JSON.parse(decrypt(r.data_enc, `draft:${u.id}`)) } : null;
}
export const clearDraft = (u: User) => db.one(`delete from registration_drafts where user_id = $1`, [u.id]);

/** After any change of owner, wipe the free text the previous owner wrote. */
export async function handOver(t: Db, deviceId: string, toUserId: string, basis: "transfer" | "dispute_resolution", verified: boolean) {
  await t.one(`update ownership_records set ended_at = now() where device_id = $1 and ended_at is null`, [deviceId]);
  await t.one(`insert into ownership_records (device_id, user_id, basis, verified_at) values ($1,$2,$3, case when $4 then now() end)`, [deviceId, toUserId, basis, verified]);
  await t.one(`update devices set current_owner_id = $2, ownership_status = $3, name = left(brand || ' ' || model, 80), details = null, purchase_date = null, client_request_id = null where id = $1`,
    [deviceId, toUserId, verified ? "verified" : "unverified"]);
  await t.one(`update contact_requests set status = 'closed' where device_id = $1 and status in ('pending','accepted')`, [deviceId]);
  await t.one(`update ownership_verifications set status = 'withdrawn' where device_id = $1 and status in ('pending','more_info')`, [deviceId]);
  await t.one(`update ownership_transfers set status = 'cancelled', decided_at = now() where device_id = $1 and status = 'pending'`, [deviceId]);
}
