import { describe, expect, it } from "vitest";
import * as acc from "@/server/accounts";
import * as adm from "@/server/admin";
import { db } from "@/server/db";
import { registerDevice } from "@/server/devices";
import { openFile, setProfilePhoto, sweepOrphans, upload } from "@/server/files";
import { userFromToken } from "@/server/session";
import { codeFor, file, lastMail, meta, newEmail, PASSWORD, person, phone, refuses, register, staff } from "./helpers";

describe("accounts", () => {
  it("requires a confirmed email before signing in", async () => {
    const email = newEmail(), m = meta();
    await acc.signUp({ email, password: PASSWORD, fullName: "Ada" }, m);
    expect(await acc.signIn(email, PASSWORD, m)).toEqual({ needsVerification: true });
    await refuses(acc.verifyEmail(email, "000000", m), "bad_code");
    const u = await userFromToken(await acc.verifyEmail(email, await codeFor(email), m));
    expect(u).toMatchObject({ email, fullName: "Ada", staff: null });
    expect(await acc.signIn(email, PASSWORD, m)).toHaveProperty("token");
  });
  it("locks a code after five wrong guesses", async () => {
    const email = newEmail(), m = meta();
    await acc.signUp({ email, password: PASSWORD, fullName: "Ada" }, m);
    const right = await codeFor(email), wrong = right === "111111" ? "222222" : "111111";
    for (let i = 0; i < 5; i++) await refuses(acc.verifyEmail(email, wrong, m), "bad_code");
    await refuses(acc.verifyEmail(email, right, m), "bad_code");
  });
  it("does not reveal or alter an existing account on sign-up", async () => {
    const u = await person();
    await acc.signUp({ email: u.email, password: "another password 9", fullName: "Mallory" }, meta());
    expect((await lastMail(u.email))!.subject).toMatch(/already have/);
    await refuses(acc.signIn(u.email, "another password 9", meta()), "bad_credentials");
    expect(await acc.signIn(u.email, PASSWORD, meta())).toHaveProperty("token");
  });
  it("gives the same answer for unknown emails and wrong passwords", async () => {
    const u = await person();
    const msg = (p: Promise<unknown>) => p.then(() => "", (e) => e.message);
    expect(await msg(acc.signIn(u.email, "nope nope nope", meta()))).toBe(await msg(acc.signIn(newEmail(), "nope nope nope", meta())));
  });
  it("resets a password once and ends every session", async () => {
    const u = await person();
    await acc.forgotPassword(u.email, meta());
    const token = (await lastMail(u.email))!.href!.split("#")[1];
    await acc.resetPassword(token, "brand new secret 7", meta());
    await refuses(acc.resetPassword(token, "brand new secret 8", meta()), "bad_token");
    expect((await db.one(`select count(*)::int as n from sessions where user_id = $1`, [u.id])).n).toBe(0);
    expect(await acc.signIn(u.email, "brand new secret 7", meta())).toHaveProperty("token");
  });
  it("throttles repeated sign-in attempts", async () => {
    const email = newEmail();
    for (let i = 0; i < 10; i++) await refuses(acc.signIn(email, "x", meta()), "bad_credentials");
    await refuses(acc.signIn(email, "x", meta()), "rate_limited");
  });
  it("suspends an account immediately", async () => {
    const s = await staff("support"), u = await person();
    const r = await acc.signIn(u.email, PASSWORD, meta()) as { token: string };
    await adm.suspendUser(s, u.id, true, "fraudulent reports");
    expect(await userFromToken(r.token)).toBeNull();
    await refuses(acc.signIn(u.email, PASSWORD, meta()), "suspended");
  });
  it("keeps a profile photo private to its owner, and safe from the clean-up", async () => {
    const u = await person(), other = await person(), s = await staff("super_admin");
    const now = async () => (await db.one(`select avatar_file_id as id from user_profiles where user_id = $1`, [u.id]))!.id;
    const exists = async (id: string) => !!(await db.one(`select 1 from files where id = $1`, [id]));
    const first = await file(u);
    await expect(setProfilePhoto(other, first)).rejects.toThrow(/missing/);
    await refuses(setProfilePhoto(u, (await upload(u, "a.pdf", Buffer.from("%PDF-1.4"))).id), "bad_type");
    await setProfilePhoto(u, first);
    expect((await openFile(u, first)).avatar).toBe(true);
    await refuses(openFile(other, first), "not_found");
    await refuses(openFile(s, first), "forbidden");

    await db.one(`update files set created_at = now() - interval '60 days' where id = $1`, [first]);
    await sweepOrphans();
    expect(await exists(first)).toBe(true);

    const second = await file(u);
    await setProfilePhoto(u, second);
    expect([await now(), await exists(first)]).toEqual([second, false]);

    await registerDevice(u, phone({ photoIds: [second] })); // also a device photo now, so it must survive
    await setProfilePhoto(u, null);
    expect([await now(), await exists(second)]).toEqual([null, true]);
  });
  it("deletes personal data on request and keeps the audit trail", async () => {
    const s = await staff("support"), u = await person();
    const f = await file(u), d = await register(u, { photoIds: [f] }), face = await file(u);
    await setProfilePhoto(u, face);
    await expect(acc.completeDeletion(s, u.id)).rejects.toThrow(/has not asked/);
    await refuses(acc.requestDeletion(u, "wrong"), "bad_password");
    await acc.requestDeletion(u, PASSWORD);
    await acc.completeDeletion(s, u.id);
    const row = await db.one(`select u.email, u.status, p.full_name from users u join user_profiles p on p.user_id = u.id where u.id = $1`, [u.id]);
    expect(row).toMatchObject({ status: "deleted", full_name: "Deleted user" });
    expect(row.email).not.toBe(u.email);
    expect(await db.one(`select 1 from files where id = any($1)`, [[f, face]])).toBeNull();
    expect(await db.one(`select 1 from user_profiles where user_id = $1 and avatar_file_id is not null`, [u.id])).toBeNull();
    expect(await db.one(`select 1 from device_identifiers where device_id = $1`, [d.id])).toBeNull();
    expect(await db.one(`select 1 from audit_logs where action = 'account.deleted' and subject_id = $1`, [u.id])).not.toBeNull();
  });
});

describe("first administrator", () => {
  it("is not granted once anyone is staff", async () => {
    await staff("auditor");
    const email = newEmail("late"); process.env.FIRST_ADMIN_EMAIL = email.toUpperCase();
    try {
      await acc.signUp({ email, password: PASSWORD, fullName: "Late Test" }, meta());
      const u = await userFromToken(await acc.verifyEmail(email, await codeFor(email), meta()));
      expect(u!.staff).toBeFalsy();
    } finally { delete process.env.FIRST_ADMIN_EMAIL; }
  });
});

describe("staff second factor", () => {
  it("accepts each code once", async () => {
    const { totp } = await import("@/lib/crypto");
    const u = await staff("verifier");
    const me = { ...u, staff: { role: "verifier" as const, mfaReady: false, mfaEnrolled: false } };
    const { secret } = await acc.startStaffTotp(me);
    const code = totp(secret, Math.floor(Date.now() / 30_000));
    await acc.checkStaffTotp(me, code);
    await refuses(acc.checkStaffTotp(me, code), "bad_code");
  });
});
