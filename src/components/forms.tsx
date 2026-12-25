"use client";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { api, Button, Choice, FilePicker, FormError, Input, Password, Select, Textarea, useAction, useToast, type UploadedFile } from "./client";
import { Icon } from "./icon";
import { cx, DeviceThumb, Notice } from "./ui";

const form = (e: React.FormEvent<HTMLFormElement>) => { e.preventDefault(); return Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>; };
const today = () => new Date().toISOString().slice(0, 10);

export function EditDevice({ d }: { d: { id: string; name: string; colour: string; purchaseDate: string; details: string; marks: string; alternative: boolean } }) {
  const { busy, error, run, fieldError: f } = useAction(), router = useRouter(), toast = useToast();
  return <form method="post" className="grid gap-4" onSubmit={(e) => { const b = form(e); void run(() => api("PATCH", `devices/${d.id}`, b), () => { toast("Changes saved"); router.push(`/assets/${d.id}`); router.refresh(); }); }}>
    <Input label="Name" name="name" defaultValue={d.name} required maxLength={80} error={f("name")} /><Input label="Colour" name="colour" optional defaultValue={d.colour} maxLength={40} error={f("colour")} /><Input label="Purchase date" name="purchaseDate" type="date" optional defaultValue={d.purchaseDate} max={today()} error={f("purchaseDate")} />
    <Textarea label="Distinctive marks" name="marks" optional={!d.alternative} defaultValue={d.marks} error={f("marks")} /><Textarea label="Private notes" name="details" optional defaultValue={d.details} error={f("details")} /><FormError error={error} /><Button type="submit" busy={busy}>Save changes</Button></form>;
}

export function VerifyOwnership({ id, saved, dealers }: { id: string; saved: { id: string; name: string }[]; dealers: { id: string; business_name: string; city: string | null }[] }) {
  const [method, setMethod] = useState("receipt"), [files, setFiles] = useState<UploadedFile[]>([]), [reuse, setReuse] = useState<string[]>(saved.map((s) => s.id)), [dealer, setDealer] = useState(""), [text, setText] = useState("");
  const { busy, error, run, fieldError: f } = useAction(), router = useRouter(), toast = useToast();
  return <form method="post" className="grid gap-5" onSubmit={(e) => { e.preventDefault(); void run(() => api("POST", `devices/${id}/verification`, { method, statement: text, dealerId: method === "dealer" ? dealer : undefined, reuse, evidence: files.map((x) => ({ fileId: x.id, kind: method === "receipt" ? "receipt" : "other" })) }), () => { toast("Sent for review"); router.push(`/assets/${id}`); router.refresh(); }); }}>
    <fieldset className="grid gap-2.5"><legend className="mb-2 font-semibold">How can you show it is yours?</legend>
      <Choice name="m" value="receipt" current={method} onChange={setMethod} icon="file" title="Purchase receipt or invoice">Best if it shows the IMEI or serial number.</Choice>
      {dealers.length > 0 && <Choice name="m" value="dealer" current={method} onChange={setMethod} icon="store" title="Ask the shop that sold it">An authorised dealer confirms the sale, and then our team decides.</Choice>}
      <Choice name="m" value="other" current={method} onChange={setMethod} icon="package" title="Other evidence">A photo of the original box with its label, a warranty card, or an insurance document.</Choice></fieldset>
    <p className="text-sm text-muted">Did the previous owner have it verified? Ask them to transfer it to you on IDENTRA, and the status comes with it.</p>
    {method === "dealer" && <Select label="Dealer" value={dealer} onChange={(e) => setDealer(e.target.value)} required error={f("dealerId")} hint="They will see your documents, the device and the last digits of its numbers."><option value="">Choose a dealer</option>{dealers.map((x) => <option key={x.id} value={x.id}>{x.business_name}{x.city && `, ${x.city}`}</option>)}</Select>}
    {saved.length > 0 && <fieldset><legend className="mb-1.5 text-[0.93rem] font-semibold">Use documents you already added</legend><div className="card divide-y divide-line">{saved.map((s) => <label key={s.id} className="flex min-h-12 cursor-pointer items-center gap-3 px-4"><input type="checkbox" checked={reuse.includes(s.id)} onChange={(e) => setReuse(e.target.checked ? [...reuse, s.id] : reuse.filter((r) => r !== s.id))} className="size-5 accent-[var(--c-blue)]" /><span className="min-w-0 truncate">{s.name}</span></label>)}</div></fieldset>}
    <FilePicker label="Add documents" files={files} onChange={setFiles} hint="You can cover card numbers and your address. Keep the date, the seller and the device visible." />
    <Textarea label="Note for the reviewer" optional={method !== "other"} value={text} onChange={(e) => setText(e.target.value)} maxLength={2000} error={f("statement")} rows={3} />
    <FormError error={error} /><Button type="submit" busy={busy}>Send for review</Button>
    <p className="flex gap-2 text-sm text-muted"><Icon name="lock" size={17} className="mt-0.5 shrink-0" />Documents are encrypted. Only the reviewer assigned to your case can open them, and every opening is logged.</p></form>;
}

