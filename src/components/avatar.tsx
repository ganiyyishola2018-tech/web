"use client";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { api, ApiError, Button, Dialog, FormError, uploadFile, useAction, useToast } from "./client";
import { Icon } from "./icon";

const SIZE = 640, MAX_ZOOM = 4;
type Pic = { url: string; el: HTMLImageElement; w: number; h: number };
type View = { x: number; y: number; zoom: number };
const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));
/** Keeps the square inside the picture. x and y are its centre, in picture pixels. */
function fit(p: Pic, v: View): View {
  const zoom = clamp(v.zoom, 1, MAX_ZOOM), half = Math.min(p.w, p.h) / zoom / 2;
  return { zoom, x: clamp(v.x, half, p.w - half), y: clamp(v.y, half, p.h - half) };
}

/** Chooses a photo, lets the person place it in a square, and saves it. Drawing it again also strips location data. */
export function PhotoPicker({ label, className, children }: { label: string; className?: string; children: ReactNode }) {
  const input = useRef<HTMLInputElement>(null), frame = useRef<HTMLDivElement>(null), fingers = useRef(new Map<number, { x: number; y: number }>());
  const [pic, setPic] = useState<Pic | null>(null), [view, setView] = useState<View>({ x: 0, y: 0, zoom: 1 }), [problem, setProblem] = useState<string | null>(null);
  const { busy, error, run, clear } = useAction(), router = useRouter(), toast = useToast();

  const open = useCallback(async (f?: File) => {
    if (!f) return;
    setProblem(null); clear(); fingers.current.clear();
    const url = URL.createObjectURL(f), el = new Image();
    el.src = url;
    try { await el.decode(); } catch { URL.revokeObjectURL(url); return setProblem("We could not open that photo. Choose a JPG, PNG or WebP picture."); }
    const p = { url, el, w: el.naturalWidth, h: el.naturalHeight };
    // Faces are usually in the upper part of a tall photo.
    setView(fit(p, { zoom: 1, x: p.w / 2, y: p.h * 0.4 })); setPic(p);
  }, [clear]);
  // On a slow connection a photo can be chosen before this component is running. Pick it up now.
  useEffect(() => { const el = input.current; if (el?.files?.length) { void open(el.files[0]); el.value = ""; } }, [open]);
  const close = () => { if (pic) URL.revokeObjectURL(pic.url); setPic(null); };

  const side = pic ? Math.min(pic.w, pic.h) : 1;
  const change = (f: (v: View) => View) => setView((v) => fit(pic!, f(v)));
  function move(e: React.PointerEvent) {
    const all = fingers.current, was = all.get(e.pointerId);
    if (!was || !frame.current) return;
    const now = { x: e.clientX, y: e.clientY }, other = [...all].find(([id]) => id !== e.pointerId)?.[1], px = side / frame.current.clientWidth;
    all.set(e.pointerId, now);
    const spread = other ? Math.hypot(now.x - other.x, now.y - other.y) / Math.max(1, Math.hypot(was.x - other.x, was.y - other.y)) : 1, share = other ? 2 : 1;
    change((v) => ({ zoom: v.zoom * spread, x: v.x - ((now.x - was.x) * px) / v.zoom / share, y: v.y - ((now.y - was.y) * px) / v.zoom / share }));
  }
  function key(e: React.KeyboardEvent) {
    const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (!d) return;
    e.preventDefault(); change((v) => ({ ...v, x: v.x + (d[0] * side) / 25, y: v.y + (d[1] * side) / 25 }));
  }
  const save = () => run(async () => {
    const c = document.createElement("canvas"), g = c.getContext("2d")!, s = side / view.zoom;
    c.width = c.height = SIZE;
    g.fillStyle = "#fff"; g.fillRect(0, 0, SIZE, SIZE);
    g.drawImage(pic!.el, view.x - s / 2, view.y - s / 2, s, s, 0, 0, SIZE, SIZE);
    const blob = await new Promise<Blob | null>((ok) => c.toBlob(ok, "image/jpeg", 0.92));
    if (!blob) throw new ApiError("We could not prepare that photo. Try another one.", "client", 0);
    const { id } = await uploadFile(new File([blob], "profile.jpg", { type: "image/jpeg" }));
    await api("PUT", "me/photo", { fileId: id });
  }, () => { close(); toast("Photo saved"); router.refresh(); });

  const pct = (n: number) => `${(n / side) * view.zoom * 100}%`;
  return (
    <>
      <label className={`cursor-pointer has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-blue ${className ?? ""}`}>
        <input ref={input} type="file" accept="image/*" aria-label={label} className="sr-only" onChange={(e) => { void open(e.target.files?.[0]); e.target.value = ""; }} />{children}
      </label>
      <Dialog open={!!problem} onClose={() => setProblem(null)} title="That photo did not open"><p role="alert" className="text-muted">{problem}</p><Button className="mt-5 w-full" onClick={() => setProblem(null)}>OK</Button></Dialog>
      <Dialog open={!!pic} onClose={close} title="Move and zoom">
        {pic && <div className="grid gap-4">
          <div ref={frame} tabIndex={0} role="group" aria-label="Your photo. Drag it, or use the arrow keys, to move it."
            onKeyDown={key} onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); fingers.current.set(e.pointerId, { x: e.clientX, y: e.clientY }); }} onPointerMove={move}
            onPointerUp={(e) => fingers.current.delete(e.pointerId)} onPointerCancel={(e) => fingers.current.delete(e.pointerId)}
            className="relative mx-auto aspect-square w-full max-w-80 cursor-grab touch-none overflow-hidden rounded-2xl bg-sunken select-none active:cursor-grabbing">
            <img src={pic.url} alt="" draggable={false} className="pointer-events-none absolute max-w-none" style={{ width: pct(pic.w), height: pct(pic.h), left: `calc(50% - ${pct(view.x)})`, top: `calc(50% - ${pct(view.y)})` }} />
            <span aria-hidden className="pointer-events-none absolute inset-0 rounded-full border-2 border-white/90 shadow-[0_0_0_200px_rgb(10_17_33/0.4)]" />
          </div>
          <label className="flex items-center gap-3 text-sm font-semibold">Zoom<input type="range" min={1} max={MAX_ZOOM} step={0.01} value={view.zoom} onChange={(e) => { const zoom = Number(e.target.value); change((v) => ({ ...v, zoom })); }} className="h-11 min-w-0 flex-1 accent-blue" /></label>
          <p className="text-sm text-muted">Only you can see this photo.</p>
          <FormError error={error} />
          <div className="grid grid-cols-2 gap-2"><Button variant="secondary" onClick={close}>Cancel</Button><Button busy={busy} onClick={save}>Save photo</Button></div>
        </div>}
      </Dialog>
    </>
  );
}

export function RemovePhoto() {
  const { busy, error, run } = useAction(), router = useRouter(), toast = useToast();
  return <><Button size="sm" variant="ghost" className="-ml-3" busy={busy} onClick={() => run(() => api("PUT", "me/photo", { fileId: null }), () => { toast("Photo removed"); router.refresh(); })}>Remove photo</Button><FormError error={error} /></>;
}
/** The camera badge on the edge of the profile picture. */
export const CameraBadge = () => <span className="absolute -right-1 -bottom-1 grid size-8 place-items-center rounded-full border-2 border-canvas bg-blue text-on-blue"><Icon name="camera" size={16} /></span>;
