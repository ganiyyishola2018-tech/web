import { decrypt, encrypt, hashPassword, matchTotp, newOtp, newToken, newTotpSecret, sha256, verifyPassword } from "@/lib/crypto";
import { env } from "@/lib/env";
import { audit } from "./audit";
import { db, tx, type Db } from "./db";
import { AppError, bad, conflict } from "./errors";
import { notify, sendMail, sendSms } from "./notify";
import { limit } from "./ratelimit";
import { createSession, type User } from "./session";
import { deleteFile } from "./storage";

type Meta = { ip: string; userAgent: string | null };
const wrongCode = () => bad("That code is not right or has expired. Check it, or ask for a new one.", "bad_code");

async function issueCode(t: Db, userId: string, purpose: "verify_email" | "verify_phone", payload?: string) {
  const code = newOtp();
  await t.one(`update auth_tokens set used_at = now() where user_id = $1 and purpose = $2 and used_at is null`, [userId, purpose]);
  await t.one(`insert into auth_tokens (user_id, purpose, token_hash, payload_enc, expires_at) values ($1,$2,$3,$4, now() + interval '15 minutes')`,
    [userId, purpose, sha256(`${userId}:${code}`), payload ? encrypt(payload, "auth_token") : null]);
  return code;
}

/** Checks a short code. Wrong guesses are counted outside the caller's transaction so they always stick. */
async function takeCode(userId: string, purpose: "verify_email" | "verify_phone", code: string) {
  const row = await db.one(
    `update auth_tokens set attempts = attempts + 1
     where id = (select id from auth_tokens where user_id = $1 and purpose = $2 and used_at is null and expires_at > now() order by created_at desc limit 1)
       and attempts < 5 returning id, token_hash, payload_enc`, [userId, purpose]);
  if (!row || !row.token_hash.equals(sha256(`${userId}:${code}`))) throw wrongCode();
  const used = await db.one(`update auth_tokens set used_at = now() where id = $1 and used_at is null returning id`, [row.id]);
  if (!used) throw wrongCode();
  return row.payload_enc ? decrypt(row.payload_enc, "auth_token") : null;
}

const mailCode = async (t: Db, id: string, email: string) => sendMail(t, id, {
  to: email, subject: "Your IDENTRA verification code",
  text: `Enter this code to confirm your email address:\n\n${await issueCode(t, id, "verify_email")}\n\nIt expires in 15 minutes. If you did not ask for it, you can ignore this email.`,
});

/** Always answers the same way, so the form cannot be used to find out who has an account. */
export async function signUp(i: { email: string; password: string; fullName: string }, m: Meta) {
  await limit("signup-ip", m.ip, 20, 3600);
  await limit("signup-email", i.email, 5, 3600);
  const hash = await hashPassword(i.password);
  await tx(async (t) => {
    const made = await t.one(`insert into users (email, password_hash) values ($1,$2) on conflict (email) do nothing returning id`, [i.email, hash]);
    if (made) {
      await t.one(`insert into user_profiles (user_id, full_name) values ($1,$2)`, [made.id, i.fullName]);
      await mailCode(t, made.id, i.email);
      await audit(t, { id: made.id, kind: "user" }, "account.created", ["user", made.id]);
      return;
    }
    const u = await t.one(`select id, email_verified_at, status from users where email = $1 for update`, [i.email]);
    if (u.status !== "active") return;
    if (u.email_verified_at)
      return void await sendMail(t, u.id, { to: i.email, subject: "You already have an IDENTRA account", text: "Someone tried to create an account with this email address. If it was you, sign in instead. If you have forgotten your password, you can reset it from the sign-in page.", href: "/signin" });
    // Unconfirmed account: whoever controls the inbox decides, so the newest details win.
    await t.one(`update users set password_hash = $2 where id = $1`, [u.id, hash]);
    await t.one(`update user_profiles set full_name = $2 where user_id = $1`, [u.id, i.fullName]);
    await mailCode(t, u.id, i.email);
  });
}

export async function resendCode(email: string, m: Meta) {
  await limit("resend-ip", m.ip, 20, 3600);
  await limit("resend-email", email, 5, 3600);
  await tx(async (t) => {
    const u = await t.one(`select id from users where email = $1 and email_verified_at is null and status = 'active'`, [email]);
    if (u) await mailCode(t, u.id, email);
  });
}

