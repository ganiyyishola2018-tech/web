"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, ViewTransition, type CSSProperties, type ReactNode } from "react";
import { tint } from "@/lib/tint";
import { useToast } from "./client";
import { Icon } from "./icon";
import { cx, DeviceBadges, Mark, PageSkeleton, SampleTag } from "./ui";

export type PlateData = { id?: string; reference: string; name: string; line: string; icon: string; colour?: string | null; photoId?: string | null; device?: string; ownership?: string; sample?: boolean };
/**
 * The identity plate. A device looks like this everywhere it is the subject: in lists, on its own screen, while it is
 * being registered. Its colour is the one its owner entered. Status is always written out, never shown by colour alone.
 */
export function PlateFace({ d, big, lock, heading, className }: { d: PlateData; big?: boolean; lock?: boolean; heading?: boolean; className?: string }) {
  const Name = heading ? "h1" : "p";
  return (
    <div className={cx("plate rounded-3xl text-left", className)} style={tint(d.colour) as CSSProperties} data-lock={lock || undefined}>
      <span aria-hidden className="plate-half plate-half-a" /><span aria-hidden className="plate-half plate-half-b" />
      <span aria-hidden className="glint" />
      <Mark onDark size={big ? 210 : 150} className="pointer-events-none absolute -right-8 -bottom-14 -z-10 opacity-[0.08]" />
      <div className={cx("plate-body flex h-full flex-col justify-between gap-3", big ? "min-h-[13.75rem] p-5 sm:p-6" : "p-4")}>
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0"><Name className={cx("font-display font-extrabold tracking-[-0.02em]", big ? "line-clamp-2 text-2xl leading-tight sm:text-3xl" : "truncate text-lg leading-snug")}>{d.name}</Name>
            <p className={cx("truncate text-white/80", big ? "mt-1 text-[0.95rem]" : "text-sm")}>{d.line}</p></div>
          <span key={d.photoId ?? d.icon} className={cx("pop grid shrink-0 place-items-center overflow-hidden rounded-2xl bg-white/14", big ? "size-16" : "size-12")}>{d.photoId ? <img src={`/api/v1/files/${d.photoId}`} alt="" className="size-full object-cover" /> : <Icon name={d.icon} size={big ? 30 : 24} />}</span>
        </div>
        <div><p className={cx("ref", big ? "text-[1.6rem] leading-tight min-[380px]:text-[1.8rem]" : "text-[0.95rem]")}>{d.reference}</p>
          {d.device && d.ownership && <div className="mt-2.5 flex flex-wrap gap-1.5"><DeviceBadges device={d.device} ownership={d.ownership} />{d.sample && <SampleTag />}</div>}</div>
      </div>
    </div>
  );
}

let tapped: PlateData | null = null; // the card that was just pressed, so the next screen can start with it
const Morph = ({ id, children }: { id: string; children: ReactNode }) => <ViewTransition name={`plate-${id}`} share="morph" default="none">{children}</ViewTransition>;

/** Devices, laid over each other like cards in a wallet. */
export const PlateStack = ({ devices }: { devices: (PlateData & { id: string })[] }) => (
  <ul className="stack">{devices.map((d, i) => (
    <li key={d.id} className={cx("relative", i > 0 && "-mt-5")} style={{ "--glint": `${1.6 + i * 0.5}s` } as CSSProperties}>
      <Link href={`/assets/${d.id}`} onClick={() => { tapped = d; }} className="block rounded-3xl transition-[translate,scale] duration-300 ease-(--ease-lock) hover:-translate-y-1.5 active:scale-[0.98] active:duration-100">
        <Morph id={d.id}><div className="rounded-3xl shadow-[0_-10px_24px_-14px_rgb(10_17_33/0.55)]"><PlateFace d={d} className={cx("ring-1 ring-white/12", i < devices.length - 1 ? "pb-5" : "")} /></div></Morph>
      </Link>
    </li>))}</ul>
);

