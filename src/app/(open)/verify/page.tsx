import type { Metadata } from "next";
import Link from "next/link";
import { Check } from "@/components/check";
import { LivePhoto } from "@/components/live";
import { Brackets } from "@/components/photo";
import { Scene } from "@/components/scene";
import { Rise } from "@/components/ui";
export const metadata: Metadata = { title: "Check a device" };
export default function Page() {
  return <Check note={<p className="mt-5 text-sm text-muted">We do not store the number you search for. <Link href="/trust" className="link">What our records mean</Link></p>}
    scene={<Scene className="min-h-[26rem] sm:min-h-80" media={<LivePhoto name="look" behind="light" at="50% 75%" sizes="(min-width: 640px) 26rem, 70vw" className="size-full [--from-x:3%] [--to-s:1.13] [--to-x:7%]"><Brackets className="top-[31%] left-[3%] w-[33%] [--at:0.35s] sm:hidden" /><span aria-hidden className="beam absolute top-[31%] left-[3%] aspect-square w-[33%] sm:hidden" /></LivePhoto>}>
      <h1 className="text-[2.6rem] leading-[1.02] font-extrabold tracking-[-0.035em] sm:text-5xl"><Rise>Check a device</Rise></h1><p className="mt-2 text-white/85">Free, and no account needed. Do it before you pay.</p></Scene>} />;
}