export async function verifyEmail(email: string, code: string, m: Meta) {
  await limit("verify-email", `${m.ip}`, 40, 3600);
  const u = await db.one(`select id from users where email = $1 and email_verified_at is null and status = 'active'`, [email]);
  if (!u) throw wrongCode();
  await takeCode(u.id, "verify_email", code);
  return tx(async (t) => {
    await t.one(`update users set email_verified_at = now() where id = $1`, [u.id]);
    const token = await createSession(t, u.id, m);
    await notify(t, u.id, { kind: "account", title: "Welcome to IDENTRA", body: "Register your first device to give it a digital identity.", href: "/register" });
    await audit(t, { id: u.id, kind: "user" }, "account.email_verified", ["user", u.id]);
    if (email === env.firstAdminEmail && !(await t.one(`select 1 from admin_users limit 1`))) {
      await t.one(`insert into admin_users (user_id, role) values ($1, 'super_admin')`, [u.id]);
      await audit(t, { id: null, kind: "system" }, "staff.granted_at_setup", ["user", u.id], { role: "super_admin" });
    }
    return token;
  });
}

const DUMMY = hashPassword("a password nobody has");
export async function signIn(email: string, password: string, m: Meta, staffOnly = false): Promise<{ token: string } | { needsVerification: true }> {
  await limit("signin-ip", m.ip, 30, 900);
  await limit("signin-email", email, 10, 900);
  const u = await db.one(`select id, password_hash, email_verified_at, status, suspended_reason from users where email = $1`, [email]);
  const ok = await verifyPassword(password, u?.password_hash ?? (await DUMMY));
  if (!u || !ok || u.status === "deleted") throw new AppError(401, "bad_credentials", "That email and password do not match.");
  // The same answer as a wrong password, so the staff door does not say who works here.
  if (staffOnly && !(await db.one(`select 1 from admin_users where user_id = $1 and active`, [u.id]))) throw new AppError(401, "bad_credentials", "That email and password do not match.");
  if (u.status === "suspended") throw new AppError(403, "suspended", "This account is suspended. Contact support if you think this is a mistake.");
  if (!u.email_verified_at) {
    await limit("resend-email", email, 5, 3600);
    await tx((t) => mailCode(t, u.id, email));
    return { needsVerification: true };
  }
  return tx(async (t) => {
    const known = await t.one(`select 1 from sessions where user_id = $1 and user_agent is not distinct from $2 limit 1`, [u.id, m.userAgent?.slice(0, 300) ?? null]);
    const any = await t.one(`select 1 from sessions where user_id = $1 limit 1`, [u.id]);
    const token = await createSession(t, u.id, m);
    if (any && !known) await notify(t, u.id, { kind: "security", title: "New sign-in to your account", body: "Your account was opened on a browser or device we have not seen before. If this was not you, change your password.", href: "/profile/security", email: true });
    await audit(t, { id: u.id, kind: "user" }, "account.signed_in", ["user", u.id]);
    return { token };
  });
}

export async function forgotPassword(email: string, m: Meta) {
  await limit("forgot-ip", m.ip, 15, 3600);
  await limit("forgot-email", email, 4, 3600);
  const token = newToken();
  await tx(async (t) => {
    const u = await t.one(`select id from users where email = $1 and status = 'active'`, [email]);
    if (!u) return;
    await t.one(`insert into auth_tokens (user_id, purpose, token_hash, expires_at) values ($1,'reset_password',$2, now() + interval '1 hour')`, [u.id, sha256(token)]);
    await sendMail(t, u.id, { to: email, subject: "Reset your IDENTRA password", text: "Use the link below to choose a new password. It works once and expires in an hour.\n\nIf you did not ask for this, ignore this email. Your password has not changed.", href: `/reset#${token}` });
  });
}

export async function resetPassword(token: string, password: string, m: Meta) {
  await limit("reset-ip", m.ip, 20, 3600);
  const hash = await hashPassword(password);
  await tx(async (t) => {
    const r = await t.one(`update auth_tokens set used_at = now() where purpose = 'reset_password' and token_hash = $1 and used_at is null and expires_at > now() returning user_id`, [sha256(token)]);
    if (!r) throw bad("This link has expired or was already used. Ask for a new one.", "bad_token");
    // Following the link proves control of the inbox.
    await t.one(`update users set password_hash = $2, email_verified_at = coalesce(email_verified_at, now()) where id = $1`, [r.user_id, hash]);
    await t.one(`update auth_tokens set used_at = now() where user_id = $1 and used_at is null`, [r.user_id]);
    await t.one(`delete from sessions where user_id = $1`, [r.user_id]);
    await notify(t, r.user_id, { kind: "security", title: "Your password was changed", body: "Everyone was signed out. If this was not you, reset your password again straight away.", href: "/profile/security", email: true });
    await audit(t, { id: r.user_id, kind: "user" }, "account.password_reset", ["user", r.user_id]);
  });
}

