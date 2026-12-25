import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { TotpForm } from "@/components/admin";
import { Logo } from "@/components/ui";
import { pageUser } from "@/server/session";
export const metadata: Metadata = { title: "Staff check" };
export default async function Page() {
  const u = await pageUser();
  if (!u.staff) redirect("/home");
  if (u.staff.mfaReady) redirect("/admin");
  return <main className="mx-auto min-h-dvh max-w-md px-5 py-8"><Logo /><h1 className="mt-10 mb-5 text-3xl font-extrabold">Confirm it is you</h1><TotpForm enrolled={u.staff.mfaEnrolled} /></main>;
}
