"use client";
import { useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useId, useRef, useState, type ComponentProps, type ReactNode } from "react";
import { Icon } from "./icon";
import { btn, cx, type Variant } from "./ui";

// ── talking to the API
export class ApiError extends Error {
  constructor(message: string, public code: string, public status: number, public detail: Record<string, unknown> & { fields?: Record<string, string>; field?: string } = {}) { super(message); }
}
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Retries lost connections with backoff. Only pass `retry` for calls that are safe to repeat. */
async function send(url: string, init: RequestInit, retry: boolean) {
  for (let i = 0; ; i++) {
    try {
      const r = await fetch(url, { ...init, signal: AbortSignal.timeout(45_000) });
      if (r.status >= 502 && retry && i < 2) { await wait(700 * 2 ** i); continue; }
      const j = await r.json().catch(() => null);
      if (r.ok) return j?.data;
      const { message, code, ...detail } = j?.error ?? { message: "The service is not answering. Try again in a moment.", code: "unavailable" };
      if (r.status === 401 && code === "signed_out") window.location.assign(`/signin?next=${encodeURIComponent(location.pathname + location.search)}`);
      throw new ApiError(message, code, r.status, detail);
    } catch (e) {
      if (e instanceof ApiError) throw e;
      if (retry && i < 2) { await wait(700 * 2 ** i); continue; }
      throw new ApiError(navigator.onLine ? "We could not reach IDENTRA. Check your connection and try again." : "You are offline. Your entries are still here. Try again when you are connected.", "network", 0);
    }
  }
}
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const api = (method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE", path: string, body?: unknown, o: { retry?: boolean } = {}): Promise<any> =>
  send(`/api/v1/${path}`, { method, headers: body === undefined ? undefined : { "Content-Type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) }, o.retry ?? method !== "POST");

/** Photos are resized in the browser first: faster on slow networks, and it strips location data. */
async function shrink(f: File): Promise<Blob> {
  if (!f.type.startsWith("image/")) return f;
  try {
    const img = await createImageBitmap(f, { imageOrientation: "from-image" });
    const k = Math.min(1, 1800 / Math.max(img.width, img.height));
    const c = document.createElement("canvas");
    c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
    const g = c.getContext("2d")!;
    g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); // JPEG has no transparency
    g.drawImage(img, 0, 0, c.width, c.height);
    return await new Promise<Blob>((ok, no) => c.toBlob((b) => (b ? ok(b) : no()), "image/jpeg", 0.84));
  } catch { return f; }
}
export type UploadedFile = { id: string; name: string; mime: string };
export async function uploadFile(f: File): Promise<UploadedFile> {
  const blob = await shrink(f);
  if (blob.size > 8 * 1024 * 1024) throw new ApiError("Files can be up to 8 MB.", "too_large", 413);
  const name = blob === f ? f.name : f.name.replace(/\.\w+$/, "") + ".jpg";
  return send("/api/v1/files", { method: "POST", headers: { "Content-Type": "application/octet-stream", "X-File-Name": encodeURIComponent(name) }, body: blob }, true);
}

export function useAction() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);
  const run = useCallback(async <T,>(fn: () => Promise<T>, after?: (r: T) => void) => {
    setBusy(true); setError(null);
    try { const r = await fn(); after?.(r); return r; } catch (e) {
      setError(e instanceof ApiError ? e : new ApiError("Something went wrong. Try again.", "client", 0));
      if (!(e instanceof ApiError)) console.error(e);
    } finally { setBusy(false); }
  }, []);
  const fieldError = (name: string) => error?.detail.fields?.[name] ?? (error?.detail.field === name ? error.message : undefined);
  return { busy, error, run, fieldError, clear: () => setError(null) };
}

// ── toasts
const ToastCtx = createContext<(m: string) => void>(() => {});
export const useToast = () => useContext(ToastCtx);
export function Toasts({ children }: { children: ReactNode }) {
  const [msg, set] = useState<{ m: string; k: number } | null>(null);
  const show = useCallback((m: string) => set({ m, k: Date.now() }), []);
  useEffect(() => { if (!msg) return; const t = setTimeout(() => set(null), 4500); return () => clearTimeout(t); }, [msg]);
  return (
    <ToastCtx.Provider value={show}>{children}
      <div aria-live="polite" className="pointer-events-none fixed inset-x-4 bottom-28 z-50 flex justify-center lg:bottom-8">
        {msg && <p key={msg.k} className="toast flex items-center gap-2.5 rounded-2xl bg-plate py-3 pr-4.5 pl-3.5 text-[0.93rem] font-semibold text-white shadow-lg ring-1 ring-white/10"><Icon name="circle-check" size={19} className="shrink-0 text-[#62d6a4]" />{msg.m}</p>}
      </div>
    </ToastCtx.Provider>
  );
}

// ── form pieces
export const Button = ({ variant, size, busy, className, children, ...p }: ComponentProps<"button"> & { variant?: Variant; size?: "sm" | "md"; busy?: boolean }) => (
  <button type="button" {...p} disabled={p.disabled || busy} aria-busy={busy} className={btn(variant, size, className)}>
    {busy && <span className="size-4 animate-spin rounded-full border-2 border-current border-r-transparent" />}{children}
  </button>
);
type FieldBase = { label: string; hint?: ReactNode; error?: string; optional?: boolean };
function Wrap({ id, label, hint, error, optional, children }: FieldBase & { id: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <label htmlFor={id} className="mb-1.5 flex items-baseline justify-between gap-2 text-[0.93rem] font-semibold">{label}{optional && <span className="text-sm font-normal text-muted">Optional</span>}</label>
      {children}
      {error ? <p id={`${id}-m`} role={error ? "alert" : undefined} className="mt-1.5 flex items-start gap-1.5 text-sm font-medium text-red-ink"><Icon name="circle-alert" size={16} className="mt-0.5 shrink-0" />{error}</p> : hint && <p id={`${id}-m`} role={error ? "alert" : undefined} className="mt-1.5 text-sm text-muted">{hint}</p>}
    </div>
  );
}
const described = (id: string, f: FieldBase) => ({ id, "aria-invalid": f.error ? true : undefined, "aria-describedby": f.error || f.hint ? `${id}-m` : undefined });
export function Input({ label, hint, error, optional, className, ...p }: FieldBase & ComponentProps<"input">) {
  const id = useId(), f = { label, hint, error, optional };
  return <Wrap id={id} {...f}><input {...p} {...described(id, f)} className={cx("field", className)} /></Wrap>;
}
/** One field, drawn as separate boxes, so pasting and codes filled in by the phone still work. */
export function CodeInput({ label, error, length = 6, name }: { label: string; error?: string; length?: number; name: string }) {
  const id = useId(), [v, set] = useState(""), [on, focus] = useState(false), at = Math.min(v.length, length - 1);
  return <Wrap id={id} label={label} error={error}><div className="relative"><div aria-hidden className="flex justify-between gap-2">{Array.from({ length }, (_, i) => <span key={i} className={cx("grid h-16 min-w-0 flex-1 place-items-center rounded-2xl border-2 bg-surface font-display text-2xl font-extrabold transition-[border-color,scale] duration-200", error ? "border-red" : on && i === at ? "scale-105 border-blue" : v[i] ? "border-ink" : "border-line-strong")}>{v[i] && <span key={v[i]} className="pop">{v[i]}</span>}</span>)}</div>
    <input {...described(id, { label, error })} name={name} value={v} onChange={(e) => set(e.target.value.replace(/\D/g, "").slice(0, length))} onFocus={() => focus(true)} onBlur={() => focus(false)} inputMode="numeric" autoComplete="one-time-code" required pattern={`\\d{${length}}`} className="absolute inset-0 size-full cursor-text opacity-0" /></div></Wrap>;
}
export function Password({ label = "Password", hint, error, ...p }: Partial<FieldBase> & ComponentProps<"input">) {
  const id = useId(), [show, set] = useState(false), f = { label, hint, error };
  return <Wrap id={id} {...f}><div className="relative"><input {...p} {...described(id, f)} type={show ? "text" : "password"} className="field pr-18" /><button type="button" onClick={() => set(!show)} aria-pressed={show} aria-label={show ? "Hide password" : "Show password"} className="absolute inset-y-1 right-1 rounded-lg px-3 text-sm font-semibold text-blue-ink">{show ? "Hide" : "Show"}</button></div></Wrap>;
}
export function Textarea({ label, hint, error, optional, ...p }: FieldBase & ComponentProps<"textarea">) {
  const id = useId(), f = { label, hint, error, optional };
  return <Wrap id={id} {...f}><textarea rows={4} {...p} {...described(id, f)} className="field resize-y" /></Wrap>;
}
export function Select({ label, hint, error, optional, children, ...p }: FieldBase & ComponentProps<"select">) {
  const id = useId(), f = { label, hint, error, optional };
  return <Wrap id={id} {...f}><select {...p} {...described(id, f)} className="field">{children}</select></Wrap>;
}
export function Choice({ name, value, current, onChange, title, children, icon }: { name: string; value: string; current: string | null; onChange: (v: string) => void; title: string; children?: ReactNode; icon?: string }) {
  const on = current === value;
  return (
    <label className={cx("flex cursor-pointer items-start gap-3 rounded-3xl border-2 p-4 transition-[background-color,border-color,scale] duration-200 active:scale-[0.985] has-focus-visible:outline-2 has-focus-visible:outline-blue", on ? "border-blue bg-blue-soft" : "border-transparent bg-surface shadow-card hover:border-line-strong")}>
      <input type="radio" name={name} value={value} checked={on} onChange={() => onChange(value)} className="sr-only" />
      {icon && <Icon name={icon} className={cx("mt-0.5 shrink-0", on ? "text-blue-ink" : "text-muted")} />}
      <span className="min-w-0 flex-1"><span className="block font-semibold">{title}</span>{children && <span className="mt-0.5 block text-sm text-muted">{children}</span>}</span>
      <span className={cx("mt-0.5 grid size-5 shrink-0 place-items-center rounded-full border-2", on ? "border-blue bg-blue text-on-blue" : "border-line-strong")}>{on && <Icon name="check" size={13} strokeWidth={3} className="pop" />}</span>
    </label>
  );
}
export const FormError = ({ error }: { error: ApiError | null }) => error && !error.detail.field && !(error.detail.fields && !error.detail.fields.form)
  ? <p role="alert" className="flex items-start gap-2.5 rounded-xl bg-red-soft p-3.5 text-[0.93rem] font-medium text-red-ink"><Icon name="circle-alert" className="shrink-0" />{error.message}</p> : null;

export function FilePicker({ label, hint, files, onChange, accept = "image/*,application/pdf", max = 10, capture }: { label: string; hint?: string; files: UploadedFile[]; onChange: (f: UploadedFile[]) => void; accept?: string; max?: number; capture?: boolean }) {
  const id = useId(), [pending, setPending] = useState(0), [error, setError] = useState<string | null>(null), latest = useRef(files);
  useEffect(() => { latest.current = files; }, [files]);
  async function add(list: FileList | null) {
    setError(null);
    const picked = [...(list ?? [])].slice(0, max - files.length);
    setPending((n) => n + picked.length);
    // One at a time: kinder to slow connections, and one failure does not lose the rest.
    for (const f of picked) {
      try { const u = await uploadFile(f); latest.current = [...latest.current, u]; onChange(latest.current); } catch (e) { setError(`${f.name}: ${(e as Error).message}`); }
      setPending((n) => n - 1);
    }
  }
  // On a slow connection a file can be chosen before this component is running. Pick it up now.
  const input = useRef<HTMLInputElement>(null), first = useRef(add);
  useEffect(() => { const el = input.current; if (el?.files?.length) { void first.current(el.files); el.value = ""; } }, []);
  return (
    <div>
      <p className="mb-1.5 flex items-baseline justify-between gap-2 text-[0.93rem] font-semibold">{label}</p>
      {files.length > 0 && <ul className="mb-2 grid gap-2">{files.map((f) => (
        <li key={f.id} className="pop flex items-center gap-3 rounded-2xl bg-surface p-2 shadow-card">
          {f.mime.startsWith("image/") ? <img src={`/api/v1/files/${f.id}`} alt="" className="size-11 rounded-lg object-cover" /> : <span className="grid size-11 place-items-center rounded-lg bg-sunken text-muted"><Icon name="file" /></span>}
          <span className="min-w-0 flex-1 truncate text-sm font-medium">{f.name}</span>
          <button type="button" aria-label={`Remove ${f.name}`} onClick={() => onChange(files.filter((x) => x.id !== f.id))} className="grid size-11 place-items-center rounded-lg text-muted hover:bg-sunken"><Icon name="x" /></button>
        </li>))}</ul>}
      {files.length < max && <label htmlFor={id} className="flex min-h-20 cursor-pointer items-center justify-center gap-3 rounded-3xl border-2 border-dashed border-line-strong bg-surface px-4 py-5 text-center transition-[background-color,scale] duration-150 hover:bg-sunken active:scale-[0.985] has-focus-visible:outline-2 has-focus-visible:outline-blue">
        <input ref={input} id={id} type="file" accept={accept} multiple={!capture} className="sr-only" aria-label={label} onChange={(e) => { void add(e.target.files); e.target.value = ""; }} />
        {pending ? <span role="status" className="flex items-center gap-2 font-medium text-muted"><span className="size-4 animate-spin rounded-full border-2 border-current border-r-transparent" />Uploading {pending}</span>
          : <><Icon name={accept.includes("pdf") ? "upload" : "camera"} className="text-blue-ink" /><span className="font-semibold text-blue-ink">{files.length ? "Add another" : "Choose files"}</span></>}
      </label>}
      {error ? <p role="alert" className="mt-1.5 text-sm font-medium text-red-ink">{error}</p> : hint && <p className="mt-1.5 text-sm text-muted">{hint}</p>}
    </div>
  );
}

/** A native dialog, so focus handling and Escape come from the browser. */
export function Dialog({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null), id = useId(), [shown, setShown] = useState(open);
  if (open && !shown) setShown(true);
  // The contents stay while the sheet leaves, then go.
  useEffect(() => { if (open || !shown) return; const t = setTimeout(() => setShown(false), 230); return () => clearTimeout(t); }, [open, shown]);
  useEffect(() => { const d = ref.current!; if (open && !d.open) d.showModal(); if (!open && d.open) d.close(); }, [open]);
  return (
    <dialog ref={ref} onClose={onClose} aria-labelledby={id} onClick={(e) => { if (e.target === ref.current) onClose(); }}
      className="sheet-dialog m-auto mb-0 w-full max-w-md rounded-t-[2rem] bg-surface p-0 text-ink backdrop:bg-[#0a1121]/55 sm:mb-auto sm:rounded-3xl">
      {(open || shown) && <div className="p-5 pb-8 sm:p-6"><div className="mb-3 flex items-start justify-between gap-4"><h2 id={id} className="text-2xl font-extrabold">{title}</h2><button type="button" aria-label="Close" onClick={onClose} className="-mt-1.5 -mr-1.5 grid size-11 place-items-center rounded-lg text-muted hover:bg-sunken"><Icon name="x" /></button></div>{children}</div>}
    </dialog>
  );
}

/** A button that runs one API call, asking first when the action is hard to undo. */
export function ActionButton({ method = "POST", path, body, confirm, done, to, children, variant = "secondary", size, className, note }: {
  method?: "POST" | "DELETE" | "PATCH"; path: string; body?: object; confirm?: { title: string; text: ReactNode; action: string; danger?: boolean }; done?: string; to?: string; children: ReactNode; variant?: Variant; size?: "sm" | "md"; className?: string;
  note?: { label: string; key: string; required?: boolean };
}) {
  const [open, setOpen] = useState(false), [text, setText] = useState(""), { busy, error, run, fieldError } = useAction(), router = useRouter(), toast = useToast();
  const go = () => run(() => api(method, path, { ...body, ...(note ? { [note.key]: text } : {}) }, { retry: false }), () => { setOpen(false); setText(""); if (done) toast(done); if (to) router.push(to); router.refresh(); });
  const ask = !!confirm || !!note;
  return (
    <>
      <Button variant={variant} size={size} className={className} busy={busy && !open} onClick={() => (ask ? setOpen(true) : go())}>{children}</Button>
      {!ask && error && <p role="alert" className="w-full text-sm font-medium text-red-ink">{error.message}</p>}
      {ask && <Dialog open={open} onClose={() => setOpen(false)} title={confirm?.title ?? "Confirm"}>
        <form method="post" className="grid gap-4" onSubmit={(e) => { e.preventDefault(); void go(); }}>
          {confirm?.text && <div className="text-muted">{confirm.text}</div>}
          {note && <Textarea label={note.label} optional={!note.required} required={note.required} value={text} onChange={(e) => setText(e.target.value)} error={fieldError(note.key)} rows={3} />}
          <FormError error={error} />
          <div className="grid grid-cols-2 gap-2"><Button variant="secondary" onClick={() => setOpen(false)}>Cancel</Button><Button type="submit" busy={busy} variant={confirm?.danger ? "danger" : "primary"}>{confirm?.action ?? "Confirm"}</Button></div>
        </form>
      </Dialog>}
    </>
  );
}
export function CopyButton({ value, label = "Copy" }: { value: string; label?: string }) {
  const toast = useToast();
  return <Button size="sm" variant="secondary" onClick={() => navigator.clipboard.writeText(value).then(() => toast("Copied"), () => toast("Copying is blocked in this browser"))}><Icon name="copy" size={16} />{label}</Button>;
}
