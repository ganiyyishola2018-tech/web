"use client";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { identifierProblem, type IdentifierKind } from "@/lib/identifiers";
import { REGISTRATION_NOTE } from "@/lib/status";
import { api, Button, Choice, FilePicker, FormError, Input, Textarea, useAction, type UploadedFile } from "./client";
import { IdentifierFields } from "./device-actions";
import { Icon } from "./icon";
import { PlateFace } from "./plate";
import { cx, LinkButton, Notice, Row, Rows } from "./ui";

type Cat = { slug: string; name: string; icon: string; hint: string; suggested_identifier: IdentifierKind };
type Doc = UploadedFile & { kind: "receipt" | "invoice" | "warranty" | "other" };
export type Draft = {
  requestId: string; category: string; brand: string; model: string; name: string; colour: string; purchaseDate: string; details: string; marks: string;
  method: "manufacturer" | "alternative" | ""; ids: { kind: IdentifierKind; value: string }[]; photos: UploadedFile[]; docs: Doc[]; verify: "" | "now" | "later";
};
const TITLES = ["What are you registering?", "Describe it", "How can it be identified?", "Add photos and papers", "Do you want to verify ownership?"];
const blank = (): Draft => ({ requestId: crypto.randomUUID(), category: "", brand: "", model: "", name: "", colour: "", purchaseDate: "", details: "", marks: "", method: "", ids: [], photos: [], docs: [], verify: "" });

