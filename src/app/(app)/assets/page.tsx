import type { Metadata } from "next";
import { DeviceCard } from "@/components/device-card";
import { Empty, LinkButton, PageHeader } from "@/components/ui";
import { plural } from "@/lib/format";
import { listDevices } from "@/server/devices";
import { pageUser } from "@/server/session";
export const metadata: Metadata = { title: "My assets" };
export default async function Page() {
  const devices = await listDevices((await pageUser()).id);
  return (<><PageHeader title="My assets" sub={devices.length ? plural(devices.length, "registered device") : undefined} action={devices.length > 0 && <LinkButton href="/register" size="sm">Register another</LinkButton>} />
    {devices.length ? <div className="grid gap-3">{devices.map((d) => <DeviceCard key={d.id} d={d} />)}</div> : <Empty icon="package" photo={{ name: "start", at: "50% 22%" }} title="Nothing registered yet" action={<LinkButton href="/register">Register a device</LinkButton>}>Your devices will appear here with their IDENTRA ID, status and history.</Empty>}</>);
}
