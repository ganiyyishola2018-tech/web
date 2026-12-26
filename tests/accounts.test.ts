import { describe, expect, it } from "vitest";
import * as acc from "@/server/accounts";
import * as adm from "@/server/admin";
import { db } from "@/server/db";
import { registerDevice } from "@/server/devices";
import { openFile, setProfilePhoto, sweepOrphans, upload } from "@/server/files";
import { userFromToken } from "@/server/session";
import { codeFor, file, lastMail, meta, newEmail, PASSWORD, person, phone, refuses, register, staff } from "./helpers";

/** The right password on a phone never seen before. */
const start = async (email: string) => (await acc.signIn(email, PASSWORD, meta()) as { challenge: string }).challenge;
const fresh = async (email: string) => acc.finishSignIn(await start(email), await codeFor(email), meta());

describe("accounts", () => {
  it("requires a confirmed email before signing in", async () => {
    const email = newEmail(), m = meta();
    await acc.signUp({ email, password: PASSWORD, fullName: "Ada" }, m);
    expect(await acc.signIn(email, PASSWORD, m)).toEqual({ needsVerification: true });
    await refuses(acc.verifyEmail(email, "000000", m), "bad_code");
    const { token, device } = await acc.verifyEmail(email, await codeFor(email), m);
    expect(await userFromToken(token)).toMatchObject({ email, fullName: "Ada", staff: null });
    expect(await acc.signIn(email, PASSWORD, { ...m, device })).toMatchObject({ device, token: expect.any(String) }); // the phone it was confirmed on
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
    expect(await acc.signIn(u.email, PASSWORD, meta())).toHaveProperty("needsCode", true);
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
    const device = await acc.resetPassword(token, "brand new secret 7", meta());
    await refuses(acc.resetPassword(token, "brand new secret 8", meta()), "bad_token");
    expect((await db.one(`select count(*)::int as n from sessions where user_id = $1`, [u.id])).n).toBe(0);
    expect(await acc.signIn(u.email, "brand new secret 7", { ...meta(), device })).toHaveProperty("token"); // the link proved this browser
  });
  it("throttles repeated sign-in attempts", async () => {
    const email = newEmail();
    for (let i = 0; i < 10; i++) await refuses(acc.signIn(email, "x", meta()), "bad_credentials");
    await refuses(acc.signIn(email, "x", meta()), "rate_limited");
  });
  it("suspends an account immediately", async () => {
    const s = await staff("support"), u = await person();
    const r = await fresh(u.email);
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
      const u = await userFromToken((await acc.verifyEmail(email, await codeFor(email), meta())).token);
      expect(u!.staff).toBeFalsy();
    } finally { delete process.env.FIRST_ADMIN_EMAIL; }
  });
});

