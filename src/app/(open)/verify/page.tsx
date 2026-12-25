import type { Metadata } from "next";
import Link from "next/link";
import { Check } from "@/components/check";
import { Brackets, Photo } from "@/components/photo";
import { Scene } from "@/components/scene";
export const metadata: Metadata = { title: "Check a device" };
export default function Page() {
  return <Check note={<p className="mt-5 text-sm text-muted">We do not store the number you search for. <Link href="/trust" className="link">What our records mean</Link></p>}
    scene={<Scene className="min-h-[26rem] sm:min-h-80" media={<><Photo name="look" at="50% 75%" eager sizes="(min-width: 640px) 26rem, 100vw" className="scene-in size-full" /><Brackets className="top-[31%] left-[3%] w-[33%] [--at:0.35s] sm:hidden" /></>}>
      <h1 className="text-[2.6rem] leading-[1.02] font-extrabold tracking-[-0.035em] sm:text-5xl">Check a device</h1><p className="mt-2 text-white/85">Free, and no account needed. Do it before you pay.</p></Scene>} />;
}
