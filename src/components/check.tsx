"use client";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { KIND_HELP, parseReference, type IdentifierKind } from "@/lib/identifiers";
import type { PublicCheck } from "@/server/public";
import { api, Button, FormError, Input, useAction } from "./client";
import { Icon } from "./icon";
import { Results } from "./result";
import { Sheet } from "./scene";
import { cx } from "./ui";

type Method = "imei" | "serial" | "reference";
const TABS: { m: Method; label: string; field: string; placeholder: string; hint: string }[] = [
  { m: "imei", label: "IMEI", field: "IMEI number", placeholder: "15 digits", hint: KIND_HELP.imei.split(" Phones")[0] },
  { m: "serial", label: "Serial", field: "Serial number", placeholder: "For example C02XK1ABJHD2", hint: "Look in Settings, then About, or on the label on the device." },
  { m: "reference", label: "IDENTRA ID", field: "IDENTRA ID", placeholder: "IDT-8K42-M91X", hint: "Shown on the owner's IDENTRA record and next to its QR code." },
];

/** `scene` is the picture above the form. It goes away with the answer: a face must never sit beside a report. */
export function Check({ compact, scene, note }: { compact?: boolean; scene?: ReactNode; note?: ReactNode }) {
  const [m, setM] = useState<Method>("imei"), [value, setValue] = useState(""), [result, setResult] = useState<PublicCheck | null>(null), [scan, setScan] = useState(false);
  const { busy, error, run, fieldError, clear } = useAction(), router = useRouter(), top = useRef<HTMLDivElement>(null);
  const tab = TABS.find((t) => t.m === m)!;
  function submit(e: React.FormEvent) {
    e.preventDefault();
    const ref = parseReference(value);
    if (ref && (m === "reference" || /^\s*idt/i.test(value))) return router.push(`/v/${ref}`);
    void run(() => api("POST", "check", { method: m, value }, { retry: true }), (r) => { setResult(r); requestAnimationFrame(() => { top.current?.focus({ preventScroll: !!scene }); if (scene) scrollTo({ top: 0 }); }); });
  }
  if (result) return <div ref={top} tabIndex={-1} className="outline-none">{scene && <h1 className="mb-6 text-[2.1rem] leading-[1.06] font-extrabold tracking-[-0.035em] sm:text-4xl">What we found</h1>}<Results check={result} kind={m as IdentifierKind} /><Button variant="secondary" className="mt-4 w-full" onClick={() => { setResult(null); setValue(""); }}>Check another device</Button></div>;
  const form = (
    <div className={cx("relative overflow-clip rounded-xl [overflow-clip-margin:6px]", busy && "scanning")}>
      <div role="tablist" aria-label="Check with" className="relative mb-5 grid grid-cols-3 gap-1 rounded-2xl bg-sunken p-1"><span aria-hidden className="absolute inset-y-1 left-1 w-[calc((100%-1rem)/3)] rounded-xl bg-surface shadow-card transition-transform duration-500 ease-(--ease-spring)" style={{ transform: `translateX(calc(${TABS.indexOf(tab)} * (100% + 0.25rem)))` }} />{TABS.map((t) => (
        <button key={t.m} type="button" role="tab" aria-selected={m === t.m} onClick={() => { setM(t.m); clear(); }} className={cx("relative min-h-12 rounded-xl px-1 text-sm font-semibold transition-colors", m === t.m ? "text-ink" : "text-muted hover:text-ink")}>{t.label}</button>))}
      </div>
      <form method="post" onSubmit={submit} className="grid gap-4">
        <Input label={tab.field} hint={tab.hint} placeholder={tab.placeholder} value={value} onChange={(e) => setValue(e.target.value)} inputMode={m === "imei" ? "numeric" : "text"} autoCapitalize="characters" autoComplete="off" spellCheck={false} required maxLength={60}
          error={fieldError("value") ?? (error?.code === "bad_reference" ? error.message : undefined)} className="text-lg tracking-wide" />
        {error?.code !== "bad_reference" && <FormError error={error} />}
        <div className={cx("grid gap-2", !compact && "sm:grid-cols-2")}>
          <Button type="submit" busy={busy}>Check this device</Button>
          <Button variant="secondary" onClick={() => setScan(true)}><Icon name="qr" />Scan a QR code</Button>
        </div>
      </form>
      {scan && <Scanner onClose={() => setScan(false)} onFound={(ref) => router.push(`/v/${ref}`)} />}
    </div>
  );
  if (!scene) return form;
  return <div data-busy={busy}>{scene}<Sheet>{form}{note}</Sheet></div>;
}

