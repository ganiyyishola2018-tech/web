import type { Metadata, Viewport } from "next";
import { cookies } from "next/headers";
import { Toasts } from "@/components/client";
import { Pwa } from "@/components/pwa";
import { env } from "@/lib/env";
import { currentUser } from "@/server/session";
import "./globals.css";

export const dynamic = "force-dynamic"; // every page carries a per-request CSP nonce
export async function generateMetadata(): Promise<Metadata> {
  return {
    metadataBase: new URL(env.appUrl), applicationName: "IDENTRA",
    title: { default: "IDENTRA: Every asset. One identity.", template: "%s | IDENTRA" },
    description: "Register your devices, check a device before you buy it, and report it if it is lost or stolen.",
    appleWebApp: { capable: true, title: "IDENTRA", statusBarStyle: "default" }, formatDetection: { telephone: false },
  };
}
async function currentTheme() {
  const user = await currentUser().catch(() => null), saved = (await cookies()).get("theme")?.value;
  return user?.theme ?? (saved === "dark" || saved === "system" ? saved : "light");
}
export async function generateViewport(): Promise<Viewport> {
  const t = await currentTheme(), light = "#F8FAFC", dark = "#0A1121";
  return { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: t === "system" ? [{ media: "(prefers-color-scheme: light)", color: light }, { media: "(prefers-color-scheme: dark)", color: dark }] : t === "dark" ? dark : light };
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-theme={await currentTheme()}>
      <body><Toasts>{children}</Toasts><Pwa /></body>
    </html>
  );
}
