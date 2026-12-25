import type { NextRequest } from "next/server";
import { AppError } from "@/server/errors";
import { openFile } from "@/server/files";
import { fail } from "@/server/http";
import { currentUser } from "@/server/session";

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await currentUser();
    if (!user) throw new AppError(401, "signed_out", "Sign in to continue.");
    const f = await openFile(user, (await params).id);
    return new Response(new Uint8Array(f.data), {
      headers: {
        "Content-Type": f.mime, "X-Content-Type-Options": "nosniff", 
        // Evidence is never kept. A profile photo appears on every screen, so its owner's browser may keep it for a day while they stay signed in.
        "Cache-Control": f.avatar ? "private, max-age=86400" : "private, no-store", ...(f.avatar && { Vary: "Cookie, Authorization" }),
        "Content-Disposition": `${f.mime.startsWith("image/") ? "inline" : "attachment"}; filename*=UTF-8''${encodeURIComponent(f.name)}`,
        "Content-Security-Policy": "default-src 'none'; sandbox",
      },
    });
  } catch (e) {
    return fail(e);
  }
}
