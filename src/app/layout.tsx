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
export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: [{ media: "(prefers-color-scheme: light)", color: "#F8FAFC" }, { media: "(prefers-color-scheme: dark)", color: "#0A1121" }] };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const user = await currentUser().catch(() => null);
  const saved = (await cookies()).get("theme")?.value;
  const theme = user?.theme ?? (saved === "dark" || saved === "system" ? saved : "light");
  return (
    <html lang="en" data-theme={theme}>
      <body><Toasts>{children}</Toasts><Pwa /></body>
    </html>
  );
}
