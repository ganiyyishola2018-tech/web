import Link from "next/link";
import type { ReactNode } from "react";
import { dateTime } from "@/lib/format";
import { actionLabel } from "@/lib/status";
import { PAGE } from "@/server/admin";
import type { User } from "@/server/session";
import { Icon } from "./icon";
import { cx, Empty } from "./ui";

export const Head = ({ title, sub, action, back }: { title: ReactNode; sub?: ReactNode; action?: ReactNode; back?: { href: string; label: string } }) => <header className="mb-6">{back && <Link href={back.href} className="mb-2 inline-flex min-h-9 items-center gap-1.5 text-sm font-medium text-muted hover:text-ink"><Icon name="arrow-left" size={17} />{back.label}</Link>}<div className="flex flex-wrap items-start justify-between gap-3"><div><h1 className="text-2xl font-extrabold sm:text-[1.75rem]">{title}</h1>{sub && <p className="mt-1 max-w-2xl text-muted">{sub}</p>}</div>{action}</div></header>;
export function Tabs({ base, current, items }: { base: string; current: string; items: [string, string][] }) {
  return <nav aria-label="Filter" className="mb-4 flex flex-wrap gap-1">{items.map(([v, l]) => <Link key={v} href={`${base}${base.includes("?") ? "&" : "?"}show=${v}`} aria-current={v === current ? "page" : undefined} className={cx("flex min-h-10 items-center rounded-lg px-3 text-sm font-semibold", v === current ? "bg-plate text-white" : "text-muted hover:bg-sunken")}>{l}</Link>)}</nav>;
}
/** Wide tables scroll inside their own frame, so the page never does. */
export function Table({ head, rows, empty }: { head: string[]; rows: { key: string | number; cells: ReactNode[] }[]; empty: string }) {
  if (!rows.length) return <Empty icon="circle-check" title={empty} />;
  return <div className="card relative overflow-x-auto"><table className="w-full min-w-[44rem] text-left text-[0.93rem]"><thead><tr className="border-b border-line text-sm text-muted">{head.map((h, i) => <th key={i} scope="col" className="px-4 py-3 font-medium whitespace-nowrap">{h || <span className="sr-only">Actions</span>}</th>)}</tr></thead><tbody className="divide-y divide-line">{rows.map((r) => <tr key={r.key} className="hover:bg-sunken/60">{r.cells.map((c, i) => <td key={i} className="px-4 py-3 align-middle">{c}</td>)}</tr>)}</tbody></table></div>;
}
export function Pager({ total, page, href }: { total: number; page: number; href: string }) {
  const last = Math.max(1, Math.ceil(total / PAGE)), link = (p: number) => `${href}${href.includes("?") ? "&" : "?"}page=${p}`, c = "flex min-h-10 items-center rounded-lg px-3 font-semibold hover:bg-sunken";
  return last > 1 ? <nav aria-label="Pages" className="mt-4 flex items-center justify-between text-sm"><span className="text-muted">Page {page} of {last}, {total.toLocaleString("en")} in total</span><span className="flex gap-1">{page > 1 && <Link className={c} href={link(page - 1)}>Previous</Link>}{page < last && <Link className={c} href={link(page + 1)}>Next</Link>}</span></nav> : null;
}
export const Search = ({ placeholder, value, show }: { placeholder: string; value: string; show?: string }) => <form className="mb-4 flex max-w-xl gap-2" role="search"><input type="search" name="q" defaultValue={value} placeholder={placeholder} aria-label={placeholder} className="field min-h-11 py-2" />{show && <input type="hidden" name="show" value={show} />}<button className="shrink-0 rounded-xl bg-plate px-4 font-semibold text-white">Search</button></form>;

type F = { id: string; name: string; mime: string; kind: string };
export function Evidence({ files, unlocked, title = "Evidence" }: { files: F[]; unlocked: boolean; title?: string }) {
  return <section className="card p-5"><h2 className="text-lg font-bold">{title}</h2>{!files.length ? <p className="mt-2 text-muted">Nothing was attached.</p> : <ul className="mt-3 grid gap-2">{files.map((f) => { const inner = <><Icon name={unlocked ? (f.mime.startsWith("image/") ? "camera" : "file") : "lock"} className="shrink-0 text-muted" /><span className="min-w-0 flex-1 truncate">{unlocked ? f.name : "Locked until you claim the case"}</span><span className="text-sm text-muted capitalize">{f.kind}</span></>; const c = "flex min-h-12 items-center gap-3 rounded-xl border border-line px-3"; return <li key={f.id}>{unlocked ? <a href={`/api/v1/files/${f.id}`} target="_blank" rel="noreferrer" className={`${c} font-medium hover:bg-sunken`}>{inner}</a> : <div className={`${c} text-muted`}>{inner}</div>}</li>; })}</ul>}</section>;
}
export const Trail = ({ items }: { items: { action: string; note: string | null; created_at: Date; staff: string }[] }) => <section className="card p-5"><h2 className="text-lg font-bold">Review history</h2>{items.length ? <ol className="mt-3 grid gap-3">{items.map((t, i) => <li key={i} className="text-[0.93rem]"><p><strong>{t.staff}</strong> <span>{actionLabel(t.action).toLowerCase()}</span></p>{t.note && <p>{t.note}</p>}<p className="text-sm text-muted">{dateTime(t.created_at)} UTC</p></li>)}</ol> : <p className="mt-2 text-muted">No staff activity yet.</p>}</section>;
export const caseState = (u: User, assigned: string | null, open: boolean) => (!open ? "closed" : assigned === u.id ? "mine" : assigned && u.staff?.role !== "super_admin" ? "other" : "free") as "mine" | "free" | "other" | "closed";
export const Split = ({ children, side }: { children: ReactNode; side: ReactNode }) => <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-5 xl:grid-cols-[minmax(0,1fr)_22rem]"><div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-5">{children}</div><div className="grid min-w-0 gap-5">{side}</div></div>;
export const Signal = ({ on, children }: { on: boolean; children: ReactNode }) => <li className={cx("flex items-start gap-2.5", on ? "font-medium text-amber-ink" : "text-muted")}><Icon name={on ? "circle-alert" : "check"} size={18} className="mt-0.5 shrink-0" />{children}</li>;
export type SP = Promise<Record<string, string | undefined>>;
export const pageNo = (v?: string) => Math.min(10_000, Math.max(1, Math.floor(Number(v)) || 1));
