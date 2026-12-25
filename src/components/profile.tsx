"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState, useSyncExternalStore } from "react";
import { api, Button, FormError, Input, Password, useAction, useToast } from "./client";
import { Icon } from "./icon";
import { calm, setMotion } from "./live";
import { cx } from "./ui";
function applyTheme(v: string, from?: DOMRect) {
  const root = document.documentElement, set = () => { root.dataset.theme = v; };
  if (from && document.startViewTransition && !calm()) {
    root.style.setProperty("--wipe-x", `${from.x + from.width / 2}px`); root.style.setProperty("--wipe-y", `${from.y + from.height / 2}px`); root.dataset.wipe = "";
    void document.startViewTransition(set).finished.finally(() => { delete root.dataset.wipe; });
  } else set();
  document.cookie = `theme=${v}; path=/; max-age=31536000; samesite=lax`;
}
const THEMES = [["light", "sun", "Light"], ["dark", "moon", "Dark"], ["system", "monitor", "Automatic"]];
const form = (e: React.FormEvent<HTMLFormElement>) => { e.preventDefault(); return Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>; };

export function ProfileForm({ fullName, country }: { fullName: string; country: string }) {
  const { busy, error, run, fieldError: f } = useAction(), toast = useToast(), router = useRouter();
  return <form method="post" className="grid gap-4" onSubmit={(e) => { const b = form(e); void run(() => api("PATCH", "me", b), () => { toast("Details saved"); router.refresh(); }); }}><Input label="Name" name="fullName" defaultValue={fullName} required autoComplete="name" error={f("fullName")} /><Input label="Country" name="country" optional defaultValue={country} autoComplete="country-name" error={f("country")} /><FormError error={error} /><Button type="submit" variant="secondary" busy={busy}>Save details</Button></form>;
}
/** Motion on or off, for this browser. Until it is used, the phone's own setting decides. */
export function MotionSwitch() {
  const on = useSyncExternalStore(() => () => {}, () => !calm(), () => true), [mine, set] = useState<boolean | null>(null), v = mine ?? on;
  return <button type="button" role="switch" aria-checked={v} onClick={() => { set(!v); setMotion(!v); }} className="card mt-3 flex min-h-17 w-full items-center gap-3.5 px-4 text-left"><span className="grid size-10 place-items-center rounded-2xl bg-blue-soft text-blue-ink"><Icon name={v ? "play" : "pause"} size={19} /></span><span className="min-w-0 flex-1"><span className="block font-semibold">Motion</span><span className="block text-sm text-muted">{v ? "Photos and screens move" : "Everything keeps still"}</span></span><span aria-hidden className={cx("relative h-8 w-13 shrink-0 rounded-full transition-colors duration-200", v ? "bg-blue" : "bg-line-strong")}><span className={cx("absolute top-1 left-1 size-6 rounded-full bg-white shadow transition-transform duration-300 ease-(--ease-spring)", v && "translate-x-5")} /></span></button>;
}
export function ThemePicker({ current }: { current: string }) {
  const [t, set] = useState(current);
  function pick(v: string, el: HTMLElement) { set(v); applyTheme(v, el.getBoundingClientRect()); void api("PATCH", "me", { theme: v }).catch(() => {}); }
  return <div role="radiogroup" aria-label="Appearance" className="relative grid grid-cols-3 gap-1 rounded-2xl bg-sunken p-1"><span aria-hidden className="absolute inset-y-1 left-1 w-[calc((100%-1rem)/3)] rounded-xl bg-surface shadow-card transition-transform duration-500 ease-(--ease-spring)" style={{ transform: `translateX(calc(${THEMES.findIndex(([v]) => v === t)} * (100% + 0.25rem)))` }} />{THEMES.map(([v, i, l]) => <button key={v} type="button" role="radio" aria-checked={t === v} onClick={(e) => pick(v, e.currentTarget)} className={cx("relative flex min-h-12 items-center justify-center gap-2 rounded-xl text-sm font-semibold transition-colors", t !== v && "text-muted")}><Icon name={i} size={17} />{l}</button>)}</div>;
}
export function ChangePassword() {
  const { busy, error, run, fieldError: f } = useAction(), toast = useToast(), [k, setK] = useState(0);
  return <form method="post" key={k} className="grid gap-4" onSubmit={(e) => { const b = form(e); void run(() => api("POST", "me/password", b), () => { toast("Password changed"); setK(k + 1); }); }}><Password label="Current password" name="current" autoComplete="current-password" required error={f("current") ?? f("password")} /><Password label="New password" name="next" autoComplete="new-password" required minLength={10} hint="At least 10 characters. Your other devices will be signed out." error={f("next")} /><FormError error={error} /><Button type="submit" variant="secondary" busy={busy}>Change password</Button></form>;
}
export function PhoneForm({ verified }: { verified: string | null }) {
  const [sent, setSent] = useState(false), [edit, setEdit] = useState(!verified), { busy, error, run, fieldError: f } = useAction(), router = useRouter(), toast = useToast();
  if (!edit) return <div className="card flex items-center justify-between p-4"><p className="font-medium">Number ending {verified}</p><Button size="sm" variant="ghost" onClick={() => setEdit(true)}>Change</Button></div>;
  if (sent) return <form method="post" className="grid gap-4" onSubmit={(e) => { const b = form(e); void run(() => api("POST", "me/phone/verify", b), () => { toast("Phone number confirmed"); setSent(false); setEdit(false); router.refresh(); }); }}><Input label="Code from the text message" name="code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} required error={f("code")} /><FormError error={error} /><Button type="submit" busy={busy}>Confirm number</Button></form>;
  return <form method="post" className="grid gap-4" onSubmit={(e) => { const b = form(e); void run(() => api("POST", "me/phone", b), () => setSent(true)); }}><Input label="Phone number" name="phone" type="tel" autoComplete="tel" required placeholder="+234 801 234 5678" error={f("phone")} hint="Include the country code. Nobody else can see it." /><FormError error={error} /><Button type="submit" variant="secondary" busy={busy}>Send a code</Button></form>;
}
export function DeleteAccount() {
  const [open, set] = useState(false), { busy, error, run, fieldError: f } = useAction(), router = useRouter();
  if (!open) return <><p className="mb-3 text-muted">We remove your personal details, documents and messages. An anonymous device history remains.</p><Button variant="danger-ghost" size="sm" className="-ml-3" onClick={() => set(true)}>Request deletion</Button></>;
  return <form method="post" className="grid gap-4" onSubmit={(e) => { const b = form(e); void run(() => api("POST", "me/deletion", b), () => router.refresh()); }}><p className="text-muted">Transfer any device you want someone else to keep before you continue.</p><Password label="Your password" name="password" autoComplete="current-password" required error={f("password")} /><FormError error={error} /><div className="grid grid-cols-2 gap-2"><Button variant="secondary" onClick={() => set(false)}>Cancel</Button><Button type="submit" variant="danger" busy={busy}>Request deletion</Button></div></form>;
}
export function DealerApply() {
  const { busy, error, run, fieldError: f } = useAction(), router = useRouter(), toast = useToast();
  return <form method="post" className="grid gap-4" onSubmit={(e) => { const b = form(e); void run(() => api("POST", "dealers/apply", b), () => { toast("Application sent"); router.refresh(); }); }}><Input label="Business name" name="businessName" required maxLength={120} error={f("businessName")} /><Input label="Company registration number" name="registrationNo" optional error={f("registrationNo")} /><Input label="City" name="city" optional error={f("city")} /><FormError error={error} /><Button type="submit" busy={busy}>Apply</Button></form>;
}
export function PushToggle({ publicKey }: { publicKey: string }) {
  const [state, setState] = useState<"hidden" | "off" | "on" | "denied">("hidden"), { busy, error, run } = useAction(), toast = useToast();
  useEffect(() => { (async () => {
    if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) return;
    if (Notification.permission === "denied") return setState("denied");
    const reg = await navigator.serviceWorker.getRegistration();
    if (reg) setState((await reg.pushManager.getSubscription()) ? "on" : "off");
  })().catch(() => {}); }, []);
  if (state === "hidden") return null;
  if (state === "denied") return <p className="rounded-2xl bg-sunken p-4 text-sm text-muted">Push notifications are blocked. You can allow them in your browser settings.</p>;
  const toggle = () => run(async () => {
    const reg = await navigator.serviceWorker.ready, cur = await reg.pushManager.getSubscription();
    if (cur) { await api("DELETE", "push", { endpoint: cur.endpoint }); await cur.unsubscribe(); return setState("off"); }
    if ((await Notification.requestPermission()) !== "granted") return setState("denied");
    const key = Uint8Array.from(atob(publicKey.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
    const s = (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key })).toJSON();
    await api("POST", "push", { endpoint: s.endpoint, keys: s.keys }); setState("on"); toast("Push notifications are on");
  });
  return <div className="card flex flex-wrap items-center justify-between gap-3 p-4"><div><p className="font-semibold">Push notifications</p><p className="text-sm text-muted">{state === "on" ? "On for this device" : "Hear about reports and messages straight away"}</p></div><Button size="sm" variant={state === "on" ? "secondary" : "primary"} busy={busy} onClick={toggle}>{state === "on" ? "Turn off" : "Turn on"}</Button><FormError error={error} /></div>;
}
