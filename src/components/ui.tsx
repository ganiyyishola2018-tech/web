import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { MARK } from "@/lib/mark";
import { DEVICE, OWNERSHIP, type Tone } from "@/lib/status";
import { Icon } from "./icon";
import { Photo, type PhotoName } from "./photo";

export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(" ");

export const initials = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase();
export function Mark({ size = 28, onDark = false, animate = false, className }: { size?: number; onDark?: boolean; animate?: boolean; className?: string }) {
  const a = onDark ? "#F8FAFC" : "var(--c-ink)", b = onDark ? "#5B8DF7" : "var(--c-blue)", { core } = MARK;
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden className={cx("shrink-0 overflow-visible", animate && "mark-in", className)}>
      <path fill={a} d={MARK.first} /><path fill={b} d={MARK.second} /><rect x={core.x} y={core.y} width={core.size} height={core.size} rx={core.r} fill={a} />
    </svg>
  );
}
export const Logo = ({ onDark, size = 26 }: { onDark?: boolean; size?: number }) => (
  <span className="inline-flex items-center gap-2.5"><Mark size={size} onDark={onDark} /><span className={cx("font-display text-[1.05rem] font-extrabold tracking-[0.09em]", onDark ? "text-white" : "text-ink")}>IDENTRA</span></span>
);

export const ConsoleMark = () => <span className="inline-flex items-center gap-2.5"><Mark size={22} onDark /><span className="text-[0.95rem] font-bold tracking-[0.06em]">IDENTRA</span><span className="rounded-sm border border-line-strong px-1.5 py-0.5 text-xs leading-none font-semibold">Staff</span></span>;

const variants = {
  primary: "shine bg-blue text-on-blue hover:brightness-110 active:brightness-95", dark: "bg-plate text-white hover:bg-plate-2",
  secondary: "border border-line-strong bg-surface text-ink hover:bg-sunken", ghost: "text-ink hover:bg-sunken",
  danger: "bg-red text-white hover:brightness-110", "danger-ghost": "text-red-ink hover:bg-red-soft",
};
export type Variant = keyof typeof variants;
export const btn = (v: Variant = "primary", size: "md" | "sm" = "md", extra?: string) =>
  cx("inline-flex items-center justify-center gap-2 rounded-2xl font-semibold transition-[background-color,filter,opacity,scale] duration-200 active:scale-[0.97] active:duration-75 disabled:opacity-55", size === "md" ? "min-h-13 px-5 py-3 text-base" : "min-h-11 px-4 py-2 text-sm", variants[v], extra);
export const LinkButton = ({ variant, size, className, ...p }: ComponentProps<typeof Link> & { variant?: Variant; size?: "md" | "sm" }) => <Link {...p} className={btn(variant, size, className)} />;

export const tones: Record<Tone, string> = {
  neutral: "bg-sunken text-ink", blue: "bg-blue-soft text-blue-ink", green: "bg-green-soft text-green-ink", amber: "bg-amber-soft text-amber-ink", red: "bg-red-soft text-red-ink",
};
export const Badge = ({ tone = "neutral", icon, children }: { tone?: Tone; icon?: string; children: ReactNode }) => (
  <span className={cx("inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-[0.8rem] leading-none font-semibold whitespace-nowrap", tones[tone])}>{icon && <Icon name={icon} size={14} />}{children}</span>
);
export const StatusBadge = ({ map, value, prefix }: { map: Record<string, { label: string; tone: Tone; icon: string }>; value: string; prefix?: string }) => {
  const s = map[value] ?? { label: value, tone: "neutral" as const, icon: "info" };
  return <Badge tone={s.tone} icon={s.icon}>{prefix && <span className="sr-only">{prefix}: </span>}{s.label}</Badge>;
};
/** A headline whose words rise into place, one after another. It stays ordinary text for screen readers and search. */
export const Rise = ({ children }: { children: string }) => { let n = 0; return <><span className="sr-only">{children}</span><span aria-hidden>{children.split(" ").map((w, i) => <span key={i}>{i > 0 && " "}<span className="rise">{[...w].map((c, j) => <span key={j} style={{ animationDelay: `calc(var(--rise, 0.05s) + ${(n++ * 0.028).toFixed(3)}s)` }}>{c}</span>)}</span></span>)}</span></>; };
/** The mark's halves close around an answer. */
export const Seal = ({ icon, size = 64, className }: { icon: string; size?: number; className?: string }) => (
  <span aria-hidden className={cx("seal relative grid shrink-0 place-items-center", className)} style={{ width: size, height: size }}><svg viewBox="0 0 100 100" fill="none" stroke="currentColor" strokeWidth="7" className="brackets absolute inset-0 overflow-visible"><path d="M64 4H26A22 22 0 0 0 4 26V64" /><path d="M36 96H74A22 22 0 0 0 96 74V36" /></svg><Icon name={icon} size={Math.round(size * 0.44)} /></span>
);
/** Report status and ownership status always appear as two separate facts. */
export const DeviceBadges = ({ device, ownership, hideClear }: { device: string; ownership: string; hideClear?: boolean }) => (
  <span className="flex flex-wrap gap-1.5">
    {!(hideClear && device === "clear") && <StatusBadge map={DEVICE} value={device} prefix="Device status" />}
    <StatusBadge map={OWNERSHIP} value={ownership} prefix="Ownership" />
  </span>
);
export const SampleTag = () => <Badge icon="info">Sample data</Badge>;

