import type { Db } from "./db";

export type Actor = { id: string | null; kind: "user" | "staff" | "system" | "anonymous" };

/**
 * Appends to the hash-chained audit log. Call this last in a transaction: the chain lock is held
 * until commit. Never put identifiers, message text or document contents in `data`.
 */
export const audit = (t: Db, actor: Actor, action: string, subject: [type: string, id: string] | null, data: object = {}) =>
  t.one(
    `insert into audit_logs (actor_id, actor_kind, action, subject_type, subject_id, data) values ($1,$2,$3,$4,$5,$6)`,
    [actor.id, actor.kind, action, subject?.[0] ?? null, subject?.[1] ?? null, JSON.stringify(data)],
  );

export const review = (t: Db, staffId: string, type: string, id: string, action: string, note?: string | null) =>
  t.one(`insert into admin_reviews (staff_id, subject_type, subject_id, action, note) values ($1,$2,$3,$4,$5)`,
    [staffId, type, id, action, note ?? null]);
