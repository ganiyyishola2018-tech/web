import { ConsoleMark } from "@/components/ui";
export { consoleMetadata as generateMetadata } from "@/server/session";
/** The way in to the console. It shares nothing visible with the app that customers use. */
export default function Layout({ children }: { children: React.ReactNode }) {
  return <div className="flex min-h-dvh flex-col"><header className="flex h-14 items-center border-b border-line bg-surface px-4 sm:px-6"><ConsoleMark /></header><main id="main" className="mx-auto w-full max-w-sm px-4 py-12 sm:py-20">{children}</main></div>;
}
