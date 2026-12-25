import type { Metadata } from "next";
import { DisputeForm } from "@/components/forms";
import { PageHeader } from "@/components/ui";
import { parseReference } from "@/lib/identifiers";
export const metadata: Metadata = { title: "Open a dispute" };
export default async function Page({ searchParams }: { searchParams: Promise<{ ref?: string; kind?: string }> }) {
  const { ref, kind } = await searchParams;
  return <><PageHeader title="Open a dispute" sub="An investigator will compare the evidence from both sides. Being registered first does not decide it." back={{ href: "/disputes", label: "Disputes" }} /><DisputeForm reference={parseReference(ref ?? "") ?? ""} kind={["duplicate_identifier", "false_report"].includes(kind ?? "") ? kind! : "ownership"} /></>;
}
