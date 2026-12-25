import type { Metadata } from "next";
import { ContactForm } from "@/components/forms";
import { Notice, PageHeader } from "@/components/ui";
import { parseReference } from "@/lib/identifiers";
import { notFound } from "next/navigation";
export const metadata: Metadata = { title: "Contact the owner" };
export default async function Page({ params }: { params: Promise<{ ref: string }> }) {
  const ref = parseReference(decodeURIComponent((await params).ref));
  if (!ref) notFound();
  return <><PageHeader title="Contact the owner" sub={<>About <span className="ref">{ref}</span></>} back={{ href: `/v/${ref}`, label: "Device record" }} /><div className="mb-6"><Notice icon="lock" title="You both stay private">The owner sees your message, not your name or email. They choose whether to reply.</Notice></div><ContactForm reference={ref} /></>;
}
