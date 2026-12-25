import { NextResponse } from "next/server";
import { db } from "@/server/db";
export const dynamic = "force-dynamic";
export async function GET() {
  try { await db.one("select 1"); return NextResponse.json({ ok: true }); } catch { return NextResponse.json({ ok: false }, { status: 503 }); }
}