export function StartTransfer({ id, verified }: { id: string; verified: boolean }) {
  const { busy, error, run, fieldError: f } = useAction(), router = useRouter(), toast = useToast();
  return <form method="post" className="grid gap-4" onSubmit={(e) => { const b = form(e); void run(() => api("POST", `devices/${id}/transfer`, b), () => { toast("Transfer request sent"); router.push(`/assets/${id}`); router.refresh(); }); }}>
    <Notice icon="transfer" title="What happens next"><ul className="mt-1 grid list-disc gap-1 pl-4"><li>The new owner accepts from their own account within 7 days.</li><li>{verified ? "Your verified status passes to them." : "The device is unverified, so it stays unverified for them."}</li><li>Your name is shown to them now. Your photos, documents and notes are not.</li></ul></Notice>
    <Input label="New owner's email" name="email" type="email" inputMode="email" autoComplete="off" required error={f("email")} hint="They must sign in with this exact address." /><Textarea label="Message" name="note" optional rows={2} maxLength={500} error={f("note")} />
    <Password label="Your password" name="password" autoComplete="current-password" required error={f("password")} hint="To make sure it is really you." /><FormError error={error} /><Button type="submit" busy={busy}>Send transfer request</Button></form>;
}

export type Reportable = { id: string; name: string; line: string; icon: string; photoId: string | null };
export function ReportForm({ devices, initial }: { devices: Reportable[]; initial: string | null }) {
  const [device, setDevice] = useState<string | null>(initial), [kind, setKind] = useState<string | null>(null), [files, setFiles] = useState<UploadedFile[]>([]);
  const { busy, error, run, fieldError: f } = useAction(), router = useRouter();
  return <form method="post" className="grid gap-6" onSubmit={(e) => { const b = form(e); void run(() => api("POST", "reports", { ...b, deviceId: device, kind, fileIds: files.map((x) => x.id) }), (r) => { router.push(`/reports/${r.reference}?new=1`); router.refresh(); }); }}>
    <fieldset><legend className="mb-2 font-semibold">Which device?</legend><div className="grid gap-2">{devices.map((d) => <label key={d.id} className={cx("flex cursor-pointer items-center gap-3 rounded-3xl border-2 p-3 transition-[background-color,border-color,scale] duration-200 active:scale-[0.985] has-focus-visible:outline-2 has-focus-visible:outline-blue", device === d.id ? "border-blue bg-blue-soft" : "border-transparent bg-surface shadow-card hover:border-line-strong")}><input type="radio" name="d" required checked={device === d.id} onChange={() => setDevice(d.id)} className="sr-only" /><DeviceThumb size="sm" icon={d.icon} photoId={d.photoId} /><span className="min-w-0 flex-1"><span className="block truncate font-semibold">{d.name}</span><span className="block truncate text-sm text-muted">{d.line}</span></span>{device === d.id && <Icon name="circle-check" className="pop mr-1 text-blue-ink" />}</label>)}</div></fieldset>
    <fieldset><legend className="mb-2 font-semibold">What happened?</legend><div className="grid gap-2 sm:grid-cols-2"><Choice name="k" value="lost" current={kind} onChange={setKind} icon="map-pin-off" title="I lost it" /><Choice name="k" value="stolen" current={kind} onChange={setKind} icon="triangle-alert" title="It was stolen" /></div></fieldset>
    <div className="grid gap-4"><div className="grid gap-4 sm:grid-cols-2"><Input label="Date" name="date" type="date" required max={today()} error={f("date")} /><Input label="Approximate place" name="location" required maxLength={160} placeholder="Area, station or city" error={f("location")} hint="Not shown publicly." /></div>
      <Textarea label="What happened" name="description" required minLength={10} maxLength={4000} error={f("description")} hint="Only our reviewers can read this." /><Input label="Police report number" name="policeReference" optional maxLength={80} error={f("policeReference")} /><FilePicker label="Supporting evidence (optional)" files={files} onChange={setFiles} hint="A police report or a photo, for example." /></div>
    <Notice tone="amber" title="Before you submit">Only report a device that is really missing. False reports can lead to suspension. If it was stolen, tell the police too: IDENTRA does not contact them for you.</Notice>
    <FormError error={error} /><Button type="submit" busy={busy} disabled={!device || !kind} variant="danger">Submit report</Button></form>;
}

