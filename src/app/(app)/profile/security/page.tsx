import type { Metadata } from "next";
import { ActionButton } from "@/components/client";
import { ChangePassword, DeleteAccount, PhoneForm } from "@/components/profile";
import { Badge, Notice, PageHeader, Section } from "@/components/ui";
import { ago } from "@/lib/format";
import { listSessions, phoneAvailable } from "@/server/accounts";
import { pageUser } from "@/server/session";
export const metadata: Metadata = { title: "Security and account" };
const device = (ua: string | null) => { if (!ua) return "Unknown device"; const b = /Edg\//.test(ua) ? "Edge" : /Firefox/.test(ua) ? "Firefox" : /Chrome/.test(ua) ? "Chrome" : /Safari/.test(ua) ? "Safari" : "Browser", o = /iPhone|iPad/.test(ua) ? "iOS" : /Android/.test(ua) ? "Android" : /Mac/.test(ua) ? "Mac" : /Windows/.test(ua) ? "Windows" : /Linux/.test(ua) ? "Linux" : "unknown system"; return `${b} on ${o}`; };
export default async function Page() {
  const u = await pageUser(), sessions = await listSessions(u);
  return (<><PageHeader title="Security and account" back={{ href: "/profile", label: "Profile" }} />
    <Section title="Phone number" className="mt-0">{phoneAvailable() ? <PhoneForm verified={u.phoneVerified ? u.phoneLast4 : null} /> : <Notice title="Phone verification is not available yet">Your account is protected by your password, and by a code sent to your email when you sign in on a new phone or browser.</Notice>}</Section>
    <Section title="Password"><ChangePassword /></Section>
    <Section title="Where you are signed in" action={sessions.length > 1 && <ActionButton size="sm" variant="ghost" path="me/sessions/revoke-others" done="Signed out everywhere else">Sign out others</ActionButton>}><ul className="card divide-y divide-line px-4">{sessions.map((s) => <li key={s.id} className="flex items-center justify-between gap-3 py-3.5"><div><p className="font-medium">{device(s.user_agent)}</p><p className="text-sm text-muted">{s.current ? "Active now" : ago(s.last_seen_at)}</p></div>{s.current ? <Badge tone="green">This device</Badge> : <ActionButton size="sm" variant="ghost" method="DELETE" path={`me/sessions/${s.id}`}>Sign out</ActionButton>}</li>)}</ul></Section>
    <Section title="Delete your account">{u.deletionRequested ? <Notice tone="amber" title="Deletion requested" action={<ActionButton size="sm" method="DELETE" path="me/deletion" done="Your account will stay">Keep my account</ActionButton>}>Our team will process it. You can still change your mind.</Notice> : <DeleteAccount />}</Section></>);
}
