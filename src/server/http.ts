import { NextResponse, after } from "next/server";
import { ZodError } from "zod";
import { env } from "@/lib/env";
import { pgCode } from "./db";
import { AppError } from "./errors";
import { flushOutbox } from "./notify";

/**
 * Refuses state-changing browser requests from other origins. SameSite cookies already block most of
 * these; this covers the rest. Native clients authenticate with a bearer token and no cookie.
 */
export function assertSameOrigin(req: Request) {
  if (req.headers.get("authorization")?.startsWith("Bearer ")) return;
  const origin = req.headers.get("origin");
  if (origin !== env.appUrl) throw new AppError(403, "bad_origin", "This request did not come from IDENTRA.");
}

export function fail(e: unknown) {
  const send = (status: number, code: string, message: string, extra: object = {}, headers?: HeadersInit) => NextResponse.json({ error: { code, message, ...extra } }, { status, headers });
  if (e instanceof AppError) return send(e.status, e.code, e.message, e.extra, e.status === 429 ? { "Retry-After": String(e.extra.retryAfter) } : undefined);
  if (e instanceof ZodError) {
    const fields: Record<string, string> = {};
    for (const i of e.issues) fields[i.path.join(".") || "form"] ??= i.message;
    return send(400, "invalid", Object.values(fields)[0] ?? "Check the form and try again.", { fields });
  }
  const c = pgCode(e);
  if (c === "22P02") return send(404, "not_found", "We could not find that.");
  if (c === "23505") return send(409, "conflict", "Someone just made the same change. Refresh and try again.");
  if (c === "P0001") return send(409, "blocked", "This device has an active report or dispute, so it cannot be transferred.");
  const id = crypto.randomUUID().slice(0, 8);
  console.error(`[${id}]`, e);
  return send(500, "server_error", `Something went wrong on our side. Try again in a moment. (${id})`);
}

export const deliverSoon = () => after(() => flushOutbox().catch((e) => console.error("outbox", e)));