export function Notice({ tone = "neutral", icon, title, children, action }: { tone?: Tone; icon?: string; title?: ReactNode; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className={cx("flex gap-3 rounded-2xl p-4", tones[tone])}>
      <Icon name={icon ?? (tone === "red" || tone === "amber" ? "circle-alert" : "info")} className="mt-0.5 shrink-0" />
      <div className="min-w-0 flex-1 text-[0.93rem]">{title && <p className="font-semibold">{title}</p>}{children && <div className={cx(!!title && "mt-0.5", "text-ink")}>{children}</div>}{action && <div className="mt-3 flex flex-wrap gap-2">{action}</div>}</div>
    </div>
  );
}
export function Empty({ icon, photo, title, children, action }: { icon: string; photo?: { name: PhotoName; at?: string }; title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className={cx("flex flex-col items-center px-4 pb-9 text-center", photo ? "card pt-4" : "card pt-14")}>
      {photo ? <Photo {...photo} closing="load" sizes="20rem" className="aspect-[5/4] w-full rounded-2xl" /> : <Seal icon={icon} size={84} className="text-muted" />}
      <h2 className="mt-6 text-2xl font-extrabold">{title}</h2>
      {children && <p className="mt-1 max-w-sm text-muted">{children}</p>}
      {action && <div className="mt-5 flex flex-wrap justify-center gap-2">{action}</div>}
    </div>
  );
}
export function PageHeader({ title, sub, back, action }: { title: ReactNode; sub?: ReactNode; back?: { href: string; label: string }; action?: ReactNode }) {
  return (
    <header className="mb-7">
      {back && <Link href={back.href} data-back className="-ml-1 mb-3 inline-flex min-h-10 items-center gap-1.5 rounded-lg px-1 text-sm font-medium text-muted hover:text-ink"><Icon name="arrow-left" size={18} />{back.label}</Link>}
      <div className="flex flex-wrap items-start justify-between gap-3"><div className="min-w-0"><h1 className="text-[2.1rem] leading-[1.06] font-extrabold tracking-[-0.035em] sm:text-4xl">{typeof title === "string" ? <Rise>{title}</Rise> : title}</h1>{sub && <p className="mt-2 max-w-xl text-muted">{sub}</p>}</div>{action}</div>
    </header>
  );
}
export const Section = ({ title, action, children, className }: { title: ReactNode; action?: ReactNode; children: ReactNode; className?: string }) => (
  <section className={cx("mt-9", className)}><div className="mb-3.5 flex items-center justify-between gap-3"><h2 className="text-xl font-extrabold">{title}</h2>{action}</div>{children}</section>
);
export const Row = ({ label, children }: { label: string; children: ReactNode }) => (
  <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-0.5 py-3"><dt className="text-sm text-muted">{label}</dt><dd className="min-w-0 font-medium break-words sm:text-right">{children}</dd></div>
);
export const Rows = ({ children }: { children: ReactNode }) => <dl className="card divide-y divide-line px-4">{children}</dl>;

export const DeviceThumb = ({ photoId, icon, size = "md" }: { photoId?: string | null; icon: string; size?: "sm" | "md" }) => (
  <span className={cx("grid shrink-0 place-items-center overflow-hidden rounded-xl bg-sunken text-muted", size === "md" ? "size-16" : "size-12")}>
    {photoId ? <img src={`/api/v1/files/${photoId}`} alt="" loading="lazy" className="size-full object-cover" /> : <Icon name={icon} size={size === "md" ? 28 : 22} />}
  </span>
);
export const Skeleton = ({ className }: { className?: string }) => <div className={cx("shimmer rounded-3xl bg-sunken", className)} />;
export const PageSkeleton = ({ body }: { body?: boolean }) => (
  <div role="status" aria-label="Loading">{!body && <><Skeleton className="h-9 w-48" /><Skeleton className="mt-6 h-36" /></>}<Skeleton className="mt-4 h-24" /><Skeleton className="mt-3 h-24" /><Skeleton className="mt-3 h-24" /></div>
);
