import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { TotpForm } from "@/components/admin";
import { SignOut } from "@/components/nav";
import { currentUser } from "@/server/session";
export const metadata: Metadata = { title: "Confirm it is you" };
export default async function Page() {
  const u = await currentUser();
  if (!u) redirect("/admin/signin");
  if (!u.staff) notFound();
  if (u.staff.mfaReady) redirect("/admin");
  return <><h1 className="mb-1 text-2xl font-bold">Confirm it is you</h1><p className="mb-6 text-sm break-all text-muted">Signed in as {u.email}</p><TotpForm enrolled={u.staff.mfaEnrolled} /><div className="mt-8 border-t border-line pt-3"><SignOut to="/admin/signin" /></div></>;
}