export function DisputeForm({ reference, kind: k0 }: { reference: string; kind: string }) {
  const [kind, setKind] = useState<string | null>(k0), [files, setFiles] = useState<UploadedFile[]>([]), { busy, error, run, fieldError: f } = useAction(), router = useRouter(), toast = useToast();
  return <form method="post" className="grid gap-5" onSubmit={(e) => { const b = form(e); void run(() => api("POST", "disputes", { ...b, kind, fileIds: files.map((x) => x.id) }), () => { toast("Dispute sent"); router.push("/disputes"); router.refresh(); }); }}>
    <Input label="IDENTRA ID" name="reference" defaultValue={reference} required error={f("reference")} className="ref" />
    <fieldset className="grid gap-2"><legend className="mb-2 font-semibold">What is wrong?</legend><Choice name="k" value="ownership" current={kind} onChange={setKind} icon="user" title="This device belongs to me">Someone else has registered it.</Choice><Choice name="k" value="duplicate_identifier" current={kind} onChange={setKind} icon="scan" title="My number is already taken">I could not register because the IMEI or serial number is in use.</Choice><Choice name="k" value="false_report" current={kind} onChange={setKind} icon="flag" title="The lost or stolen report is wrong">For example, I bought it from the person who reported it.</Choice></fieldset>
    <Textarea label="Explain what happened" name="statement" required minLength={20} maxLength={4000} error={f("statement")} hint="When and where you got the device, and what your evidence shows." /><FilePicker label="Evidence" files={files} onChange={setFiles} hint="A receipt, a photo of the box with its number, or messages with the seller." />
    <FormError error={error} /><Button type="submit" busy={busy}>Send to an investigator</Button><p className="text-sm text-muted">The public record does not change until an investigator accepts your case.</p></form>;
}

export function ContactForm({ reference }: { reference: string }) {
  const [reason, setReason] = useState<string | null>("found"), { busy, error, run, fieldError: f } = useAction(), router = useRouter();
  return <form method="post" className="grid gap-5" onSubmit={(e) => { const b = form(e); void run(() => api("POST", "contact", { ...b, reference, reason }), (r) => { router.push(`/messages/${r.id}`); router.refresh(); }); }}>
    <fieldset className="grid gap-2"><legend className="mb-2 font-semibold">Why are you writing?</legend><Choice name="r" value="found" current={reason} onChange={setReason} icon="search" title="I found it" /><Choice name="r" value="offered_for_sale" current={reason} onChange={setReason} icon="store" title="Someone is selling it" /><Choice name="r" value="other" current={reason} onChange={setReason} icon="message" title="Something else" /></fieldset>
    <Textarea label="Message" name="message" required minLength={10} maxLength={1000} error={f("message")} hint="Say where you saw the device. Leave out your phone number and address for now." /><FormError error={error} /><Button type="submit" busy={busy}>Send to the owner</Button></form>;
}

