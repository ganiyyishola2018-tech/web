import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { StaffSignIn } from "@/components/admin";
import { safeNext } from "@/lib/format";
import { currentUser } from "@/server/session";
export const metadata: Metadata = { title: { absolute: "Sign in | IDENTRA Staff" } };
export default async function Page({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const to = safeNext((await searchParams).next, "/admin"), next = /^\/admin(\/|\?|$)/.test(to) ? to : "/admin";
  if ((await currentUser())?.staff) redirect(next);
  return <StaffSignIn next={next} />;
}
