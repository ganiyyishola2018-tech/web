"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { api, Button, FormError, Input, Password, useAction, useToast } from "./client";
import { Icon } from "./icon";
import { LinkButton } from "./ui";

const go = (to: string) => window.location.assign(to); // full load, so the server sees the new session
const data = (e: React.FormEvent<HTMLFormElement>) => { e.preventDefault(); return Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>; };
const Head = ({ title, children }: { title: string; children?: React.ReactNode }) => <div className="mb-7"><h1 className="text-3xl font-extrabold">{title}</h1>{children && <p className="mt-2 text-muted">{children}</p>}</div>;
const codePage = (email: string, next: string) => `/verify-email?email=${encodeURIComponent(email)}&next=${encodeURIComponent(next)}`;

export function SignUp({ next }: { next: string }) {
  const { busy, error, run, fieldError } = useAction();
  return (<><Head title="Create your account">It takes a minute, and it is free.</Head>
    <form method="post" className="grid gap-4" onSubmit={(e) => { const d = data(e); void run(() => api("POST", "auth/signup", d), () => go(codePage(d.email, next))); }}>
      <Input label="Your name" name="fullName" autoComplete="name" required maxLength={120} error={fieldError("fullName")} hint="Only our reviewers and people you transfer a device to can see it." />
      <Input label="Email" name="email" type="email" autoComplete="email" inputMode="email" required error={fieldError("email")} />
      <Password name="password" autoComplete="new-password" required minLength={10} error={fieldError("password")} hint="At least 10 characters. A short sentence works well." />
      <FormError error={error} /><Button type="submit" busy={busy}>Create account</Button>
    </form>
    <p className="mt-6 text-center text-muted">Already registered? <Link href={`/signin?next=${encodeURIComponent(next)}`} className="link">Sign in</Link></p></>);
}
export function SignIn({ next }: { next: string }) {
  const { busy, error, run, fieldError } = useAction();
  return (<><Head title="Sign in" />
    <form method="post" className="grid gap-4" onSubmit={(e) => { const d = data(e); void run(() => api("POST", "auth/signin", d), (r) => go(r?.needsVerification ? codePage(d.email, next) : next)); }}>
      <Input label="Email" name="email" type="email" autoComplete="email" inputMode="email" required error={fieldError("email")} />
      <Password name="password" autoComplete="current-password" required error={fieldError("password")} />
      <Link href="/forgot" className="link -mt-1 justify-self-start py-1 text-sm">Forgot your password?</Link>
      <FormError error={error} /><Button type="submit" busy={busy}>Sign in</Button>
    </form>
    <p className="mt-6 text-center text-muted">New to IDENTRA? <Link href={`/signup?next=${encodeURIComponent(next)}`} className="link">Create an account</Link></p></>);
}
export function VerifyEmail({ email, next, devInbox }: { email: string; next: string; devInbox: boolean }) {
  const { busy, error, run, fieldError } = useAction(), again = useAction(), toast = useToast(), [wait, setWait] = useState(30);
  useEffect(() => { if (!wait) return; const t = setTimeout(() => setWait(wait - 1), 1000); return () => clearTimeout(t); }, [wait]);
  return (<><Head title="Check your email">We sent a 6-digit code to <strong className="break-all text-ink">{email}</strong>.</Head>
    <form method="post" className="grid gap-4" onSubmit={(e) => { const d = data(e); void run(() => api("POST", "auth/verify-email", { email, code: d.code }), () => go(next)); }}>
      <Input label="Verification code" name="code" inputMode="numeric" autoComplete="one-time-code" required maxLength={6} pattern="\d{6}" placeholder="000000" className="text-center font-display text-2xl font-bold tracking-[0.35em]" error={fieldError("code")} />
      <FormError error={error ?? again.error} /><Button type="submit" busy={busy}>Confirm email</Button>
      <Button variant="ghost" disabled={wait > 0} busy={again.busy} onClick={() => again.run(() => api("POST", "auth/resend", { email }), () => { toast("If the address is waiting to be confirmed, a new code is on its way"); setWait(60); })}>{wait ? `Send a new code in ${wait}s` : "Send a new code"}</Button>
    </form>
    <p className="mt-4 text-center text-sm text-muted">Wrong address? <Link href="/signup" className="link">Start again</Link></p>
    {devInbox && <p className="mt-6 rounded-xl bg-amber-soft p-3 text-center text-sm text-amber-ink">Development: read messages in the <a href="/dev/inbox" target="_blank" className="font-semibold underline">local inbox</a></p>}</>);
}
export function Forgot() {
  const { busy, error, run, fieldError } = useAction(), [sent, setSent] = useState(false);
  if (sent) return <Done title="Check your email">If that address has an account, a reset link is on its way. It expires in an hour.</Done>;
  return (<><Head title="Reset your password">Enter your email and we will send you a link.</Head>
    <form method="post" className="grid gap-4" onSubmit={(e) => { const d = data(e); void run(() => api("POST", "auth/forgot", d), () => setSent(true)); }}>
      <Input label="Email" name="email" type="email" autoComplete="email" required error={fieldError("email")} /><FormError error={error} /><Button type="submit" busy={busy}>Send the link</Button><LinkButton href="/signin" variant="ghost">Back to sign in</LinkButton>
    </form></>);
}
export function Reset() {
  const { busy, error, run, fieldError } = useAction(), [done, setDone] = useState(false);
  if (done) return <Done title="Password changed">You were signed out everywhere. Sign in with your new password.</Done>;
  // The token sits after the #, so it is never sent to a server log or in a Referer header.
  return (<><Head title="Choose a new password" />
    <form method="post" className="grid gap-4" onSubmit={(e) => { const d = data(e); void run(() => api("POST", "auth/reset", { token: location.hash.slice(1) || "missing-token-in-address", password: d.password }), () => { history.replaceState(null, "", "/reset"); setDone(true); }); }}>
      <Password label="New password" name="password" autoComplete="new-password" required minLength={10} error={fieldError("password")} hint="At least 10 characters." /><FormError error={error} /><Button type="submit" busy={busy}>Change password</Button>
      {error?.code === "bad_token" && <LinkButton href="/forgot" variant="secondary">Ask for a new link</LinkButton>}
    </form></>);
}
const Done = ({ title, children }: { title: string; children: React.ReactNode }) => <div className="grid justify-items-start gap-3"><span className="grid size-14 place-items-center rounded-2xl bg-green-soft text-green-ink"><Icon name="check" size={28} /></span><h1 className="text-3xl font-extrabold">{title}</h1><p className="text-muted">{children}</p><LinkButton href="/signin" className="mt-3">Go to sign in</LinkButton></div>;
