"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { CodeForm } from "./auth";
import { ActionButton, api, Button, CopyButton, Dialog, FormError, Input, Password, Select, Textarea, useAction, useToast } from "./client";
import { Icon } from "./icon";
import { SignOut } from "./nav";
import { btn, ConsoleMark, cx, type Variant } from "./ui";

export type NavItem = { href: string; label: string; icon: string; count?: number };
export type NavGroup = { title?: string; items: NavItem[] };
/** The console frame: one bar across the top, then work, records and control down the side. */
export function AdminNav({ groups, who, role }: { groups: NavGroup[]; who: string; role: string }) {
  const path = usePathname(), [open, set] = useState(false);
  const list = <div className="grid gap-5">{groups.map((g) => <div key={g.title ?? ""}>{g.title && <h2 className="mb-1 px-2.5 text-[0.8rem] font-medium text-muted">{g.title}</h2>}<ul className="grid gap-px">{g.items.map((i) => { const on = i.href === "/admin" ? path === i.href : path.startsWith(i.href); return <li key={i.href}><Link href={i.href} onClick={() => set(false)} aria-current={on ? "page" : undefined} className={cx("flex min-h-11 items-center gap-2.5 rounded-lg px-2.5 text-sm font-medium lg:min-h-9", on ? "bg-plate text-ink" : "text-muted hover:bg-sunken hover:text-ink")}><Icon name={i.icon} size={17} />{i.label}{!!i.count && <span className="ml-auto font-semibold text-ink tabular-nums">{i.count}</span>}</Link></li>; })}</ul></div>)}</div>;
  return (<>
    <a href="#main" className="sr-only z-50 rounded-lg bg-plate px-4 py-3 font-semibold focus:not-sr-only focus:fixed focus:top-2 focus:left-2">Skip to content</a>
    <header className="sticky top-0 z-30 border-b border-line bg-surface"><div className="flex h-14 items-center justify-between gap-4 px-4 lg:px-5">
      <Link href="/admin" aria-label="Console overview" className="flex"><ConsoleMark /></Link>
      <div className="hidden min-w-0 items-center gap-4 lg:flex"><p className="truncate text-sm"><span className="font-semibold">{who}</span> <span className="text-muted">{role}</span></p><div><SignOut to="/admin/signin" className="lg:min-h-9" /></div></div>
      <button type="button" aria-expanded={open} onClick={() => set(!open)} className="min-h-11 rounded-lg px-3 text-sm font-semibold hover:bg-sunken lg:hidden">{open ? "Close" : "Menu"}</button></div>
      {open && <nav aria-label="Admin" className="max-h-[calc(100dvh-3.5rem)] overflow-y-auto border-t border-line p-3 lg:hidden">{list}<div className="mt-4 border-t border-line pt-3"><p className="px-3 text-sm"><span className="font-semibold">{who}</span> <span className="text-muted">{role}</span></p><SignOut to="/admin/signin" /></div></nav>}
    </header>
    <aside className="sticky top-14 hidden h-[calc(100dvh-3.5rem)] overflow-y-auto border-r border-line px-2.5 py-4 lg:block"><nav aria-label="Admin">{list}</nav></aside>
  </>);
}
export function StaffSignIn({ next }: { next: string }) {
  const { busy, error, run, fieldError: f } = useAction();
  return <><h1 className="mb-1 text-2xl font-bold">Staff sign in</h1><p className="mb-6 text-sm text-muted">Sign-ins and decisions made here are recorded.</p>
    <form method="post" className="grid gap-4" onSubmit={(e) => { e.preventDefault(); const b = Object.fromEntries(new FormData(e.currentTarget)); void run(() => api("POST", "staff/signin", b), (r) => window.location.assign(r?.needsCode ? `/admin/signin?code=1&next=${encodeURIComponent(next)}` : next)); }}>
      <Input label="Email" name="email" type="email" autoComplete="email" inputMode="email" required error={f("email")} />
      <Password name="password" autoComplete="current-password" required error={f("password")} />
      <FormError error={error} /><Button type="submit" busy={busy}>Sign in</Button>
    </form></>;
}

export const StaffCode = ({ email, next, devInbox }: { email: string; next: string; devInbox: boolean }) => (<><h1 className="mb-1 text-2xl font-bold">Check your email</h1><p className="mb-6 text-sm text-muted">This browser is new to your account. We sent a 6-digit code to <strong className="break-all text-ink">{email}</strong>.</p>
  <CodeForm path="auth/signin-code" resend="auth/signin-resend" resent="A new code is on its way" submit="Continue" next={next} restart={`/admin/signin?next=${encodeURIComponent(next)}`} devInbox={devInbox} /></>);

