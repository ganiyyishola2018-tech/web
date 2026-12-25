import Link from "next/link";
import { Logo } from "@/components/ui";
export default function Layout({ children }: { children: React.ReactNode }) {
  return <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col px-5 pt-5 pb-8"><header className="mb-8"><Link href="/" aria-label="IDENTRA home" className="inline-block py-2"><Logo /></Link></header><main className="flex flex-1 flex-col">{children}</main></div>;
}
