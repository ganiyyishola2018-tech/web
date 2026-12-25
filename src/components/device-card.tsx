import Link from "next/link";
import type { DeviceCard as D } from "@/server/devices";
import { DeviceBadges, DeviceThumb, SampleTag } from "./ui";
export const DeviceCard = ({ d }: { d: D }) => (
  <Link href={`/assets/${d.id}`} className="card flex gap-4 p-3.5 transition-colors hover:border-line-strong">
    <DeviceThumb photoId={d.photo_id} icon={d.icon} />
    <span className="min-w-0 flex-1"><span className="block truncate font-semibold">{d.name}</span><span className="block truncate text-sm text-muted">{d.name === `${d.brand} ${d.model}` ? d.category : `${d.brand} ${d.model}`}</span><span className="ref mt-0.5 block text-sm">{d.reference}</span><span className="mt-2 flex flex-wrap gap-1.5"><DeviceBadges device={d.device_status} ownership={d.ownership_status} />{d.is_sample && <SampleTag />}</span></span>
  </Link>
);