/** Claims or releases a case. Evidence stays locked until it is claimed. */
export function ClaimBar({ type, id, state, assignee }: { type: string; id: string; state: "mine" | "free" | "other" | "closed"; assignee: string | null }) {
  if (state === "closed") return null;
  return <div className={cx("mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl p-4", state === "mine" ? "bg-green-soft" : "bg-amber-soft")}><p className="flex items-center gap-2.5 font-medium"><Icon name={state === "mine" ? "check" : "lock"} />{state === "mine" ? "This case is yours. Evidence you open is logged." : state === "other" ? `${assignee} is working on this case.` : "Claim this case to open its evidence and decide it."}</p>{state === "mine" ? <ActionButton size="sm" path={`admin/${type}/${id}/claim`} body={{ release: true }}>Release case</ActionButton> : state === "free" && <ActionButton size="sm" variant="primary" path={`admin/${type}/${id}/claim`}>Claim case</ActionButton>}</div>;
}

export type Decision = { label: string; path: string; body: object; variant?: Variant; done: string; hint: string; noteRequired?: boolean };
export function Decide({ actions, title = "Decision", noteKey = "note", noteHint }: { actions: Decision[]; title?: string; noteKey?: string; noteHint?: string }) {
  const [note, setNote] = useState(""), [pick, setPick] = useState<Decision | null>(null), { busy, error, run, clear } = useAction(), router = useRouter(), toast = useToast();
  return <section className="card p-5"><h2 className="text-lg font-bold">{title}</h2><div className="mt-3"><Textarea label="Explanation" value={note} onChange={(e) => { setNote(e.target.value); clear(); }} hint={noteHint ?? "The person sees this text. Do not mention anyone else involved."} rows={4} maxLength={2000} /></div>
    <div className="mt-4 grid gap-2">{actions.map((a) => <Button key={a.label} variant={a.variant ?? "secondary"} disabled={a.noteRequired && note.trim().length < 10} onClick={() => setPick(a)}>{a.label}</Button>)}</div>
    <Dialog open={!!pick} onClose={() => { setPick(null); clear(); }} title={pick?.label ?? ""}><p className="text-muted">{pick?.hint}</p><div className="mt-4 grid gap-3"><FormError error={error} /><div className="grid grid-cols-2 gap-2"><Button variant="secondary" onClick={() => setPick(null)}>Cancel</Button><Button variant={pick?.variant === "danger" ? "danger" : "primary"} busy={busy} onClick={() => run(() => api("POST", pick!.path, { ...pick!.body, [noteKey]: note }), () => { toast(pick!.done); setPick(null); setNote(""); router.refresh(); })}>Confirm</Button></div></div></Dialog></section>;
}

export function StaffReveal({ path, last4 }: { path: string; last4: string }) {
  const [v, setV] = useState<string | null>(null), [open, set] = useState(false), [reason, setReason] = useState(""), { busy, error, run } = useAction();
  if (v) return <span className="ref select-all">{v}</span>;
  return <span className="inline-flex items-center gap-2"><span className="tabular-nums">•••• {last4}</span><Button size="sm" variant="ghost" onClick={() => set(true)}>Reveal</Button><Dialog open={open} onClose={() => set(false)} title="Reveal the full number"><form method="post" className="grid gap-4" onSubmit={(e) => { e.preventDefault(); void run(() => api("POST", path, { reason }), (r) => { setV(r.value); set(false); }); }}><Input label="Reason" value={reason} onChange={(e) => setReason(e.target.value)} required minLength={5} hint="Written to the audit log with your name." /><FormError error={error} /><Button type="submit" busy={busy}>Reveal</Button></form></Dialog></span>;
}

