import { timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { sha256 } from "@/lib/crypto";
import { env } from "@/lib/env";
import { maintain } from "@/server/maintenance";

/** Call every few minutes with "Authorization: Bearer $CRON_SECRET". */
export async function GET(req: NextRequest) {
  const given = req.headers.get("authorization") ?? "";
  if (!env.cronSecret || !timingSafeEqual(sha256(given), sha256(`Bearer ${env.cronSecret}`))) return new NextResponse("Not found", { status: 404 });
  return NextResponse.json(await maintain());
}
