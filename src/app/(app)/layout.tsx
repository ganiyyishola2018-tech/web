import { AppShell } from "@/components/shell";
import { pageUser } from "@/server/session";
export default async function Layout({ children }: { children: React.ReactNode }) { return <AppShell user={await pageUser()}>{children}</AppShell>; }
