import Link from "next/link";
import { LivePhoto } from "@/components/live";
import { redirect } from "next/navigation";
import { CellHero } from "@/components/cells/hero";
import { Check } from "@/components/check";
import { Icon } from "@/components/icon";
import { Brackets, Photo } from "@/components/photo";
import { Footer } from "@/components/shell";
import { Story } from "@/components/story";
import { LinkButton, Logo } from "@/components/ui";
import { currentUser } from "@/server/session";

export default async function Landing() {
  if (await currentUser()) redirect("/home");
  return (
    <div className="site flex min-h-dvh flex-col bg-canvas text-ink">
      <main id="main" className="flex-1">
        <CellHero logo={<Logo onDark size={28} />} year={new Date().getFullYear()} />

        <section id="check" className="mx-auto grid max-w-6xl items-center gap-x-14 gap-y-8 overflow-x-clip px-4 py-20 sm:px-6 lg:grid-cols-[1fr_minmax(0,29rem)] lg:py-28">
          <div><h2 className="text-4xl sm:text-6xl">Check it <em>before you pay</em></h2><p className="mt-4 max-w-md text-lg text-muted">Type the number of a used phone or laptop. You will see whether it has been reported, and whether anyone has proven they own it.</p>
            <div className="card relative z-10 mt-8 p-5 sm:p-7 lg:max-w-lg"><Check compact /></div></div>
          <div className="relative">
            <LivePhoto name="pair" behind="light" at="50% 40%" curtain sizes="(min-width: 1024px) 29rem, 92vw" className="aspect-square w-full rounded-3xl lg:aspect-[4/5]" />
            <Brackets className="top-[55%] left-[17%] w-[25%] lg:top-[56%] lg:left-[13%] lg:w-[29%]" />
            <div className="absolute right-3 bottom-4 rounded-2xl bg-white p-3.5 text-[#101b32] shadow-xl sm:right-5 lg:-right-4 lg:bottom-6"><p className="ref text-[0.95rem]">IDT-8K42-M91X</p><p className="mt-1.5 flex items-center gap-1.5 text-sm font-medium"><Icon name="circle-check" size={16} />No report</p><p className="mt-0.5 flex items-center gap-1.5 text-sm font-medium text-[#0b6e46]"><Icon name="badge-check" size={16} />Verified owner</p><p className="mt-1.5 text-xs text-[#55617a]">Example record</p></div>
          </div>
        </section>

        <section className="overflow-x-clip bg-plate text-white"><div className="mx-auto grid max-w-6xl items-center gap-x-16 gap-y-10 px-4 py-20 sm:px-6 lg:grid-cols-[minmax(0,26rem)_1fr] lg:py-28">
          <div className="relative order-last max-w-md lg:order-first"><Photo name="look" at="50% 30%" closing="scroll" sizes="(min-width: 1024px) 26rem, 92vw" className="aspect-[4/5] w-full rounded-3xl" />
            <p className="reveal-late absolute top-[62%] -left-1 flex items-center gap-2 rounded-xl bg-white px-4 py-3 font-semibold text-[#101b32] shadow-xl sm:-left-5"><Icon name="circle-check" size={20} />No matching report</p>
            <p className="reveal-late absolute top-[78%] right-0 flex items-center gap-2 rounded-xl bg-white px-4 py-3 font-semibold text-[#101b32] shadow-xl sm:-right-5"><Icon name="circle-dashed" size={20} />Ownership unverified</p></div>
          <div className="reveal"><h2 className="text-4xl sm:text-6xl">Two questions, <em>answered separately</em></h2><p className="mt-5 max-w-lg text-lg text-white/80">Has it been reported? Has anyone proven they own it? Most checks blur the two. A device can be free of reports and still belong to someone else, so IDENTRA always shows both.</p><Link href="/trust" className="mt-6 inline-block font-semibold underline decoration-white/40 underline-offset-4 hover:decoration-white">See every status explained</Link></div>
        </div></section>

        <section className="mx-auto max-w-6xl overflow-x-clip px-4 pt-20 pb-20 sm:px-6 lg:overflow-x-visible lg:pt-28 lg:pb-28"><h2 className="reveal max-w-lg text-4xl sm:text-6xl">What you can do <em>once a device is registered</em></h2>
          <Story chapters={[
            { photo: "register", at: "40% 25%", title: "Prove it is yours", text: "Send a receipt or ask an authorised dealer to confirm. A person reviews it, and your record shows as verified." },
            { photo: "hands", title: "Report it lost or stolen", text: "Anyone who checks the device sees the report, and whether our team has reviewed it." },
            { photo: "thanks", at: "60% 45%", title: "Hear from whoever finds it", text: "Finders reach you through protected messages. Your name and number stay hidden." },
            { photo: "handover", at: "50% 42%", title: "Hand it over properly", text: "Transfer the record when you sell. The new owner starts clean and the history stays." },
          ]} /></section>

        <section className="mx-auto max-w-6xl px-4 pb-20 sm:px-6 lg:pb-28"><div className="relative isolate flex min-h-[29rem] flex-col justify-end overflow-hidden rounded-3xl bg-plate p-6 text-white sm:p-10 lg:min-h-[30rem]">
          <Photo name="laptop" at="42% 40%" sizes="(min-width: 1152px) 70rem, 92vw" className="absolute! inset-x-0 top-0 -z-10 h-72 [mask-image:linear-gradient(to_top,transparent,#000_40%)] sm:h-full sm:[mask-image:none]" /><div aria-hidden className="absolute inset-0 -z-10 hidden bg-linear-to-r from-[#061014] via-[#061014]/80 via-35% to-transparent to-75% sm:block" />
          <h2 className="reveal max-w-md text-4xl sm:text-6xl">Start with the device <em>in front of you</em></h2><p className="reveal mt-3 max-w-md text-lg text-white/85">You only need its IMEI or serial number. It is free.</p><LinkButton href="/welcome" className="mt-6 self-start">Create a free account</LinkButton></div>
          <p className="mt-4 text-sm text-muted">The people in our photos are not IDENTRA users.</p></section>
      </main>
      <Footer />
    </div>
  );
}
