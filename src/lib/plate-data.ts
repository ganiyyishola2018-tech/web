import type { DeviceCard } from "@/server/devices";
export const plateData = (d: DeviceCard) => ({ id: d.id, reference: d.reference, name: d.name, line: d.name === `${d.brand} ${d.model}` ? [d.category, d.colour].filter(Boolean).join(", ") : `${d.brand} ${d.model}`, icon: d.icon, colour: d.colour, photoId: d.photo_id, device: d.device_status, ownership: d.ownership_status, sample: d.is_sample });
