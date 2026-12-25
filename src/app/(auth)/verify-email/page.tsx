import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { VerifyEmail } from "@/components/auth";
import { env } from "@/lib/env";
import { safeNext } from "@/lib/format";
export const metadata: Metadata = { title: "Confirm your email" };
export default async function Page({ searchParams }: { searchParams: Promise<{ email?: string; next?: string }> }) {
  const { email, next } = await searchParams;
  if (typeof email !== "string" || !email) redirect("/signup");
  return <VerifyEmail email={email} next={safeNext(next)} devInbox={env.devInbox && !env.smtpUrl} />;
}