export function RegisterWizard({ categories, draft }: { categories: Cat[]; draft: { step: number; data: Draft } | null }) {
  const [d, setD] = useState<Draft>(() => ({ ...blank(), ...draft?.data })), [step, setStep] = useState(draft?.step ?? 1), [resumed, setResumed] = useState(!!draft), [errs, setErrs] = useState<Record<string, string>>({}), [dir, setDir] = useState(1);
  const { busy, error, run, clear } = useAction(), router = useRouter(), head = useRef<HTMLHeadingElement>(null), first = useRef(true);
  const cat = categories.find((c) => c.slug === d.category), set = (p: Partial<Draft>) => { setD((o) => ({ ...o, ...p })); setErrs({}); clear(); };
  const text = (k: "brand" | "model" | "name" | "colour" | "purchaseDate" | "details" | "marks") => ({ value: d[k], onChange: (e: { target: { value: string } }) => set({ [k]: e.target.value }), error: errs[k] });
  useEffect(() => { if (first.current) { first.current = false; return; } head.current?.focus(); scrollTo({ top: 0 }); }, [step]);

  function go(to: number, data = d) {
    setDir(to < step ? -1 : 1); setStep(to);
    // Saving progress is a convenience, so a failure never blocks the person.
    void api("PUT", "draft", { step: to, data }).catch(() => {});
  }
  function next() {
    const e: Record<string, string> = {};
    if (step === 2) { if (!d.brand.trim()) e.brand = "Enter the brand."; if (!d.model.trim()) e.model = "Enter the model."; }
    if (step === 3) {
      if (!d.method) e.method = "Choose one.";
      if (d.method === "manufacturer") d.ids.forEach((x, i) => { const p = identifierProblem(x.kind, x.value); if (p) e[`id${i}`] = p; });
      if (d.method === "alternative" && d.marks.trim().length < 10) e.marks = "Describe what makes it distinctive (at least 10 characters).";
    }
    if (step === 4 && d.method === "alternative" && !d.photos.length) e.photos = "Add at least one photo, because this item has no number.";
    setErrs(e);
    if (!Object.keys(e).length) go(step + 1);
  }
  const submit = () => run(() => api("POST", "devices", {
    requestId: d.requestId, category: d.category, brand: d.brand, model: d.model, name: d.name, colour: d.colour, purchaseDate: d.purchaseDate, details: d.details, marks: d.marks, identification: d.method,
    identifiers: d.method === "manufacturer" ? d.ids : [], photoIds: d.photos.map((f) => f.id), evidence: d.docs.map((f) => ({ fileId: f.id, kind: f.kind })),
  }, { retry: true }), (r) => { router.push(d.verify === "now" ? `/assets/${r.id}/verify-ownership?new=1` : `/assets/${r.id}?new=1`); router.refresh(); });
  const dup = error?.code === "duplicate_identifier" ? (error.detail as { reference?: string; mine?: boolean; deviceId?: string }) : null;

  // The card is put together while the person types, so they can see what they are making.
  const id = d.method === "manufacturer" ? d.ids.find((x) => x.value.trim().length > 3) : undefined;
  const line = [cat?.name, d.colour.trim(), id && `${id.kind === "imei" ? "IMEI" : "No."} ending ${id.value.trim().slice(-4)}`].filter(Boolean).join(", ");
  return (
    <div>
      <div className="mb-5 flex min-h-11 items-center gap-3">{step > 1 && <button type="button" aria-label="Previous step" onClick={() => { clear(); setErrs({}); go(step - 1); }} className="-ml-2 grid size-11 place-items-center rounded-lg text-muted hover:bg-sunken"><Icon name="arrow-left" /></button>}
        <div role="progressbar" aria-label="Registration progress" aria-valuemin={1} aria-valuemax={5} aria-valuenow={step} className="flex flex-1 gap-1.5">{TITLES.map((t, i) => <span key={t} className="h-1.5 flex-1 overflow-hidden rounded-full bg-line"><span className={cx("block h-full origin-left rounded-full bg-blue transition-transform duration-500 ease-(--ease-lock)", i < step ? "scale-x-100" : "scale-x-0")} /></span>)}</div><span className="text-sm font-medium text-muted tabular-nums">{step} of 5</span></div>
      {step > 1 && <div aria-hidden className="mb-7 animate-[deal_0.65s_var(--ease-lock)_backwards]"><PlateFace d={{ reference: "IDT-••••-••••", name: d.name.trim() || `${d.brand} ${d.model}`.trim() || `Your ${cat?.name.toLowerCase() ?? "device"}`, line, icon: cat?.icon ?? "package", colour: d.colour, photoId: d.photos[0]?.id }} className="min-h-36 [&_.plate-body]:min-h-36" /></div>}
      <div key={step} className="stagger" style={{ "--dx": `${dir * 34}px`, "--dy": "0px" } as React.CSSProperties}>
      <h1 ref={head} tabIndex={-1} className="mb-6 text-[2.1rem] leading-[1.06] font-extrabold tracking-[-0.035em] outline-none sm:text-4xl">{TITLES[step - 1]}</h1>
      {resumed && <div className="mb-5"><Notice tone="blue" icon="clock" title="We kept your progress" action={<Button size="sm" variant="secondary" onClick={() => { setD(blank()); setStep(1); setResumed(false); void api("DELETE", "draft", {}).catch(() => {}); }}>Start over</Button>} /></div>}

      {step === 1 && <div className="stagger grid grid-cols-2 gap-3 [--dx:0px] [--dy:18px] sm:grid-cols-3">{categories.map((c) => <button key={c.slug} type="button" onClick={() => { const data = { ...d, category: c.slug, ids: d.ids.length && d.category === c.slug ? d.ids : [{ kind: c.suggested_identifier, value: "" }] }; set(data); setResumed(false); go(2, data); }} className={cx("card group flex min-h-34 flex-col items-start justify-between gap-3 p-4 text-left text-[1.05rem] leading-tight font-bold ring-2 ring-transparent transition-[scale,box-shadow,background-color] duration-200 hover:ring-blue active:scale-[0.96] active:duration-75", d.category === c.slug && "bg-blue-soft ring-blue")}><span className="grid size-13 place-items-center rounded-2xl bg-blue-soft text-blue-ink transition-[background-color,color] duration-200 group-active:bg-blue group-active:text-on-blue"><Icon name={c.icon} size={27} /></span>{c.name}</button>)}</div>}

      {step === 2 && <div className="grid gap-4"><div className="grid gap-4 sm:grid-cols-2"><Input label="Brand" placeholder="For example Samsung" maxLength={60} autoComplete="off" {...text("brand")} /><Input label="Model" placeholder="For example Galaxy S24" maxLength={80} autoComplete="off" {...text("model")} /></div>
        <Input label="Name" optional placeholder={d.brand && d.model ? `${d.brand} ${d.model}` : "My phone"} hint="Only you see this name." maxLength={80} {...text("name")} />
        <div className="grid gap-4 sm:grid-cols-2"><Input label="Colour" optional maxLength={40} {...text("colour")} /><Input label="Purchase date" optional type="date" max={new Date().toISOString().slice(0, 10)} {...text("purchaseDate")} /></div>
        <Textarea label="Anything else" optional rows={3} maxLength={2000} placeholder="Storage size, accessories, scratches" hint="Private notes for your own record." {...text("details")} /></div>}

      {step === 3 && <div className="grid gap-4"><fieldset className="grid gap-2.5"><legend className="sr-only">Identification method</legend>
        <Choice name="method" value="manufacturer" current={d.method} icon="scan" title="It has a number" onChange={() => set({ method: "manufacturer", ids: d.ids.length ? d.ids : [{ kind: cat?.suggested_identifier ?? "serial", value: "" }] })}>An IMEI, serial number or another number from the maker. This is the strongest option.</Choice>
        <Choice name="method" value="alternative" current={d.method} icon="camera" title="No readable number" onChange={() => set({ method: "alternative" })}>We will use photos and distinctive marks. The record will be labelled as alternatively identified.</Choice></fieldset>{errs.method && <p role="alert" className="text-sm font-medium text-red-ink">{errs.method}</p>}
        {d.method === "manufacturer" && <>{cat?.hint && <p className="flex gap-2.5 rounded-xl bg-sunken p-3.5 text-[0.93rem]"><Icon name="info" className="shrink-0 text-blue-ink" />{cat.hint}</p>}
          {d.ids.map((x, i) => <div key={i} className="card grid gap-4 p-4"><IdentifierFields kind={x.kind} value={x.value} error={errs[`id${i}`]} onKind={(kind) => set({ ids: d.ids.map((y, n) => (n === i ? { ...y, kind } : y)) })} onValue={(value) => set({ ids: d.ids.map((y, n) => (n === i ? { ...y, value } : y)) })} />{d.ids.length > 1 && <Button size="sm" variant="ghost" className="justify-self-start" onClick={() => set({ ids: d.ids.filter((_, n) => n !== i) })}>Remove</Button>}</div>)}
          {d.ids.length < 6 && <Button variant="secondary" size="sm" className="justify-self-start" onClick={() => set({ ids: [...d.ids, { kind: d.ids[0]?.kind === "imei" ? "imei" : "serial", value: "" }] })}><Icon name="plus" size={17} />Add another number</Button>}</>}
        {d.method === "alternative" && <Textarea label="What makes it distinctive?" placeholder="For example a scratch on the left corner, or engraved initials on the back" maxLength={2000} {...text("marks")} />}</div>}

      {step === 4 && <div className="grid gap-6"><FilePicker label={d.method === "alternative" ? "Photos" : "Photos (optional)"} accept="image/*" files={d.photos} max={8} onChange={(photos) => set({ photos })} hint="Show the front, the back, and any marks." />{errs.photos && <p role="alert" className="-mt-4 text-sm font-medium text-red-ink">{errs.photos}</p>}
        <FilePicker label="Receipt, invoice or warranty (optional)" files={d.docs} max={6} onChange={(f) => set({ docs: f.map((x) => ({ kind: "receipt", ...x })) })} hint="Only you can open these, unless you ask us to verify ownership." /></div>}

      {step === 5 && <div className="grid gap-5"><p className="-mt-3 text-muted">{REGISTRATION_NOTE} Verification is separate and optional.</p><fieldset className="grid gap-2.5"><legend className="sr-only">Verify ownership</legend>
        <Choice name="verify" value="now" current={d.verify} icon="badge-check" title="Yes, send evidence next" onChange={() => set({ verify: "now" })}>A person on our team will check your receipt, or a dealer can confirm the sale.</Choice>
        <Choice name="verify" value="later" current={d.verify} icon="clock" title="Not now" onChange={() => set({ verify: "later" })}>The device will show as unverified. You can do this any time.</Choice></fieldset>
        <Rows><Row label="Device">{d.brand} {d.model}</Row><Row label="Category">{cat?.name}</Row><Row label="Identified by">{d.method === "alternative" ? "Photos and marks" : d.ids.map((x) => `${x.kind === "imei" ? "IMEI" : "Number"} ending ${x.value.trim().slice(-4)}`).join(", ")}</Row><Row label="Attached">{d.photos.length + d.docs.length ? `${d.photos.length} photos, ${d.docs.length} documents` : "Nothing"}</Row></Rows>
        {dup ? <Notice tone="amber" icon="scale" title={dup.mine ? "You have already registered this device" : "This number is already registered"} action={dup.mine ? <LinkButton size="sm" href={`/assets/${dup.deviceId}`}>Open it</LinkButton> : <><LinkButton size="sm" href={`/disputes/new?ref=${dup.reference}&kind=duplicate_identifier`}>This is my device</LinkButton><LinkButton size="sm" variant="secondary" href={`/v/${dup.reference}`}>See the record</LinkButton></>}>{dup.mine ? null : "Check that you typed it correctly. If the device is yours, you can claim it. Being registered first does not decide who owns it."}</Notice> : <FormError error={error} />}</div>}

      {step > 1 && <div className="mt-8">{step < 5 ? <Button className="w-full" onClick={next}>Continue</Button> : <Button className="w-full" busy={busy} disabled={!d.verify} onClick={submit}>Register device</Button>}</div>}
      </div>
    </div>
  );
}
