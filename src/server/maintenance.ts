import { db } from "./db";
import { sweepOrphans } from "./files";
import { flushOutbox } from "./notify";

/** Housekeeping. Run every few minutes from a scheduler; every step is safe to repeat. */
export async function maintain() {
  const sent = await flushOutbox(200);
  await db.one(`update ownership_transfers set status = 'expired', decided_at = now() where status = 'pending' and expires_at <= now()`);
  await db.one(`delete from rate_limits where window_start < now() - interval '2 days'`);
  await db.one(`delete from sessions where expires_at < now()`);
  await db.one(`delete from known_devices where expires_at < now()`);
  await db.one(`delete from auth_tokens where created_at < now() - interval '7 days'`);
  await db.one(`delete from outbox where sent_at < now() - interval '7 days' or created_at < now() - interval '30 days'`);
  await db.one(`delete from registration_drafts where updated_at < now() - interval '30 days'`);
  return { sent, orphans: await sweepOrphans() };
}
