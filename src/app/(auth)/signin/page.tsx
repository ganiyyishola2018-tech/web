import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { SignIn, SignInCode } from "@/components/auth";
import { env } from "@/lib/env";
import { safeNext } from "@/lib/format";
import { pendingSignIn } from "@/server/accounts";
import { currentUser, pendingCookie } from "@/server/session";
export const metadata: Metadata = { title: "Sign in" };
export default async function Page({ searchParams }: { searchParams: Promise<{ next?: string; code?: string }> }) {
  const q = await searchParams, next = safeNext(q.next);
  if (await currentUser()) redirect(next);
  const email = q.code ? await pendingSignIn(await pendingCookie()) : null;
  return email ? <SignInCode email={email} next={next} devInbox={env.devInbox && !env.canMail} /> : <SignIn next={next} />;
}