/** Re-reads the page while the person waits for someone else to act. */
export function Refresh({ seconds = 6 }: { seconds?: number }) {
  const router = useRouter();
  useEffect(() => { const t = setInterval(() => { if (!document.hidden) router.refresh(); }, seconds * 1000); return () => clearInterval(t); }, [router, seconds]);
  return null;
}
type Msg = { id: number; body: string; mine: boolean; created_at: string };
export function Conversation({ id, initial }: { id: string; initial: Msg[] }) {
  const [msgs, setMsgs] = useState(initial), [text, setText] = useState(""), { busy, error, run } = useAction(), end = useRef<HTMLDivElement>(null), last = useRef(initial.at(-1)?.id ?? 0), router = useRouter();
  const merge = (list: Msg[]) => { if (!list.length) return; last.current = Math.max(last.current, ...list.map((m) => m.id)); setMsgs((o) => [...o, ...list.filter((m) => !o.some((x) => x.id === m.id))].sort((a, b) => a.id - b.id)); };
  useEffect(() => {
    const t = setInterval(async () => { if (document.hidden) return; try { const r = await api("GET", `contact/${id}?after=${last.current}`, undefined, { retry: false }); merge(r.messages); if (r.thread.status !== "accepted") router.refresh(); } catch { /* the next poll tries again */ } }, 5000);
    return () => clearInterval(t);
  }, [id, router]);
  useEffect(() => { end.current?.scrollIntoView({ block: "nearest" }); }, [msgs.length]);
  const send = () => { const body = text.trim(); if (body) void run(() => api("POST", `contact/${id}/messages`, { body }), (m) => { merge([m]); setText(""); }); };
  return <div><ol aria-live="polite" className="grid gap-2">{msgs.map((m) => <li key={m.id} className={cx("pop max-w-[82%] rounded-3xl px-4 py-2.5 break-words whitespace-pre-wrap", m.mine ? "origin-bottom-right justify-self-end rounded-br-md bg-blue text-white" : "origin-bottom-left justify-self-start rounded-bl-md bg-surface shadow-card")}><span className="sr-only">{m.mine ? "You: " : "Them: "}</span>{m.body}</li>)}</ol><div ref={end} />
    <form method="post" className="mt-4 flex items-end gap-2" onSubmit={(e) => { e.preventDefault(); send(); }}><textarea aria-label="Message" rows={1} maxLength={2000} value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); send(); } }} placeholder="Write a message" className="field min-h-12 resize-none" /><Button type="submit" busy={busy} disabled={!text.trim()} aria-label="Send" className="shrink-0"><Icon name="send" /></Button></form><div className="mt-2"><FormError error={error} /></div></div>;
}
export function ReportConversation({ id }: { id: string }) {
  const [open, set] = useState(false), { busy, error, run, fieldError: f } = useAction(), router = useRouter(), toast = useToast();
  if (!open) return <Button size="sm" variant="danger-ghost" onClick={() => set(true)}><Icon name="shield-alert" size={17} />Report this person</Button>;
  return <form method="post" className="card grid gap-4 p-4" onSubmit={(e) => { const b = form(e); void run(() => api("POST", `contact/${id}/abuse`, b), () => { toast("Reported. The conversation is closed."); router.refresh(); }); }}>
    <Select label="What is wrong?" name="reason" required defaultValue=""><option value="" disabled>Choose a reason</option><option value="extortion">Asking for money to return it</option><option value="harassment">Threats or harassment</option><option value="scam">A scam or phishing</option><option value="impersonation">Pretending to be someone else</option><option value="other">Something else</option></Select>
    <Textarea label="Details" name="details" optional rows={3} error={f("details")} /><p className="text-sm text-muted">This closes the conversation and lets our moderators read it.</p><FormError error={error} /><div className="grid grid-cols-2 gap-2"><Button variant="secondary" onClick={() => set(false)}>Cancel</Button><Button type="submit" variant="danger" busy={busy}>Report</Button></div></form>;
}
