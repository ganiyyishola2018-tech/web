// Integration point for outside registries (GSMA, manufacturers, carriers, police). None is connected.
// Add a provider here only once an authorised agreement and credentials exist. A provider's answer is
// shown under its own name and is never merged into IDENTRA's own status.
export type ExternalResult = { provider: string; status: "clear" | "flagged" | "unavailable"; detail: string; checkedAt: string };
export interface ExternalRegistry { id: string; name: string; check(kind: string, value: string): Promise<ExternalResult> }

export const registries: ExternalRegistry[] = [];
