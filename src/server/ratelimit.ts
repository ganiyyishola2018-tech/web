import { env } from "@/lib/env";
import { keyedHash } from "@/lib/crypto";
import { db } from "./db";
import { AppError } from "./errors";

/** Fixed-window limiter shared by every server instance. Subjects are stored as keyed hashes. */
export async function limit(name: string, subject: string, max: number, seconds: number) {
  const bucket = `${name}:${seconds}:${keyedHash(subject).toString("base64url").slice(0, 22)}`;
  const row = await db.one<{ hits: number; wait: number }>(
    `insert into rate_limits (bucket, window_start)
     values ($1, to_timestamp(floor(extract(epoch from now()) / $2::int) * $2::int))
     on conflict (bucket, window_start) do update set hits = rate_limits.hits + 1
     returning hits, ceil(extract(epoch from window_start) + $2::int - extract(epoch from now()))::int as wait`,
    [bucket, seconds]);
  const scale = env.isProd && !env.devInbox ? 1 : Number(process.env.RATE_LIMIT_SCALE ?? 1);
  if (row!.hits > max * scale) {
    const wait = Math.max(1, row!.wait);
    throw new AppError(429, "rate_limited", `Too many attempts. Try again in ${wait > 90 ? `${Math.ceil(wait / 60)} minutes` : `${wait} seconds`}.`, { retryAfter: wait });
  }
}

/**
 * The visitor's address. X-Forwarded-For is only believed as far back as the proxies we run:
 * each trusted proxy appends one entry, so the client is the Nth from the right.
 */
export function clientIp(h: Headers): string {
  const chain = (h.get("x-forwarded-for") ?? "").split(",").map((s) => s.trim()).filter(Boolean);
  const n = env.trustedProxies;
  if (n > 0) return chain[chain.length - n] ?? "unknown";
  return env.isProd && !env.devInbox ? "untrusted" : chain.at(-1) ?? "local";
}