/** Re-checks the password before something that cannot easily be undone. */
export async function confirmPassword(u: User, password: string) {
  await limit("confirm", u.id, 10, 900);
  const r = await db.one(`select password_hash from users where id = $1`, [u.id]);
  if (!(await verifyPassword(password, r.password_hash))) throw bad("That password is not right.", "bad_password", { field: "password" });
}

export async function changePassword(u: User, current: string, next: string) {
  await confirmPassword(u, current);
  const hash = await hashPassword(next);
  await tx(async (t) => {
    await t.one(`update users set password_hash = $2 where id = $1`, [u.id, hash]);
    await t.one(`delete from sessions where user_id = $1 and id <> $2`, [u.id, u.sessionId]);
    await notify(t, u.id, { kind: "security", title: "Your password was changed", body: "Your other devices were signed out.", href: "/profile/security", email: true });
    await audit(t, { id: u.id, kind: "user" }, "account.password_changed", ["user", u.id]);
  });
}

export async function updateProfile(u: User, i: { fullName?: string; country?: string | null; theme?: string; onboarded?: boolean }) {
  await db.one(`update user_profiles set full_name = coalesce($2, full_name), country = case when $3 then $4 else country end,
      theme = coalesce($5, theme), onboarded_at = case when $6 then coalesce(onboarded_at, now()) else onboarded_at end where user_id = $1`,
    [u.id, i.fullName ?? null, i.country !== undefined, i.country || null, i.theme ?? null, !!i.onboarded]);
}

export const phoneAvailable = () => !!env.sms || env.devInbox;
export async function startPhone(u: User, phone: string) {
  if (!phoneAvailable()) throw bad("Phone verification is not available yet.", "unavailable");
  await limit("phone", u.id, 5, 3600);
  await tx(async (t) => {
    const code = await issueCode(t, u.id, "verify_phone", phone);
    await sendSms(t, u.id, { to: phone, text: `${code} is your IDENTRA code. It expires in 15 minutes. Never share it.` });
  });
}
export async function verifyPhone(u: User, code: string) {
  const phone = await takeCode(u.id, "verify_phone", code);
  await tx(async (t) => {
    await t.one(`update users set phone_enc = $2, phone_last4 = $3, phone_verified_at = now() where id = $1`, [u.id, encrypt(phone!, "phone"), phone!.slice(-4)]);
    await audit(t, { id: u.id, kind: "user" }, "account.phone_verified", ["user", u.id]);
  });
}

export const listSessions = (u: User) => db.many(
  `select id, user_agent, created_at, last_seen_at, id = $2 as current from sessions where user_id = $1 and expires_at > now() order by last_seen_at desc`, [u.id, u.sessionId]);
export const revokeSession = (u: User, id: string) => db.one(`delete from sessions where id = $1 and user_id = $2`, [id, u.id]);
export const revokeOthers = (u: User) => db.one(`delete from sessions where user_id = $1 and id <> $2`, [u.id, u.sessionId]);

export async function requestDeletion(u: User, password: string) {
  await confirmPassword(u, password);
  await tx(async (t) => {
    await t.one(`update users set deletion_requested_at = coalesce(deletion_requested_at, now()) where id = $1`, [u.id]);
    await notify(t, u.id, { kind: "account", title: "Account deletion requested", body: "Our team will process your request. You can cancel it from your profile until then.", href: "/profile/security", email: true });
    await audit(t, { id: u.id, kind: "user" }, "account.deletion_requested", ["user", u.id]);
  });
}
export const cancelDeletion = (u: User) => tx(async (t) => {
  await t.one(`update users set deletion_requested_at = null where id = $1`, [u.id]);
  await audit(t, { id: u.id, kind: "user" }, "account.deletion_cancelled", ["user", u.id]);
});

