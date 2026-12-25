import type { ReactNode } from "react";
import { Mark } from "./ui";

/** The identity plate: how a registered asset is shown wherever its identity is the subject. */
export function Plate({ reference, name, line, qr, children }: { reference: string; name: string; line: string; qr?: string; children?: ReactNode }) {
  return (
    <div className="relative overflow-hidden rounded-3xl bg-plate p-5 text-white sm:p-6">
      <Mark onDark size={190} className="pointer-events-none absolute -right-9 -bottom-12 opacity-[0.07]" />
      <div className="relative flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="ref text-[1.35rem] leading-tight sm:text-2xl">{reference}</p>
          <p className="mt-3 text-lg leading-snug font-semibold break-words">{name}</p>
          <p className="text-[0.93rem] text-white/75">{line}</p>
        </div>
        {qr ? <div className="w-24 shrink-0 rounded-xl bg-white p-1.5 [&_svg]:block [&_svg]:h-auto [&_svg]:w-full" dangerouslySetInnerHTML={{ __html: qr }} /> : <Mark onDark size={34} />}
      </div>
      {children && <div className="relative mt-5 flex flex-wrap items-center gap-2">{children}</div>}
    </div>
  );
}
