import type { Metadata } from "next";
import { PageHeader, Section } from "@/components/ui";
export const metadata: Metadata = { title: "Privacy" };
export default function Page() {
  return (
    <><PageHeader title="Privacy" sub="A plain summary of what this software stores and who can see it." />
      <Section title="What anyone can see"><p>The IDENTRA ID, category, brand, model, colour, month of registration, and the two statuses. Never your name, contact details, location, documents, or the full IMEI or serial number.</p></Section>
      <Section title="How your data is protected"><ul className="grid list-disc gap-2 pl-5"><li>IMEI and serial numbers are encrypted. Searches use a keyed fingerprint of the number.</li><li>Documents and photos are encrypted before they are stored. A reviewer can open them only after claiming your case, and each opening is logged.</li><li>Your profile photo is optional and shown only to you. It never appears on a public record, and is deleted when you change or remove it.</li><li>Your password is stored as a one-way hash.</li><li>When you check a device we count the search, but do not keep the number.</li></ul></Section>
      <Section title="Messages"><p>People who contact you about a device see neither your name nor your contact details. Our team reads a conversation only when someone in it reports it.</p></Section>
      <Section title="Deleting your account"><p>You can request deletion from your profile. We remove your personal details, documents and messages. An anonymous history of the device and the audit log remain, so records cannot be rewritten.</p></Section></>
  );
}
