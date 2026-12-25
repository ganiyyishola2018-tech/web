import Link from "next/link";
import { Photo } from "@/components/photo";
import { Logo } from "@/components/ui";
export default function Layout({ children }: { children: React.ReactNode }) {
  return <div className="overflow-x-clip lg:grid lg:grid-cols-[1fr_minmax(0,46%)]"><div className="mx-auto flex min-h-dvh w-full max-w-md flex-col px-5 pt-5 pb-8"><header className="mb-8"><Link href="/" aria-label="IDENTRA home" className="inline-block py-2"><Logo /></Link></header><main className="flex flex-1 flex-col">{children}</main></div>
    <aside aria-hidden className="sticky top-0 hidden h-dvh p-4 lg:block"><Photo name="look" at="50% 30%" closing="load" sizes="46vw" className="size-full rounded-3xl" /></aside></div>;
}
