import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { SignUp } from "@/components/auth";
import { safeNext } from "@/lib/format";
import { currentUser } from "@/server/session";
export const metadata: Metadata = { title: "Create account" };
export default async function Page({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const next = safeNext((await searchParams).next);
  if (await currentUser()) redirect(next);
  return <SignUp next={next} />;
}
