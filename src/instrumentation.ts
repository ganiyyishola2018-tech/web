/** Hosts without a scheduler can let the server do its own housekeeping: set MAINTENANCE_MINUTES. */
export async function register() {
  const minutes = Number(process.env.MAINTENANCE_MINUTES ?? 0);
  if (process.env.NEXT_RUNTIME !== "nodejs" || !(minutes > 0)) return;
  const { maintain } = await import("@/server/maintenance");
  setInterval(() => void maintain().catch((e) => console.error("maintenance", e)), minutes * 60_000).unref();
}
