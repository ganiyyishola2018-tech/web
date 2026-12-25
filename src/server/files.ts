import { randomUUID } from "node:crypto";
import { sha256 } from "@/lib/crypto";
import { audit } from "./audit";
import { db, tx, type Db } from "./db";
import { AppError, bad, forbidden, notFound } from "./errors";
import { can } from "./permissions";
import { limit } from "./ratelimit";
import type { User } from "./session";
import { deleteFile, getFile, putFile } from "./storage";

export const MAX_BYTES = 8 * 1024 * 1024;

/** The type comes from the content. The browser's claim is ignored. */
export function sniff(b: Buffer): string | null {
  if (b.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))) return "image/jpeg";
  if (b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "image/png";
  if (b.subarray(0, 4).toString("latin1") === "RIFF" && b.subarray(8, 12).toString("latin1") === "WEBP") return "image/webp";
  if (b.subarray(0, 5).toString("latin1") === "%PDF-") return "application/pdf";
  return null;
}

export async function upload(u: User, name: string, data: Buffer) {
  await limit("upload", u.id, 60, 3600);
  if (!data.length) throw bad("That file is empty.");
  if (data.length > MAX_BYTES) throw new AppError(413, "too_large", "Files can be up to 8 MB.");
  const mime = sniff(data);
  if (!mime) throw bad("Upload a JPG, PNG, WebP or PDF file.", "bad_type");
  const key = `${new Date().toISOString().slice(0, 7)}/${randomUUID()}`;
  await putFile(key, data);
  const clean = name.replace(/[^\p{L}\p{N}._ -]/gu, "_").slice(-100) || "file";
  const f = await db.one(`insert into files (uploader_id, storage_key, original_name, mime, bytes, sha256) values ($1,$2,$3,$4,$5,$6) returning id`,
    [u.id, key, clean, mime, data.length, sha256(data).toString("hex")]);
  return { id: f.id as string, name: clean, mime, bytes: data.length };
}

export async function assertOwnFiles(t: Db, userId: string, ids: string[]) {
  if (!ids.length) return;
  const r = await t.one(`select count(*)::int as n from files where uploader_id = $1 and id = any($2)`, [userId, ids]);
  if (r.n !== new Set(ids).size) throw bad("One of the attached files is missing. Attach it again.");
}

/** True when this file belongs to a case the staff member has claimed and is not personally involved in. */
const claimedCase = (staffId: string, fileId: string) => db.one<{ type: string; id: string }>(
  `select * from (
     select 'verification' as type, v.id, v.user_id as party, null::uuid as party2 from ownership_evidence e join ownership_verifications v on v.id = e.verification_id
       where e.file_id = $2 and (v.assigned_to = $1 or exists (select 1 from appeals a where a.verification_id = v.id and a.assigned_to = $1))
     union all select 'report', r.id, r.reporter_id, null from report_evidence e join device_reports r on r.id = e.report_id
       where e.file_id = $2 and (r.assigned_to = $1 or exists (select 1 from appeals a where a.report_id = r.id and a.assigned_to = $1))
     union all select 'dispute', d.id, d.claimant_id, d.respondent_id from disputes d where d.assigned_to = $1 and (
       exists (select 1 from dispute_evidence e where e.dispute_id = d.id and e.file_id = $2)
       or exists (select 1 from ownership_evidence e where e.device_id = d.device_id and e.file_id = $2))
     union all select 'photo', p.device_id, f.uploader_id, null from device_photos p join files f on f.id = p.file_id where p.file_id = $2 and (
       exists (select 1 from ownership_verifications v where v.device_id = p.device_id and (v.assigned_to = $1 or exists (select 1 from appeals a where a.verification_id = v.id and a.assigned_to = $1)))
       or exists (select 1 from device_reports r where r.device_id = p.device_id and r.assigned_to = $1)
       or exists (select 1 from disputes d where d.device_id = p.device_id and d.assigned_to = $1))
   ) c where party <> $1 and party2 is distinct from $1 limit 1`, [staffId, fileId]);

export async function openFile(u: User, id: string) {
  const f = await db.one(`select f.id, f.uploader_id, f.storage_key, f.original_name, f.mime, exists (select 1 from user_profiles p where p.avatar_file_id = f.id) as avatar from files f where f.id = $1`, [id]);
  if (!f) throw notFound();
  if (f.uploader_id !== u.id) {
    // An authorised dealer may see the evidence attached to a request addressed to them.
    const dealer = u.isDealer && await db.one(
      `select v.id from ownership_evidence e join ownership_verifications v on v.id = e.verification_id join dealers d on d.id = v.dealer_id
       where e.file_id = $1 and d.user_id = $2 and v.status in ('pending','more_info')`, [id, u.id]);
    if (dealer) await audit(db, { id: u.id, kind: "user" }, "evidence.viewed_by_dealer", ["file", id], { verification: dealer.id });
    else {
      if (!u.staff) throw notFound();
      if (!u.staff.mfaReady || !can(u.staff.role, "evidence.view")) throw forbidden("Your role cannot open private evidence.");
      const c = await claimedCase(u.id, id);
      if (!c) throw forbidden("Claim the case before opening its evidence.");
      await audit(db, { id: u.id, kind: "staff" }, "evidence.viewed", ["file", id], { case: c.type, caseId: c.id });
    }
  }
  return { data: await getFile(f.storage_key), mime: f.mime as string, name: f.original_name as string, avatar: f.avatar as boolean };
}

/** True for a file "f" that nothing refers to. Add every new use of a file here, or the sweep will delete it. */
const UNUSED = `not exists (select 1 from device_photos x where x.file_id = f.id) and not exists (select 1 from ownership_evidence x where x.file_id = f.id)
       and not exists (select 1 from report_evidence x where x.file_id = f.id) and not exists (select 1 from dispute_evidence x where x.file_id = f.id)
       and not exists (select 1 from user_profiles x where x.avatar_file_id = f.id)`;

/** Sets or clears the person's own profile photo, and deletes the one it replaces. */
export async function setProfilePhoto(u: User, fileId: string | null) {
  const old = await tx(async (t) => {
    if (fileId) {
      const f = await t.one(`select mime from files where id = $1 and uploader_id = $2`, [fileId, u.id]);
      if (!f) throw bad("That photo is missing. Choose it again.");
      if (!f.mime.startsWith("image/")) throw bad("Choose a photo, not a document.", "bad_type");
    }
    const p = await t.one(`select avatar_file_id as id from user_profiles where user_id = $1 for update`, [u.id]);
    await t.one(`update user_profiles set avatar_file_id = $2 where user_id = $1`, [u.id, fileId]);
    return p?.id && p.id !== fileId ? t.many<{ storage_key: string }>(`delete from files f where f.id = $1 and ${UNUSED} returning storage_key`, [p.id]) : [];
  });
  await Promise.allSettled(old.map((f) => deleteFile(f.storage_key)));
}

/** Deletes uploads that were never attached to anything. */
export async function sweepOrphans() {
  const rows = await db.many<{ storage_key: string }>(
    `delete from files f where created_at < now() - interval '30 days'
       and ${UNUSED}
     returning storage_key`);
  await Promise.allSettled(rows.map((r) => deleteFile(r.storage_key)));
  return rows.length;
}
