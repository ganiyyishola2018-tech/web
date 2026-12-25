import { NextResponse, type NextRequest } from "next/server";
import { match } from "@/server/api";
import { AppError } from "@/server/errors";
import { assertSameOrigin, deliverSoon, fail } from "@/server/http";
import { can } from "@/server/permissions";
import { clientIp } from "@/server/ratelimit";
import { currentUser } from "@/server/session";

const MAX_JSON = 64 * 1024;

async function handle(req: NextRequest, { params }: { params: Promise<{ path: string[] }> }) {
  try {
    const m = match(req.method, (await params).path);
    if (!m) throw new AppError(404, "not_found", "There is nothing here.");
    if (req.method !== "GET") assertSameOrigin(req);
    const { access, body: schema, run } = m.endpoint;
    const user = access === "public" ? null : await currentUser();
    if (access !== "public") {
      if (!user) throw new AppError(401, "signed_out", "Sign in to continue.");
      if (access !== "user") {
        if (!user.staff) throw new AppError(403, "forbidden", "You do not have access to this.");
        if (typeof access === "object") {
          if (!user.staff.mfaReady) throw new AppError(403, "mfa_required", "Confirm your authenticator code first.");
          if (!can(user.staff.role, access.staff)) throw new AppError(403, "forbidden", "Your role does not allow this.");
        }
      }
    }
    let body: unknown = null;
    if (schema) {
      const raw = await req.text();
      if (raw.length > MAX_JSON) throw new AppError(413, "too_large", "That request is too large.");
      let json: unknown;
      try { json = raw ? JSON.parse(raw) : {}; } catch { throw new AppError(400, "invalid", "The request could not be read."); }
      body = schema.parse(json);
    }
    const data = await run({ user, body, p: m.p, ip: clientIp(req.headers), userAgent: req.headers.get("user-agent"), query: req.nextUrl.searchParams } as never);
    if (req.method !== "GET") deliverSoon();
    return NextResponse.json({ data: data ?? null }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    return fail(e);
  }
}
export { handle as GET, handle as POST, handle as PUT, handle as PATCH, handle as DELETE };