describe("signing in on a new phone", () => {
  it("asks for an emailed code once, then remembers the phone", async () => {
    const u = await person(), m = meta(), r = await acc.signIn(u.email, PASSWORD, m);
    expect(r).toEqual({ needsCode: true, challenge: expect.any(String) });
    const { challenge } = r as { challenge: string };
    expect((await lastMail(u.email))!.subject).toBe("Your IDENTRA sign-in code");
    expect(await acc.pendingSignIn(challenge)).toBe(u.email);
    const code = await codeFor(u.email), wrong = code === "111111" ? "222222" : "111111";
    await refuses(acc.finishSignIn(challenge, wrong, m), "bad_code");
    const inside = await acc.finishSignIn(challenge, code, m);
    expect(await userFromToken(inside.token)).toMatchObject({ email: u.email });
    expect(await acc.signIn(u.email, PASSWORD, { ...m, device: inside.device })).toMatchObject({ device: inside.device });
    expect(await db.one(`select 1 from notifications where user_id = $1 and title = 'New phone or browser signed in'`, [u.id])).not.toBeNull();
    await refuses(acc.finishSignIn(challenge, code, m), "sign_in_expired");
  });
  it("sends no code when the password is wrong, and trusts neither made-up nor other people's phones", async () => {
    const u = await person(), other = await person();
    await refuses(acc.signIn(u.email, "nope nope nope", meta()), "bad_credentials");
    expect((await lastMail(u.email))!.subject).not.toMatch(/sign-in code/);
    const theirs = (await fresh(other.email)).device;
    for (const device of ["x", "A".repeat(43), theirs]) expect(await acc.signIn(u.email, PASSWORD, { ...meta(), device })).toHaveProperty("needsCode");
  });
  it("only accepts a code on the browser that asked for it", async () => {
    const u = await person(), a = await start(u.email), codeA = await codeFor(u.email), b = await start(u.email), codeB = await codeFor(u.email);
    if (codeA !== codeB) await refuses(acc.finishSignIn(a, codeB, meta()), "bad_code");
    await refuses(acc.finishSignIn(null, codeB, meta()), "sign_in_expired");
    await refuses(acc.finishSignIn("made-up", codeB, meta()), "sign_in_expired");
    expect(await acc.finishSignIn(a, codeA, meta())).toHaveProperty("token"); // someone else's attempt does not spoil mine
    expect(await acc.finishSignIn(b, codeB, meta())).toHaveProperty("token");
  });
  it("replaces the code when another is asked for, and locks after five wrong guesses", async () => {
    const u = await person(), c = await start(u.email), first = await codeFor(u.email);
    await acc.resendSignInCode(c);
    const second = await codeFor(u.email), wrong = ["111111", "222222", "333333"].find((x) => x !== first && x !== second)!;
    if (first !== second) await refuses(acc.finishSignIn(c, first, meta()), "bad_code");
    for (let i = 0; i < 5; i++) await refuses(acc.finishSignIn(c, wrong, meta()), "bad_code");
    await refuses(acc.finishSignIn(c, second, meta()), "bad_code");
  });
  it("caps guesses across codes", async () => {
    const u = await person();
    let last = "";
    for (let i = 0; i < 5 && last !== "rate_limited"; i++) {
      const c = await start(u.email), wrong = (await codeFor(u.email)) === "111111" ? "222222" : "111111";
      for (let j = 0; j < 4; j++) last = await acc.finishSignIn(c, wrong, meta()).then(() => "", (e) => e.code);
    }
    expect(last).toBe("rate_limited");
  });
  it("expires codes, and drops half-finished sign-ins when the password changes or the account is suspended", async () => {
    const u = await person(), old = await start(u.email), code = await codeFor(u.email);
    await db.one(`update auth_tokens set expires_at = now() - interval '1 second' where user_id = $1`, [u.id]);
    await refuses(acc.finishSignIn(old, code, meta()), "sign_in_expired");
    await refuses(acc.resendSignInCode(old), "sign_in_expired");
    const c = await start(u.email), next = await codeFor(u.email);
    await acc.changePassword(u, PASSWORD, "brand new secret 7");
    await refuses(acc.finishSignIn(c, next, meta()), "sign_in_expired");
    const v = await person(), d = await start(v.email), vcode = await codeFor(v.email);
    await adm.suspendUser(await staff("support"), v.id, true, "fraudulent reports");
    await refuses(acc.finishSignIn(d, vcode, meta()), "sign_in_expired");
  });
  it("forgets a phone when it is signed out from somewhere else, but not when it signs itself out", async () => {
    const u = await person(), away = await fresh(u.email), them = (await userFromToken(away.token))!, back = (d: string) => acc.signIn(u.email, PASSWORD, { ...meta(), device: d });
    await acc.revokeSession(them, them.sessionId);
    const again = await back(away.device) as { token: string };
    expect(again).toHaveProperty("token");
    await acc.revokeSession(u, (await userFromToken(again.token))!.sessionId);
    expect(await back(away.device)).toHaveProperty("needsCode");
    const third = await fresh(u.email);
    await acc.revokeOthers(u);
    expect(await userFromToken(third.token)).toBeNull();
    expect(await back(third.device)).toHaveProperty("needsCode");
    expect(await db.one(`select 1 from known_devices where user_id = $1`, [u.id])).not.toBeNull(); // the one in use
  });
  it("guards the staff door as well", async () => {
    const s = await staff("auditor");
    expect(await acc.signIn(s.email, PASSWORD, meta(), true)).toHaveProperty("needsCode");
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
