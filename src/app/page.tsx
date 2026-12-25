import Link from "next/link";
import { redirect } from "next/navigation";
import { Check } from "@/components/check";
import { Icon } from "@/components/icon";
import { Plate } from "@/components/plate";
import { Footer } from "@/components/shell";
import { Badge, LinkButton, Logo } from "@/components/ui";
import { currentUser } from "@/server/session";

export default async function Landing() {
  if (await currentUser()) redirect("/home");
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="mx-auto flex h-18 w-full max-w-6xl items-center justify-between gap-3 px-4 sm:px-6"><Logo size={30} /><nav aria-label="Main" className="flex items-center gap-1 sm:gap-2"><Link href="/trust" className="hidden rounded-lg px-3 py-2.5 text-[0.93rem] font-semibold hover:bg-sunken sm:block">What records mean</Link><Link href="/signin" className="rounded-lg px-3 py-2.5 text-[0.93rem] font-semibold hover:bg-sunken">Sign in</Link><LinkButton href="/welcome" size="sm">Get started</LinkButton></nav></header>
      <main className="flex-1">
        <section className="mx-auto grid max-w-6xl items-center gap-x-16 gap-y-8 px-4 pt-6 pb-16 sm:px-6 lg:grid-cols-[1.05fr_1fr] lg:pt-16 lg:pb-24">
          <div><h1 className="text-[2.5rem] leading-[1.06] font-extrabold tracking-[-0.03em] sm:text-6xl">Every asset.<br />One identity.</h1><p className="mt-5 max-w-md text-lg text-muted">Check a used phone or laptop before you pay for it. Register the ones you own, so they can find their way back to you.</p><div className="mt-7 hidden gap-3 lg:flex"><LinkButton href="/welcome">Register a device</LinkButton><LinkButton href="/trust" variant="secondary">What records mean</LinkButton></div></div>
          <div className="card p-5 sm:p-7"><h2 className="mb-4 text-xl font-bold">Check a device</h2><Check compact /></div>
        </section>
        <section className="border-y border-line bg-surface"><div className="mx-auto grid max-w-6xl items-center gap-x-16 gap-y-10 px-4 py-16 sm:px-6 lg:grid-cols-2 lg:py-24">
          <div className="order-last mx-auto w-full max-w-md lg:order-first"><Plate reference="IDT-8K42-M91X" name="Pixel 9 Pro" line="Google, Obsidian"><Badge icon="circle-check">No report</Badge><Badge tone="green" icon="badge-check">Verified</Badge></Plate><p className="mt-3 text-center text-sm text-muted">An example record</p></div>
          <div><h2 className="text-3xl font-extrabold sm:text-4xl">Two questions, answered separately</h2><p className="mt-4 text-lg text-muted">Has it been reported? Has anyone proven they own it? Most checks blur the two. A device can be free of reports and still belong to someone else, so IDENTRA always shows both.</p><Link href="/trust" className="link mt-5 inline-block">See every status explained</Link></div>
        </div></section>
        <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:py-24"><h2 className="max-w-lg text-3xl font-extrabold sm:text-4xl">What you can do once a device is registered</h2>
          <ul className="mt-10 grid gap-x-12 gap-y-9 sm:grid-cols-2">{[
            ["badge-check", "Prove it is yours", "Send a receipt or ask an authorised dealer to confirm. A person reviews it, and your record shows as verified."],
            ["flag", "Report it lost or stolen", "Anyone who checks the device sees the report, and whether our team has reviewed it."],
            ["message", "Hear from whoever finds it", "Finders reach you through protected messages. Your name and number stay hidden."],
            ["transfer", "Hand it over properly", "Transfer the record when you sell. The new owner starts clean and the history stays."],
          ].map(([i, t, d]) => <li key={t} className="flex gap-4"><Icon name={i} size={26} className="mt-0.5 shrink-0 text-blue-ink" /><div><h3 className="text-lg font-bold">{t}</h3><p className="mt-1 text-muted">{d}</p></div></li>)}</ul>
          <LinkButton href="/welcome" className="mt-11">Create a free account</LinkButton></section>
      </main>
      <Footer />
    </div>
  );
}
