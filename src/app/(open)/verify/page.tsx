import type { Metadata } from "next";
import Link from "next/link";
import { Check } from "@/components/check";
import { PageHeader } from "@/components/ui";
export const metadata: Metadata = { title: "Check a device" };
export default function Page() {
  return (<><PageHeader title="Check a device" sub="Free, and no account needed. Do it before you pay." /><div className="card p-4 sm:p-6"><Check /></div><p className="mt-5 text-sm text-muted">We do not store the number you search for. <Link href="/trust" className="link">What our records mean</Link></p></>);
}
