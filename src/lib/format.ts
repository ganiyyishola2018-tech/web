type D = Date | string;
const f = (o: Intl.DateTimeFormatOptions) => { const x = new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", ...o }); return (d: D) => x.format(new Date(d)); };
export const date = f({ day: "numeric", month: "short", year: "numeric" });
export const dateTime = f({ day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
export const month = (ym: string) => f({ month: "long", year: "numeric" })(`${ym}-01`);
export function ago(d: D) {
  const s = Math.max(0, (Date.now() - new Date(d).getTime()) / 1000);
  if (s < 60) return "Just now";
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86_400) return `${Math.floor(s / 3600)} h ago`;
  if (s < 7 * 86_400) return `${Math.floor(s / 86_400)} d ago`;
  return date(d);
}
export const plural = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString("en")} ${n === 1 ? one : many}`;
export function safeNext(v: unknown, fallback = "/home") {
  // Same-site paths only. "//host" and "/\host" would leave the site.
  return typeof v === "string" && /^\/(?![/\\])[^\s\\]*$/.test(v) ? v : fallback;
}
export const isRecent = (d: D, days: number) => Date.now() - new Date(d).getTime() < days * 86_400_000;
