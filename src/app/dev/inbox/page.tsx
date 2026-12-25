import { notFound } from "next/navigation";
import { decrypt } from "@/lib/crypto";
import { env } from "@/lib/env";
import { dateTime } from "@/lib/format";
import { db } from "@/server/db";
export const metadata = { title: "Development inbox" };
/** Undelivered email and SMS, on localhost only. */
export default async function Page() {
  if (!env.devInbox) notFound();
  const rows = await db.many(`select id, channel, payload_enc, created_at from outbox where channel <> 'push' order by id desc limit 50`);
  return <main className="mx-auto max-w-2xl px-4 py-10"><h1 className="text-2xl font-extrabold">Development inbox</h1><p className="mt-1 mb-6 text-muted">Messages this app would send. Only available on localhost.</p><ul className="grid gap-3">{rows.map((r) => { const m = JSON.parse(decrypt(r.payload_enc, "outbox")); return <li key={r.id} className="card p-4"><p className="text-sm text-muted">{r.channel} to {m.to}, {dateTime(r.created_at)}</p><p className="font-semibold">{m.subject}</p><p className="mt-1 whitespace-pre-wrap">{m.text}</p>{m.href && <a href={m.href} className="link">{m.href.split("#")[0]}</a>}</li>; })}</ul></main>;
}
