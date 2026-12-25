import { NextResponse, type NextRequest } from "next/server";
import { AppError } from "@/server/errors";
import { MAX_BYTES, upload } from "@/server/files";
import { assertSameOrigin, fail } from "@/server/http";
import { currentUser } from "@/server/session";

export async function POST(req: NextRequest) {
  try {
    assertSameOrigin(req);
    const user = await currentUser();
    if (!user) throw new AppError(401, "signed_out", "Sign in to continue.");
    const tooLarge = () => new AppError(413, "too_large", "Files can be up to 8 MB.");
    if (Number(req.headers.get("content-length") ?? 0) > MAX_BYTES) throw tooLarge();
    // Read with a hard stop, because Content-Length can be missing or wrong.
    const parts: Uint8Array[] = [];
    let size = 0;
    for await (const chunk of (req.body ?? []) as AsyncIterable<Uint8Array>) {
      size += chunk.length;
      if (size > MAX_BYTES) throw tooLarge();
      parts.push(chunk);
    }
    let name = "file";
    try { name = decodeURIComponent(req.headers.get("x-file-name") ?? "file"); } catch { /* keep the default */ }
    return NextResponse.json({ data: await upload(user, name, Buffer.concat(parts)) });
  } catch (e) {
    return fail(e);
  }
}
