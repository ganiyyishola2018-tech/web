import type { Metadata } from "next";
import { cache } from "react";
import { cookies, headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { env } from "@/lib/env";
import { keyedHash, newToken, sha256 } from "@/lib/crypto";
import { db, type Db } from "./db";
import { can, type Permission, type StaffRole } from "./permissions";

const secure = () => env.appUrl.startsWith("https://");
const cookieName = (part = "") => `${secure() ? "__Host-" : ""}identra${part}`;
const DAYS = 30;
const STAFF_MFA_HOURS = 12;

export type User = {
  id: string; email: string; fullName: string; theme: "light" | "dark" | "system"; country: string | null; photoId: string | null;
  phoneLast4: string | null; phoneVerified: boolean; onboarded: boolean; deletionRequested: boolean; createdAt: Date;
  sessionId: string; staff: { role: StaffRole; mfaReady: boolean; mfaEnrolled: boolean } | null; isDealer: boolean;
};

export async function createSession(t: Db, userId: string, meta: { userAgent?: string | null; ip?: string }, deviceId: string | null = null) {
  const token = newToken();
  await t.one(`insert into sessions (user_id, token_hash, user_agent, ip_hash, device_id, expires_at) values ($1,$2,$3,$4,$5, now() + interval '${DAYS} days')`,
    [userId, sha256(token), meta.userAgent?.slice(0, 300) ?? null, meta.ip ? keyedHash(meta.ip).toString("base64url").slice(0, 16) : null, deviceId]);
  return token;
}

const put = async (part: string, value: string, maxAge: number) => { (await cookies()).set(cookieName(part), value, { httpOnly: true, sameSite: "lax", secure: secure(), path: "/", maxAge }); };
export const setSessionCookie = (token: string) => put("", token, DAYS * 86_400);
export const clearSessionCookie = () => put("", "", 0);

/** How long a phone or browser is remembered after its last sign-in. Signing out does not forget it. */
export const DEVICE_DAYS = 180;
export const deviceCookie = async () => (await cookies()).get(cookieName("-device"))?.value ?? null;
export const setDeviceCookie = (token: string) => put("-device", token, DEVICE_DAYS * 86_400);
/** Between the right password and the emailed code. */
export const pendingCookie = async () => (await cookies()).get(cookieName("-pending"))?.value ?? null;
export const setPendingCookie = (challenge: string) => put("-pending", challenge, 900);
export const clearPendingCookie = () => put("-pending", "", 0);

export async function userFromToken(token: string): Promise<User | null> {
  const r = await db.one(
    `select u.id, u.email, u.phone_last4, u.phone_verified_at, u.deletion_requested_at, u.created_at,
            p.full_name, p.theme, p.country, p.avatar_file_id, p.onboarded_at, s.id as session_id, s.mfa_at, s.last_seen_at,
            a.role, a.totp_confirmed_at,
            s.mfa_at > now() - interval '${STAFF_MFA_HOURS} hours' as mfa_fresh,
            exists (select 1 from dealers d where d.user_id = u.id and d.status = 'authorized') as is_dealer
     from sessions s join users u on u.id = s.user_id join user_profiles p on p.user_id = u.id
     left join admin_users a on a.user_id = u.id and a.active
     where s.token_hash = $1 and s.expires_at > now() and u.status = 'active'`, [sha256(token)]);
  if (!r) return null;
  if (Date.now() - r.last_seen_at.getTime() > 3_600_000)
    await db.one(`update sessions set last_seen_at = now(), expires_at = now() + interval '${DAYS} days' where id = $1`, [r.session_id]);
  return {
    id: r.id, email: r.email, fullName: r.full_name, theme: r.theme, country: r.country, photoId: r.avatar_file_id, phoneLast4: r.phone_last4,
    phoneVerified: !!r.phone_verified_at, onboarded: !!r.onboarded_at, deletionRequested: !!r.deletion_requested_at,
    createdAt: r.created_at, sessionId: r.session_id, isDealer: r.is_dealer,
    staff: r.role ? { role: r.role, mfaReady: !env.requireStaffMfa || !!r.mfa_fresh, mfaEnrolled: !!r.totp_confirmed_at } : null,
  };
}

/** Browser sessions use the cookie. Native clients may send the same token as a bearer header. */
export const currentUser = cache(async (): Promise<User | null> => {
  const auth = (await headers()).get("authorization");
  const token = auth?.startsWith("Bearer ") ? auth.slice(7) : (await cookies()).get(cookieName())?.value;
  return token ? userFromToken(token) : null;
});

export async function pageUser(): Promise<User> {
  const u = await currentUser();
  if (u) return u;
  const path = (await headers()).get("x-path") ?? "/home";
  redirect(`/signin?next=${encodeURIComponent(path)}`);
}

/** Titles are sent even with the not-found page, so people without staff access must not get the console's. */
export async function consoleMetadata(): Promise<Metadata> {
  const u = await currentUser(), title = u && !u.staff ? { default: "Page not found", template: "Page not found | IDENTRA" } : { default: "Console", template: "%s | IDENTRA Staff" };
  return { title, robots: { index: false } };
}

export async function pageStaff(p: Permission) {
  const u = await currentUser();
  if (!u) redirect(`/admin/signin?next=${encodeURIComponent((await headers()).get("x-path") ?? "/admin")}`);
  if (!u.staff) notFound(); // to anyone else the console does not exist
  if (!u.staff.mfaReady) redirect("/admin/check");
  if (!can(u.staff.role, p)) redirect("/admin/no-access");
  return { ...u, staff: u.staff };
}
