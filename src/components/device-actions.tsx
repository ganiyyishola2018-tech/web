"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { identifierProblem, KIND_HELP, KIND_LABEL, type IdentifierKind } from "@/lib/identifiers";
import { api, Button, CopyButton, Dialog, FilePicker, FormError, Input, Select, Textarea, useAction, useToast, type UploadedFile } from "./client";
import { Icon } from "./icon";

export function Reveal({ path, last4 }: { path: string; last4: string }) {
  const [v, set] = useState<string | null>(null), { busy, error, run } = useAction();
  return <span className="inline-flex items-center gap-2"><span className="tabular-nums">{v ?? `•••• ${last4}`}</span>{v ? <CopyButton value={v} /> : <Button size="sm" variant="ghost" busy={busy} onClick={() => run(() => api("POST", path, {}), (r) => set(r.value))}>Show</Button>}{error && <span role="alert" className="text-sm text-red-ink">{error.message}</span>}</span>;
}
export function QrDialog({ svg, url, reference }: { svg: string; url: string; reference: string }) {
  const [open, set] = useState(false), toast = useToast();
  function save() {
    const img = new Image();
    img.onload = () => {
      const c = document.createElement("canvas"); c.width = 900; c.height = 1040;
      const g = c.getContext("2d")!; g.fillStyle = "#fff"; g.fillRect(0, 0, 900, 1040); g.imageSmoothingEnabled = false; g.drawImage(img, 80, 80, 740, 740);
      g.fillStyle = "#101B32"; g.textAlign = "center"; g.font = '800 72px "Manrope Variable", sans-serif'; g.fillText(reference, 450, 930);
      g.font = '500 30px "Inter Variable", sans-serif'; g.fillText("Check this device on IDENTRA", 450, 985);
      const a = document.createElement("a"); a.href = c.toDataURL("image/png"); a.download = `${reference}.png`; a.click();
    };
    img.src = `data:image/svg+xml,${encodeURIComponent(svg.replace("<svg ", '<svg width="740" height="740" '))}`;
  }
  const share = () => navigator.share ? navigator.share({ title: reference, url }).catch(() => {}) : navigator.clipboard.writeText(url).then(() => toast("Link copied"));
  return (<><Button size="sm" variant="secondary" onClick={() => set(true)}><Icon name="qr" size={17} />QR code</Button>
    <Dialog open={open} onClose={() => set(false)} title={reference}><div role="img" aria-label={`QR code for ${reference}`} className="mx-auto max-w-64 rounded-2xl bg-white p-4 [&_svg]:block [&_svg]:h-auto [&_svg]:w-full" dangerouslySetInnerHTML={{ __html: svg }} />
      <p className="mt-4 text-sm text-muted">The code opens the public record. It never shows your details, and it does not prove a device is genuine.</p>
      <div className="mt-4 grid grid-cols-2 gap-2"><Button variant="secondary" onClick={share}><Icon name="link" size={18} />Share link</Button><Button onClick={save}><Icon name="download" size={18} />Save image</Button></div></Dialog></>);
}
export function AddFiles({ id }: { id: string }) {
  const [open, set] = useState(false), [photos, setPhotos] = useState<UploadedFile[]>([]), [docs, setDocs] = useState<UploadedFile[]>([]), { busy, error, run } = useAction(), router = useRouter(), toast = useToast();
  return (<><Button size="sm" variant="secondary" onClick={() => set(true)}><Icon name="plus" size={17} />Add photos or documents</Button>
    <Dialog open={open} onClose={() => set(false)} title="Add photos or documents"><div className="grid gap-5"><FilePicker label="Photos" accept="image/*" files={photos} onChange={setPhotos} /><FilePicker label="Receipts and documents" files={docs} onChange={setDocs} hint="JPG, PNG, WebP or PDF, up to 8 MB. Only you and an assigned reviewer can open them." /><FormError error={error} />
      <Button busy={busy} disabled={!photos.length && !docs.length} onClick={() => run(() => api("POST", `devices/${id}/files`, { photoIds: photos.map((f) => f.id), evidence: docs.map((f) => ({ fileId: f.id, kind: "receipt" })) }), () => { set(false); setPhotos([]); setDocs([]); toast("Files added"); router.refresh(); })}>Save files</Button></div></Dialog></>);
}
export function IdentifierFields({ kind, value, onKind, onValue, error }: { kind: IdentifierKind; value: string; onKind: (k: IdentifierKind) => void; onValue: (v: string) => void; error?: string }) {
  return <><Select label="Type of number" value={kind} onChange={(e) => onKind(e.target.value as IdentifierKind)}>{Object.entries(KIND_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</Select><Input label={KIND_LABEL[kind]} hint={KIND_HELP[kind]} value={value} onChange={(e) => onValue(e.target.value)} error={error} inputMode={kind === "imei" ? "numeric" : "text"} autoCapitalize="characters" autoComplete="off" spellCheck={false} className="text-lg tracking-wide" /></>;
}
export function AddIdentifier({ id, brand }: { id: string; brand: string }) {
  const [open, set] = useState(false), [kind, setKind] = useState<IdentifierKind>("serial"), [value, setValue] = useState(""), [problem, setProblem] = useState<string>(), { busy, error, run } = useAction(), router = useRouter(), toast = useToast();
  return (<><Button size="sm" variant="ghost" onClick={() => set(true)}><Icon name="plus" size={17} />Add a number</Button>
    <Dialog open={open} onClose={() => set(false)} title={`Add a number for this ${brand}`}><form method="post" className="grid gap-4" onSubmit={(e) => { e.preventDefault(); const p = identifierProblem(kind, value); setProblem(p ?? undefined); if (!p) void run(() => api("POST", `devices/${id}/identifiers`, { kind, value }), () => { set(false); setValue(""); toast("Number added"); router.refresh(); }); }}>
      <IdentifierFields kind={kind} value={value} onKind={setKind} onValue={setValue} error={problem} /><FormError error={error} /><Button type="submit" busy={busy}>Add number</Button></form></Dialog></>);
}
export function MoreEvidence({ id }: { id: string }) {
  const [files, setFiles] = useState<UploadedFile[]>([]), [note, setNote] = useState(""), { busy, error, run, fieldError } = useAction(), router = useRouter(), toast = useToast();
  return <div className="mt-4 grid gap-4 border-t border-line pt-4"><FilePicker label="Documents" files={files} onChange={setFiles} /><Textarea label="Note for the reviewer" optional rows={3} value={note} onChange={(e) => setNote(e.target.value)} error={fieldError("note")} /><FormError error={error} /><Button busy={busy} disabled={!files.length && !note.trim()} onClick={() => run(() => api("POST", `verifications/${id}/evidence`, { note, evidence: files.map((f) => ({ fileId: f.id, kind: "receipt" })) }), () => { toast("Sent to the reviewer"); router.refresh(); })}>Send to the reviewer</Button></div>;
}
export function Appeal({ verificationId, reportReference }: { verificationId?: string; reportReference?: string }) {
  const [open, set] = useState(false), [reason, setReason] = useState(""), { busy, error, run, fieldError } = useAction(), router = useRouter(), toast = useToast();
  return (<><Button size="sm" variant="secondary" onClick={() => set(true)}>Appeal the decision</Button><Dialog open={open} onClose={() => set(false)} title="Appeal the decision"><form method="post" className="grid gap-4" onSubmit={(e) => { e.preventDefault(); void run(() => api("POST", "appeals", { verificationId, reportReference, reason }), () => { set(false); toast("Appeal sent"); router.refresh(); }); }}><p className="text-muted">Someone who was not involved in the first decision will review it. You can appeal once.</p><Textarea label="Why should we look again?" required minLength={20} value={reason} onChange={(e) => setReason(e.target.value)} error={fieldError("reason")} /><FormError error={error} /><Button type="submit" busy={busy}>Send appeal</Button></form></Dialog></>);
}