const ROLES = [["super_admin", "Super admin"], ["verifier", "Ownership verifier"], ["investigator", "Investigator"], ["support", "Support"], ["auditor", "Auditor"]];
export function StaffForm() {
  const { busy, error, run, fieldError: f } = useAction(), router = useRouter(), toast = useToast(), [k, setK] = useState(0);
  return <form method="post" key={k} className="card grid items-end gap-4 p-5 sm:grid-cols-[1fr_14rem_auto]" onSubmit={(e) => { e.preventDefault(); const b = Object.fromEntries(new FormData(e.currentTarget)); void run(() => api("POST", "admin/staff", { ...b, active: true }), () => { toast("Staff access saved"); setK(k + 1); router.refresh(); }); }}><Input label="Email of an existing account" name="email" type="email" required error={f("email")} /><Select label="Role" name="role" defaultValue="verifier">{ROLES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</Select><Button type="submit" busy={busy}>Give access</Button><div className="sm:col-span-3 empty:hidden"><FormError error={error} /></div></form>;
}
export function VerifyChain() {
  const { busy, error, run } = useAction(), [r, set] = useState<{ broken: number | null; length: number } | null>(null);
  return <div className="flex flex-wrap items-center gap-3"><Button size="sm" variant="secondary" busy={busy} onClick={() => run(() => api("POST", "admin/audit/verify", {}), set)}>Check integrity</Button>{r && <p role="status" className={cx("text-sm font-semibold", r.broken ? "text-red-ink" : "text-green-ink")}>{r.broken ? `Entry ${r.broken} was altered or removed` : `All ${r.length.toLocaleString("en")} entries are intact`}</p>}<FormError error={error} /></div>;
}
export function TotpForm({ enrolled }: { enrolled: boolean }) {
  const [setup, setSetup] = useState<{ secret: string; uri: string } | null>(null), [qr, setQr] = useState(""), { busy, error, run, fieldError: f } = useAction();
  const start = () => run(async () => { const r = await api("POST", "staff/totp/start", {}); const { default: QR } = await import("qrcode"); setQr(await QR.toString(r.uri, { type: "svg", margin: 0 })); setSetup(r); });
  if (!enrolled && !setup) return <div className="grid gap-4"><p className="text-muted">Staff accounts need an authenticator app, such as Google Authenticator or 1Password.</p><FormError error={error} /><Button busy={busy} onClick={start}>Set up authenticator</Button></div>;
  return <form method="post" className="grid gap-4" onSubmit={(e) => { e.preventDefault(); const b = Object.fromEntries(new FormData(e.currentTarget)); void run(() => api("POST", "staff/totp/check", b), () => window.location.assign("/admin")); }}>{setup && <div className="grid gap-5">
    {/* A phone cannot scan its own screen, so there the app link and the key come first. */}
    <div className="grid gap-3 lg:order-last"><a href={setup.uri} className={btn("primary", "md", "lg:hidden")}>Open in authenticator app</a><CopyButton value={setup.secret} label="Copy key" /><p className="text-center text-sm text-muted"><span className="lg:hidden">If nothing opens, copy the key. </span>In your app, choose <strong className="font-semibold text-ink">Enter a setup key</strong> and <strong className="font-semibold text-ink">Time based</strong>.<br /><code className="mt-1 inline-block break-all text-ink select-all">{setup.secret}</code></p></div>
    <div className="grid justify-items-center gap-2"><p className="text-sm text-muted"><span className="lg:hidden">Using a second phone? Scan this with its app.</span><span className="hidden lg:inline">Scan this with your authenticator app.</span></p><div className="w-48 rounded-2xl bg-white p-4 [&_svg]:block" dangerouslySetInnerHTML={{ __html: qr }} /></div></div>}<Input label="6-digit code" name="code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} required error={f("code")} /><FormError error={error} /><Button type="submit" busy={busy}>Continue</Button></form>;
}

/** Registrations per day. One series, so the title names it and there is no legend. */
export function DailyChart({ data }: { data: { day: string; n: number }[] }) {
  const [at, setAt] = useState<number | null>(null), max = Math.max(4, ...data.map((d) => d.n)), top = Math.ceil(max / 4) * 4, W = 720, H = 200, w = W / data.length;
  const y = (n: number) => (H - 8) * (1 - n / top) + 7, label = (d: string) => new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(d));
  return <div><div className="pl-7" onPointerLeave={() => setAt(null)}><div className="relative">
    {[0, top / 2, top].map((t) => <span key={t} aria-hidden className="absolute -left-7 w-5 -translate-y-1/2 text-right text-xs text-muted tabular-nums" style={{ top: `${(y(t) / H) * 100}%` }}>{t}</span>)}
    <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="block h-44 w-full sm:h-52" role="img" aria-label={`Registrations per day over 30 days, ${data.reduce((a, d) => a + d.n, 0)} in total`}>
      {[0, top / 2, top].map((t) => <line key={t} x1={0} x2={W} y1={y(t)} y2={y(t)} stroke="var(--c-line)" vectorEffect="non-scaling-stroke" />)}
      {data.map((d, i) => { const h = y(0) - y(d.n), x = i * w + 2, bw = w - 4, r = Math.min(4, h); return <g key={d.day} onPointerEnter={() => setAt(i)}><rect x={i * w} y={0} width={w} height={H} fill="transparent" />{h > 0 && <path d={`M${x} ${y(0)}V${y(d.n) + r}a${r} ${r} 0 0 1 ${r}-${r}h${bw - 2 * r}a${r} ${r} 0 0 1 ${r} ${r}V${y(0)}Z`} fill="var(--c-blue)" opacity={at === null || at === i ? 1 : 0.45} />}</g>; })}
    </svg>
    {at !== null && <p className="pointer-events-none absolute top-0 -translate-x-1/2 rounded-lg bg-plate px-2.5 py-1.5 text-sm font-medium whitespace-nowrap text-white" style={{ left: `${Math.min(90, Math.max(10, ((at + 0.5) / data.length) * 100))}%` }}>{label(data[at].day)}: {data[at].n}</p>}
    </div><div aria-hidden className="mt-1.5 flex justify-between text-xs text-muted">{[0, 14, 29].map((i) => <span key={i}>{data[i] && label(data[i].day)}</span>)}</div>
  </div><details className="mt-2 text-sm"><summary className="inline-block py-1 font-medium text-muted hover:text-ink">Show as a table</summary><table className="mt-1 w-full max-w-xs"><thead><tr className="text-left text-muted"><th className="py-1 font-medium">Day</th><th className="py-1 text-right font-medium">Registrations</th></tr></thead><tbody>{data.filter((d) => d.n).map((d) => <tr key={d.day}><td className="py-0.5">{label(d.day)}</td><td className="text-right tabular-nums">{d.n}</td></tr>)}</tbody></table></details></div>;
}