type Decode = (source: CanvasImageSource, w: number, h: number) => Promise<string | null>;
async function decoder(): Promise<Decode> {
  const { default: jsQR } = await import("jsqr");
  const canvas = document.createElement("canvas"), g = canvas.getContext("2d", { willReadFrequently: true })!;
  return async (src, w, h) => {
    const k = Math.min(1, 900 / Math.max(w, h));
    canvas.width = Math.round(w * k); canvas.height = Math.round(h * k);
    g.drawImage(src, 0, 0, canvas.width, canvas.height);
    return jsQR(g.getImageData(0, 0, canvas.width, canvas.height).data, canvas.width, canvas.height)?.data ?? null;
  };
}

function Scanner({ onClose, onFound }: { onClose: () => void; onFound: (ref: string) => void }) {
  const video = useRef<HTMLVideoElement>(null), box = useRef<HTMLDialogElement>(null);
  const [msg, setMsg] = useState<string | null>(null), [live, setLive] = useState(false);
  const found = useRef(onFound);
  useEffect(() => { found.current = onFound; }, [onFound]);
  useEffect(() => {
    box.current?.showModal();
    let stop = false, stream: MediaStream | undefined, timer: ReturnType<typeof setTimeout>;
    (async () => {
      try {
        if (!navigator.mediaDevices?.getUserMedia) throw new Error("unsupported");
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
        if (stop) return stream.getTracks().forEach((t) => t.stop());
        const v = video.current!;
        v.srcObject = stream; await v.play(); setLive(true);
        const decode = await decoder();
        const tick = async () => {
          if (stop) return;
          const text = v.videoWidth ? await decode(v, v.videoWidth, v.videoHeight) : null;
          if (text) { const ref = parseReference(text); if (ref) return found.current(ref); setMsg("That QR code is not from IDENTRA."); }
          timer = setTimeout(tick, 180);
        };
        void tick();
      } catch { if (!stop) setMsg("The camera is not available. Allow camera access, or choose a photo of the code."); }
    })();
    return () => { stop = true; clearTimeout(timer); stream?.getTracks().forEach((t) => t.stop()); };
  }, []);
  async function fromPhoto(f?: File) {
    if (!f) return;
    try {
      const img = await createImageBitmap(f), text = await (await decoder())(img, img.width, img.height), ref = text && parseReference(text);
      if (ref) onFound(ref); else setMsg(text ? "That QR code is not from IDENTRA." : "We could not find a QR code in that photo. Try a closer, sharper one.");
    } catch { setMsg("We could not open that photo."); }
  }
  return (
    <dialog ref={box} onClose={onClose} aria-label="Scan a QR code" className="sheet-dialog m-auto w-full max-w-md rounded-[2rem] bg-plate p-5 text-white backdrop:bg-[#0a1121]/70">
      <div className="mb-4 flex items-center justify-between"><h2 className="text-lg font-bold">Scan a QR code</h2><button type="button" aria-label="Close" onClick={onClose} className="grid size-11 place-items-center rounded-lg hover:bg-white/10"><Icon name="x" /></button></div>
      <div className="relative aspect-square overflow-hidden rounded-2xl bg-black/40">
        <video ref={video} muted playsInline className="size-full object-cover" />
        <svg viewBox="0 0 100 100" aria-hidden className="brackets absolute inset-[18%] overflow-visible" fill="none" strokeWidth="3"><path stroke="#fff" d="M60 2H20A18 18 0 0 0 2 20V60" /><path stroke="#5B8DF7" d="M40 98H80A18 18 0 0 0 98 80V40" /></svg>
        {!live && !msg && <p role="status" className="absolute inset-0 grid place-items-center text-sm">Starting the camera</p>}
      </div>
      <p aria-live="polite" className="mt-4 min-h-11 text-[0.93rem] text-white/85">{msg ?? "Point your camera at the code on the IDENTRA record."}</p>
      <label className="flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-xl border border-white/30 font-semibold hover:bg-white/10 has-focus-visible:outline-2 has-focus-visible:outline-white"><Icon name="camera" />Choose a photo<input type="file" accept="image/*" className="sr-only" onChange={(e) => void fromPhoto(e.target.files?.[0])} /></label>
    </dialog>
  );
}
