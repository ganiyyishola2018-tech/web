import type { Metadata } from "next";
import { PageHeader, Section, StatusBadge } from "@/components/ui";
import { DEVICE, DISCLAIMER, OWNERSHIP } from "@/lib/status";
export const metadata: Metadata = { title: "What our records mean" };
const dev = [["no_report", "No active report in IDENTRA. It is not a guarantee."], ["reported_lost", "The registered user says it is missing. We show whether our team has reviewed the report."], ["reported_stolen", "The registered user says it was stolen. Until it is reviewed, treat it as an allegation."], ["under_investigation", "Someone disputes the report and our team is looking into it."], ["recovered", "It was reported before and has since been recovered."], ["ownership_disputed", "Two people claim the device and our team has accepted the case."]];
const own = [["unverified", "Someone registered it. They have not proven that it is theirs."], ["verified", "A person on our team reviewed evidence, such as a receipt that matches the device."], ["disputed", "The ownership record is being contested."]];
export default function Page() {
  const list = (items: string[][], map: typeof DEVICE) => <ul className="card divide-y divide-line px-4">{items.map(([k, t]) => <li key={k} className="grid gap-2 py-4 sm:grid-cols-[14rem_1fr]"><span><StatusBadge map={map} value={k} /></span><span className="text-[0.95rem]">{t}</span></li>)}</ul>;
  return (
    <><PageHeader title="What our records mean" sub="IDENTRA keeps two separate facts about every device: what has been reported, and who has proven ownership." />
      <Section title="Device status">{list(dev, DEVICE)}</Section>
      <Section title="Ownership status">{list(own, OWNERSHIP)}</Section>
      <Section title="What IDENTRA cannot tell you"><div className="grid gap-3 text-[0.98rem]"><p>{DISCLAIMER}</p><p>An IDENTRA ID points to a record on this platform. It does not prove that a device is authentic, and a QR code can be copied onto another device. Always compare the brand, model, colour and number.</p><p>Registering a device is not proof of legal ownership, and being first to register it gives nobody a stronger claim.</p><p>We are not connected to any manufacturer, mobile network, official registry or police database. If that changes, results from outside sources will be shown separately and named.</p></div></Section></>
  );
}