/** Removes personal data but keeps the anonymous skeleton that device history and the audit log refer to. */
export async function completeDeletion(staff: User, userId: string) {
  const keys = await tx(async (t) => {
    const u = await t.one(`select id, deletion_requested_at, status from users where id = $1 for update`, [userId]);
    if (!u?.deletion_requested_at || u.status === "deleted") throw bad("This person has not asked for their account to be deleted.");
    if (await t.one(`select 1 from admin_users where user_id = $1 and active`, [userId])) throw conflict("Remove this person's staff role first.");
    const busy = await t.one(`select
        exists (select 1 from device_reports where reporter_id = $1 and status in ('submitted','under_review','confirmed','disputed')) or
        exists (select 1 from disputes where (claimant_id = $1 or respondent_id = $1) and status in ('open','investigating')) as b`, [userId]);
    if (busy.b) throw conflict("This account has an active report or dispute. Resolve it before deleting the account.");
    await t.one(`update ownership_transfers set status = 'cancelled', decided_at = now() where status = 'pending' and (from_user_id = $1 or to_user_id = $1)`, [userId]);
    await t.one(`update ownership_verifications set status = 'withdrawn' where user_id = $1 and status in ('pending','more_info')`, [userId]);
    await t.one(`update contact_requests set status = 'closed' where (owner_id = $1 or requester_id = $1) and status in ('pending','accepted')`, [userId]);
    await t.one(`delete from device_identifiers where device_id in (select id from devices where current_owner_id = $1)`, [userId]);
    await t.one(`update devices set archived_at = coalesce(archived_at, now()), name = 'Removed device', details = null, distinctive_marks = null, purchase_date = null where current_owner_id = $1`, [userId]);
    await t.one(`delete from device_photos where file_id in (select id from files where uploader_id = $1)`, [userId]);
    for (const table of ["ownership_evidence", "report_evidence", "dispute_evidence"])
      await t.one(`delete from ${table} where file_id in (select id from files where uploader_id = $1)`, [userId]);
    const files = await t.many<{ storage_key: string }>(`delete from files where uploader_id = $1 returning storage_key`, [userId]);
    for (const table of ["sessions", "auth_tokens", "registration_drafts", "notifications", "push_subscriptions", "outbox"])
      await t.one(`delete from ${table} where user_id = $1`, [userId]);
    await t.one(`update messages set body = '[removed]' where sender_id = $1`, [userId]);
    await t.one(`update user_profiles set full_name = 'Deleted user', country = null where user_id = $1`, [userId]);
    await t.one(`update users set status = 'deleted', email = 'deleted-' || id || '@deleted.invalid', password_hash = '-', phone_enc = null, phone_last4 = null, phone_verified_at = null where id = $1`, [userId]);
    await audit(t, { id: staff.id, kind: "staff" }, "account.deleted", ["user", userId]);
    return files.map((f) => f.storage_key);
  });
  await Promise.allSettled(keys.map(deleteFile));
}

// ── staff second factor
export async function startStaffTotp(u: User) {
  if (!u.staff) throw new AppError(403, "forbidden", "Staff only.");
  if (u.staff.mfaEnrolled) throw conflict("An authenticator is already set up. A super admin can reset it.");
  const secret = newTotpSecret();
  await db.one(`update admin_users set totp_secret_enc = $2 where user_id = $1 and totp_confirmed_at is null`, [u.id, encrypt(secret, "totp")]);
  return { secret, uri: `otpauth://totp/IDENTRA:${encodeURIComponent(u.email)}?secret=${secret}&issuer=IDENTRA` };
}
export async function checkStaffTotp(u: User, code: string) {
  await limit("totp", u.id, 8, 900);
  await tx(async (t) => {
    const a = await t.one(`select totp_secret_enc, totp_last_step from admin_users where user_id = $1 and active for update`, [u.id]);
    const step = a?.totp_secret_enc ? matchTotp(decrypt(a.totp_secret_enc, "totp"), code) : null;
    if (step === null || (a.totp_last_step !== null && step <= a.totp_last_step)) throw wrongCode();
    await t.one(`update admin_users set totp_last_step = $2, totp_confirmed_at = coalesce(totp_confirmed_at, now()) where user_id = $1`, [u.id, step]);
    await t.one(`update sessions set mfa_at = now() where id = $1`, [u.sessionId]);
    await audit(t, { id: u.id, kind: "staff" }, "staff.mfa_passed", ["user", u.id]);
  });
}