/** While a device loads, its card is already in place. */
export function PlateGhost() {
  const path = usePathname();
  if (!tapped || path !== `/assets/${tapped.id}`) return <PageSkeleton />;
  return <><p data-still className="mb-4 flex min-h-10 items-center gap-1.5 text-sm font-medium text-muted"><Icon name="arrow-left" size={18} />My assets</p><div data-still><Morph id={tapped.id!}><div className="rounded-3xl"><PlateFace d={tapped} big /></div></Morph></div><PageSkeleton body /></>;
}

const tile = "card flex min-h-20 flex-col items-center justify-center gap-1.5 px-2 text-center text-sm font-semibold transition-[scale,background-color] duration-150 hover:bg-sunken active:scale-[0.96]";
/** The card on its own screen. It turns over to show its QR code. */
export function PlateDeck({ d, lock, qr, url }: { d: PlateData & { id: string }; lock: boolean; qr: string; url: string }) {
  const [back, set] = useState(false), toast = useToast();
  function save() {
    const img = new Image();
    img.onload = () => {
      const c = document.createElement("canvas"); c.width = 900; c.height = 1040;
      const g = c.getContext("2d")!; g.fillStyle = "#fff"; g.fillRect(0, 0, 900, 1040); g.imageSmoothingEnabled = false; g.drawImage(img, 80, 80, 740, 740);
      g.fillStyle = "#101B32"; g.textAlign = "center"; g.font = '800 72px "Manrope Variable", sans-serif'; g.fillText(d.reference, 450, 930);
      g.font = '500 30px "Inter Variable", sans-serif'; g.fillText("Check this device on IDENTRA", 450, 985);
      const a = document.createElement("a"); a.href = c.toDataURL("image/png"); a.download = `${d.reference}.png`; a.click();
    };
    img.src = `data:image/svg+xml,${encodeURIComponent(qr.replace("<svg ", '<svg width="740" height="740" '))}`;
  }
  const share = () => navigator.share ? navigator.share({ title: d.reference, url }).catch(() => {}) : navigator.clipboard.writeText(url).then(() => toast("Link copied"));
  const act = "flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-white/16 px-3 text-sm font-semibold transition-[scale,background-color] duration-150 hover:bg-white/26 active:scale-[0.97]";
  return (
    <div data-still>
      <Morph id={d.id}><div className="flip rounded-3xl"><div className="flip-body sway" data-back={back || undefined}>
        <div inert={back}><PlateFace d={d} big lock={lock} heading={!lock} className="h-full" /></div>
        <div inert={!back} className="plate rounded-3xl" style={tint(d.colour) as CSSProperties}><span aria-hidden className="plate-half plate-half-a" /><span aria-hidden className="plate-half plate-half-b" />
          <div className="flex h-full items-center gap-4 p-4 sm:gap-8 sm:p-6"><div role="img" aria-label={`QR code for ${d.reference}`} className="w-[46%] max-w-48 shrink-0 rounded-2xl bg-white p-2.5 [&_svg]:block [&_svg]:h-auto [&_svg]:w-full" dangerouslySetInnerHTML={{ __html: qr }} />
            <div className="grid min-w-0 flex-1 gap-2"><button type="button" className={act} onClick={share}><Icon name="link" size={17} />Share link</button><button type="button" className={act} onClick={save}><Icon name="download" size={17} />Save image</button></div></div></div>
      </div></div></Morph>
      <div className="stagger mt-3 grid grid-cols-3 gap-2.5"><button type="button" onClick={() => set(!back)} className={tile}><Icon name={back ? "rotate-ccw" : "qr"} size={22} className="text-blue-ink" />{back ? "Show card" : "QR code"}</button><Link href={`/v/${d.reference}`} className={tile}><Icon name="eye" size={22} className="text-blue-ink" />Public record</Link><Link href={`/assets/${d.id}/edit`} className={tile}><Icon name="pencil" size={21} className="text-blue-ink" />Edit</Link></div>
      <p aria-live="polite" className="mt-3 text-sm text-muted empty:hidden">{back && "The code opens the public record. It never shows your details, and it does not prove a device is genuine."}</p>
    </div>
  );
}
