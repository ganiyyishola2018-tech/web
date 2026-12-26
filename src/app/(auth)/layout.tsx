import Link from "next/link";
import { ViewTransition } from "react";
import { LivePhoto } from "@/components/live";
import { Logo } from "@/components/ui";
/** The onboarding photo shrinks into the top of the form, so signing up feels like the next step and not a new place. */
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <div className="overflow-x-clip lg:grid lg:grid-cols-[1fr_minmax(0,46%)]">
      <div aria-hidden className="relative h-60 bg-plate lg:sticky lg:top-0 lg:order-last lg:h-dvh lg:bg-transparent lg:p-4">
        <ViewTransition name="auth-photo" share="morph" default="none"><LivePhoto name="look" behind="ring" at="50% 27%" sizes="(min-width: 1024px) 46vw, 70vw" className="size-full [--ring-h:62%] [--ring-t:26%] [--tile:0.72] lg:rounded-3xl lg:[--ring-h:34%] lg:[--ring-t:20%] lg:[--tile:1]" /></ViewTransition>
        <div className="absolute inset-x-0 top-0 h-28 bg-linear-to-b from-[#101b32]/75 to-transparent lg:hidden" />
      </div>
      <div className="relative -mt-9 flex min-h-[calc(100dvh-12.75rem)] w-full flex-col rounded-t-[1.9rem] bg-canvas px-5 pt-8 pb-8 lg:mx-auto lg:mt-0 lg:min-h-dvh lg:max-w-md lg:rounded-none lg:pt-5">
        <header className="absolute -top-[12rem] left-5 lg:static lg:mb-14"><Link href="/" aria-label="IDENTRA home" className="inline-block py-2 text-white max-lg:[--c-blue:#5b8df7] max-lg:[--c-ink:#fff]"><Logo /></Link></header>
        <main className="mx-auto flex w-full max-w-md flex-1 flex-col lg:max-w-none">{children}</main>
      </div>
    </div>
  );
}
