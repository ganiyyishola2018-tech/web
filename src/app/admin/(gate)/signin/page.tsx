import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { StaffCode, StaffSignIn } from "@/components/admin";
import { env } from "@/lib/env";
import { safeNext } from "@/lib/format";
import { pendingSignIn } from "@/server/accounts";
import { currentUser, pendingCookie } from "@/server/session";
export const metadata: Metadata = { title: { absolute: "Sign in | IDENTRA Staff" } };
export default async function Page({ searchParams }: { searchParams: Promise<{ next?: string; code?: string }> }) {
  const q = await searchParams, to = safeNext(q.next, "/admin"), next = /^\/admin(\/|\?|$)/.test(to) ? to : "/admin";
  if ((await currentUser())?.staff) redirect(next);
  const email = q.code ? await pendingSignIn(await pendingCookie()) : null;
  return email ? <StaffCode email={email} next={next} devInbox={env.devInbox && !env.canMail} /> : <StaffSignIn next={next} />;
}
