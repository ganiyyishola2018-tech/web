import type { Metadata, Viewport } from "next";
import { cookies, headers } from "next/headers";
import { Alive } from "@/components/alive";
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
  const user = await currentUser().catch(() => null), saved = (await cookies()).get("theme")?.value, path = (await headers()).get("x-path") ?? "";
  // The console has its own look. People without staff access see the ordinary not-found page there instead.
  if (/^\/admin\/signin(\?|$)/.test(path) || (/^\/admin(\/|\?|$)/.test(path) && (!user || user.staff))) return "console";
  return user?.theme ?? (saved === "dark" || saved === "system" ? saved : "light");
}
export async function generateViewport(): Promise<Viewport> {
  const front = /^\/(\?|$)/.test((await headers()).get("x-path") ?? ""), t = front ? "front" : await currentTheme(), light = "#F1F4F9", dark = "#0A1121";
  return { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: t === "system" ? [{ media: "(prefers-color-scheme: light)", color: light }, { media: "(prefers-color-scheme: dark)", color: dark }] : t === "front" ? "#030507" : t === "console" ? "#171A1D" : t === "dark" ? dark : light };
}

/**
 * Forms are sent by script. Until the scripts have loaded, the browser would send them itself and lose
 * what was typed, so hold them back. method="post" on each form keeps passwords out of the address even
 * where scripts never run.
 */
const HOLD_FORMS = `addEventListener("submit",function(e){if(e.target.method==="post")e.preventDefault()},true)`;

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const motion = (await cookies()).get("motion")?.value;
  return (
    <html lang="en" data-theme={await currentTheme()} data-motion={motion === "on" ? "on" : undefined}>
      <body><script nonce={(await headers()).get("x-nonce") ?? undefined} suppressHydrationWarning dangerouslySetInnerHTML={{ __html: HOLD_FORMS }} /><Toasts>{children}</Toasts><Pwa /><Alive /></body>
    </html>
  );
}
