import type { Metadata } from "next";
import { RegisterWizard, type Draft } from "@/components/register";
import { db } from "@/server/db";
import { loadDraft } from "@/server/devices";
import { pageUser } from "@/server/session";
export const metadata: Metadata = { title: "Register a device" };
export default async function Page() {
  const u = await pageUser();
  const [categories, draft] = await Promise.all([db.many(`select slug, name, icon, hint, suggested_identifier from device_categories where active order by sort`), loadDraft(u).catch(() => null)]);
  return <RegisterWizard categories={categories as never} draft={draft as { step: number; data: Draft } | null} />;
}
