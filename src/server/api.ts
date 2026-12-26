// The whole API surface, with the access rule for every endpoint beside it.
import { z } from "zod";
import * as acc from "./accounts";
import * as adm from "./admin";
import * as con from "./contact";
import * as dev from "./devices";
import { setProfilePhoto } from "./files";
import * as own from "./ownership";
import * as pub from "./public";
import * as rep from "./reports";
import { identifierProblem, parseReference } from "@/lib/identifiers";
import { env } from "@/lib/env";
import { db } from "./db";
import { bad } from "./errors";
import type { Permission } from "./permissions";
import { clearPendingCookie, clearSessionCookie, deviceCookie, pendingCookie, setDeviceCookie, setPendingCookie, setSessionCookie, type User } from "./session";

type Access = "public" | "user" | { staff: Permission } | "staff-mfa";
type Ctx<B, U> = { user: U; body: B; p: Record<string, string>; ip: string; userAgent: string | null; query: URLSearchParams };
export type Endpoint = { access: Access; body: z.ZodType | null; run: (c: Ctx<never, never>) => Promise<unknown> };

const on = <S extends z.ZodType>(access: Exclude<Access, "public">, body: S, run: (c: Ctx<z.infer<S>, User>) => Promise<unknown>): Endpoint => ({ access, body, run: run as never });
const open = <S extends z.ZodType>(body: S, run: (c: Ctx<z.infer<S>, User | null>) => Promise<unknown>): Endpoint => ({ access: "public", body, run: run as never });
const read = (access: Exclude<Access, "public">, run: (c: Ctx<null, User>) => Promise<unknown>): Endpoint => ({ access, body: null, run: run as never });

const none = z.object({}).loose();
const text = (min: number, max: number, msg?: string) => z.string().trim().min(min, msg ?? (min === 1 ? "This is required." : `Write at least ${min} characters.`)).max(max, `Keep this under ${max} characters.`);
const optional = (max: number) => z.string().trim().max(max, `Keep this under ${max} characters.`).nullish().transform((v) => v || undefined);
const email = z.string().trim().toLowerCase().max(254).pipe(z.email("Enter a valid email address."));
const password = z.string().min(10, "Use at least 10 characters.").max(200)
  .refine((v) => new Set(v).size >= 5 && !/^(password|qwerty|1234567890|iloveyou|identra)/i.test(v), "That password is too easy to guess.");
const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Choose a date.")
  .refine((v) => !Number.isNaN(Date.parse(v)) && new Date(v).toISOString().startsWith(v), "Choose a real date.")
  // One day of slack for people ahead of UTC.
  .refine((v) => Date.parse(v) <= Date.now() + 86_400_000 && v >= "1970-01-01", "The date cannot be in the future.");
const optionalDay = day.nullish().or(z.literal("").transform(() => undefined));
const code = z.string().trim().regex(/^\d{6}$/, "Enter the 6-digit code.");
const reference = z.string().transform((v, c) => parseReference(v) ?? (c.addIssue({ code: "custom", message: "An IDENTRA ID looks like IDT-8K42-M91X." }), z.NEVER));
const identifier = z.object({ kind: z.enum(["imei", "serial", "manufacturer_id", "other"]), value: z.string().max(80), label: optional(40) })
  .superRefine((v, c) => { const m = identifierProblem(v.kind, v.value); if (m) c.addIssue({ code: "custom", path: ["value"], message: m }); });
const files = z.array(z.uuid()).max(12, "Attach up to 12 files.");
const evidence = z.array(z.object({ fileId: z.uuid(), kind: z.enum(["receipt", "invoice", "warranty", "other"]) })).max(10, "Attach up to 10 documents.");
const note = z.string().trim().max(2000).default("");
const meta = (c: { ip: string; userAgent: string | null }) => ({ ip: c.ip, userAgent: c.userAgent });
const browser = async (c: { ip: string; userAgent: string | null }) => ({ ...meta(c), device: await deviceCookie() });
async function letIn(r: acc.SignedIn) { await setSessionCookie(r.token); await setDeviceCookie(r.device); await clearPendingCookie(); }
const staff = (p: Permission) => ({ staff: p });

export const endpoints: Record<string, Endpoint> = {
  // accounts
  "POST auth/signup": open(z.object({ email, password, fullName: text(1, 120) }), async (c) => { await acc.signUp(c.body, meta(c)); }),
  "POST auth/resend": open(z.object({ email }), (c) => acc.resendCode(c.body.email, meta(c))),
  "POST auth/verify-email": open(z.object({ email, code }), async (c) => letIn(await acc.verifyEmail(c.body.email, c.body.code, await browser(c)))),
  // Native clients keep the device token and the challenge themselves. Browsers get both as cookies that scripts cannot read.
  "POST auth/signin": open(z.object({ email, password: z.string().min(1, "Enter your password.").max(200), native: z.boolean().optional(), device: z.string().max(100).optional() }), async (c) => {
    const r = await acc.signIn(c.body.email, c.body.password, c.body.native ? { ...meta(c), device: c.body.device } : await browser(c));
    if ("needsVerification" in r || c.body.native) return r;
    if ("needsCode" in r) { await setPendingCookie(r.challenge); return { needsCode: true }; }
    await letIn(r);
  }),
  "POST auth/signin-code": open(z.object({ code, native: z.boolean().optional(), challenge: z.string().max(100).optional(), device: z.string().max(100).optional() }), async (c) => {
    if (c.body.native) return acc.finishSignIn(c.body.challenge ?? null, c.body.code, { ...meta(c), device: c.body.device });
    await letIn(await acc.finishSignIn(await pendingCookie(), c.body.code, await browser(c)));
  }),
  "POST auth/signin-resend": open(z.object({ challenge: z.string().max(100).optional() }), async (c) => {
    const waiting = await pendingCookie(), challenge = c.body.challenge ?? waiting;
    await acc.resendSignInCode(challenge);
    if (challenge && challenge === waiting) await setPendingCookie(challenge);
  }),
  "POST auth/forgot": open(z.object({ email }), (c) => acc.forgotPassword(c.body.email, meta(c))),
  "POST auth/reset": open(z.object({ token: z.string().min(20).max(100), password }), async (c) => { await setDeviceCookie(await acc.resetPassword(c.body.token, c.body.password, await browser(c))); }),
  "POST auth/signout": on("user", none, async (c) => { await acc.revokeSession(c.user, c.user.sessionId); await clearSessionCookie(); }),

  "GET me": read("user", async ({ user: u }) => ({ id: u.id, email: u.email, fullName: u.fullName, theme: u.theme, country: u.country, phoneVerified: u.phoneVerified, photoId: u.photoId })),
  "PATCH me": on("user", z.object({ fullName: text(1, 120).optional(), country: z.string().trim().max(80).nullish(), theme: z.enum(["light", "dark", "system"]).optional(), onboarded: z.boolean().optional() }), (c) => acc.updateProfile(c.user, c.body)),
  "PUT me/photo": on("user", z.object({ fileId: z.uuid().nullable() }), (c) => setProfilePhoto(c.user, c.body.fileId)),
  "POST me/password": on("user", z.object({ current: z.string().min(1).max(200), next: password }), (c) => acc.changePassword(c.user, c.body.current, c.body.next)),
  "POST me/phone": on("user", z.object({ phone: z.string().transform((v) => v.replace(/[\s()-]/g, "")).pipe(z.string().regex(/^\+[1-9]\d{7,14}$/, "Include the country code, for example +234 801 234 5678.")) }), (c) => acc.startPhone(c.user, c.body.phone)),
  "POST me/phone/verify": on("user", z.object({ code }), (c) => acc.verifyPhone(c.user, c.body.code)),
  "DELETE me/sessions/:id": on("user", none, (c) => acc.revokeSession(c.user, c.p.id)),
  "POST me/sessions/revoke-others": on("user", none, (c) => acc.revokeOthers(c.user)),
  "POST me/deletion": on("user", z.object({ password: z.string().min(1).max(200) }), (c) => acc.requestDeletion(c.user, c.body.password)),
  "DELETE me/deletion": on("user", none, (c) => acc.cancelDeletion(c.user)),

  // public checks. Numbers travel in the body so they never reach URLs or access logs.
  "POST check": open(z.object({ method: z.enum(["reference", "imei", "serial", "manufacturer_id", "other"]), value: z.string().trim().min(1, "Enter a number or an IDENTRA ID.").max(200) }), async ({ body: b, ip }) => {
    if (b.method === "reference") return pub.checkReference(b.value, ip);
    const problem = identifierProblem(b.method, b.value);
    if (problem) throw bad(problem, "bad_identifier", { field: "value" });
    return pub.checkIdentifier(b.method, b.value, ip);
  }),

  // devices
  "GET devices": read("user", (c) => dev.listDevices(c.user.id)),
  "POST devices": on("user", z.object({
    requestId: z.uuid(), category: z.string().max(40), brand: text(1, 60, "Enter the brand."), model: text(1, 80, "Enter the model."), name: optional(80), colour: optional(40), purchaseDate: optionalDay,
    details: optional(2000), marks: optional(2000), identification: z.enum(["manufacturer", "alternative"]), identifiers: z.array(identifier).max(6), photoIds: files, evidence,
  }), (c) => dev.registerDevice(c.user, c.body)),
  "GET devices/:id": read("user", (c) => dev.deviceDetail(c.user, c.p.id)),
  "PATCH devices/:id": on("user", z.object({ name: text(1, 80), colour: optional(40), purchaseDate: optionalDay, details: optional(2000), marks: optional(2000) }), (c) => dev.updateDevice(c.user, c.p.id, c.body)),
  "DELETE devices/:id": on("user", none, (c) => dev.removeDevice(c.user, c.p.id)),
  "POST devices/:id/identifiers": on("user", identifier, (c) => dev.addIdentifier(c.user, c.p.id, c.body)),
  "POST devices/:id/identifiers/:sub/reveal": on("user", none, (c) => dev.revealIdentifier(c.user, c.p.id, c.p.sub)),
  "POST devices/:id/files": on("user", z.object({ photoIds: files.default([]), evidence: evidence.default([]) }), (c) => dev.addDeviceFiles(c.user, c.p.id, c.body)),
  "POST devices/:id/verification": on("user", z.object({ method: z.enum(["receipt", "dealer", "other"]), statement: optional(2000), dealerId: z.uuid().optional(), evidence: evidence.default([]), reuse: z.array(z.uuid()).max(20).default([]) }), (c) => own.submitVerification(c.user, c.p.id, c.body)),
  "POST devices/:id/transfer": on("user", z.object({ email, note: optional(500), password: z.string().min(1, "Enter your password.").max(200) }), (c) => own.startTransfer(c.user, c.p.id, c.body)),
  "PUT draft": on("user", z.object({ step: z.number().int().min(1).max(6), data: z.record(z.string(), z.unknown()) }), async (c) => {
    if (JSON.stringify(c.body.data).length > 20_000) throw bad("That draft is too large.");
    await dev.saveDraft(c.user, c.body.step, c.body.data);
  }),
  "DELETE draft": on("user", none, (c) => dev.clearDraft(c.user)),

  // verification
  "POST verifications/:id/evidence": on("user", z.object({ note: optional(1000), evidence: evidence.default([]) }), (c) => own.addToVerification(c.user, c.p.id, c.body)),
  "POST verifications/:id/withdraw": on("user", none, (c) => own.withdrawVerification(c.user, c.p.id)),
  "POST appeals": on("user", z.object({ verificationId: z.uuid().optional(), reportReference: z.string().max(20).optional(), reason: text(20, 4000) }), (c) => rep.openAppeal(c.user, c.body)),

  // transfers
  "POST transfers/:id/:sub": on("user", none, (c) => {
    if (!["accept", "decline", "cancel"].includes(c.p.sub)) throw bad("Unknown action.");
    return own.answerTransfer(c.user, c.p.id, c.p.sub as "accept");
  }),

  // reports and disputes
  "POST reports": on("user", z.object({ deviceId: z.uuid(), kind: z.enum(["lost", "stolen"]), date: day, location: text(2, 160, "Enter an approximate location."), description: text(10, 4000), policeReference: optional(80), fileIds: files.default([]) }), (c) => rep.createReport(c.user, c.body)),
  "POST reports/:ref/resolve": on("user", z.object({ outcome: z.enum(["recovered", "withdrawn"]), note: optional(500) }), (c) => rep.ownerResolve(c.user, c.p.ref, c.body.outcome, c.body.note)),
  "POST disputes": on("user", z.object({ reference, kind: z.enum(["ownership", "duplicate_identifier", "false_report"]), statement: text(20, 4000), fileIds: files.default([]) }), (c) => rep.openDispute(c.user, c.body)),

  // recovery contact
  "POST contact": on("user", z.object({ reference, reason: z.enum(["found", "offered_for_sale", "other"]), message: text(10, 1000) }), (c) => con.requestContact(c.user, c.body)),
  "GET contact/:id": read("user", (c) => con.getThread(c.user, c.p.id, Number(c.query.get("after")) || 0)),
  "POST contact/:id/messages": on("user", z.object({ body: text(1, 2000) }), (c) => con.sendMessage(c.user, c.p.id, c.body.body)),
  "POST contact/:id/abuse": on("user", z.object({ reason: z.enum(["harassment", "extortion", "scam", "impersonation", "other"]), details: optional(1000) }), (c) => con.reportAbuse(c.user, c.p.id, c.body.reason, c.body.details)),
  "POST contact/:id/answer/:sub": on("user", none, (c) => {
    if (!["accept", "reject", "close"].includes(c.p.sub)) throw bad("Unknown action.");
    return con.answerContact(c.user, c.p.id, c.p.sub as "accept");
  }),

  // notifications
  "GET notifications/unread": read("user", (c) => db.one(`select count(*)::int as n from notifications where user_id = $1 and read_at is null and kind <> 'staff'`, [c.user.id])),
  "POST notifications/read": on("user", z.object({ id: z.number().int().optional() }), (c) => db.one(`update notifications set read_at = now() where user_id = $1 and read_at is null and ($2::bigint is null or id = $2)`, [c.user.id, c.body.id ?? null])),
  "POST push": on("user", z.object({ endpoint: z.url().max(1000).refine((u) => /^https:\/\/([a-z0-9-]+\.)*(googleapis\.com|mozilla\.com|windows\.com|push\.apple\.com)\//.test(u), "This push service is not supported."), keys: z.object({ p256dh: z.string().max(200), auth: z.string().max(100) }) }), (c) => {
    if (!env.vapid) throw bad("Push notifications are not configured.", "unavailable");
    return db.one(`insert into push_subscriptions (user_id, endpoint, p256dh, auth) values ($1,$2,$3,$4) on conflict (endpoint) do update set user_id = $1, p256dh = $3, auth = $4`, [c.user.id, c.body.endpoint, c.body.keys.p256dh, c.body.keys.auth]);
  }),
  "DELETE push": on("user", z.object({ endpoint: z.string().max(1000) }), (c) => db.one(`delete from push_subscriptions where user_id = $1 and endpoint = $2`, [c.user.id, c.body.endpoint])),

  // dealers
  "POST dealers/apply": on("user", z.object({ businessName: text(2, 120), registrationNo: optional(60), city: optional(80) }), (c) => own.applyAsDealer(c.user, c.body)),
  "POST dealers/requests/:id": on("user", z.object({ decision: z.enum(["confirmed", "declined"]), note: optional(500) }), (c) => own.dealerAnswer(c.user, c.p.id, c.body.decision, c.body.note)),

  // staff
  "POST staff/signin": open(z.object({ email, password: z.string().min(1, "Enter your password.").max(200) }), async (c) => {
    const r = await acc.signIn(c.body.email, c.body.password, await browser(c), true);
    if ("needsVerification" in r) return r;
    if ("needsCode" in r) { await setPendingCookie(r.challenge); return { needsCode: true }; }
    await letIn(r);
  }),
  "POST staff/totp/start": on("staff-mfa", none, (c) => acc.startStaffTotp(c.user)),
  "POST staff/totp/check": on("staff-mfa", z.object({ code }), (c) => acc.checkStaffTotp(c.user, c.body.code)),
  ...Object.fromEntries(([["verification", "verifications.decide"], ["report", "reports.decide"], ["dispute", "disputes.decide"], ["appeal", "appeals.decide"]] as const).map(([type, perm]) =>
    [`POST admin/${type}/:id/claim`, on(staff(perm), z.object({ release: z.boolean().default(false) }), (c) => adm.claimCase(c.user, type, c.p.id, c.body.release))])),
  "POST admin/verification/:id/decide": on(staff("verifications.decide"), z.object({ decision: z.enum(["approve", "reject", "more_info"]), note }), (c) => own.decideVerification(c.user, c.p.id, c.body.decision, c.body.note)),
  "POST admin/report/:id/status": on(staff("reports.decide"), z.object({ status: z.enum(["under_review", "confirmed", "closed"]), note }), (c) => rep.staffReportStatus(c.user, c.p.id, c.body.status, c.body.note)),
  "POST admin/dispute/:id/investigate": on(staff("disputes.decide"), none, (c) => rep.investigateDispute(c.user, c.p.id)),
  "POST admin/dispute/:id/resolve": on(staff("disputes.decide"), z.object({ outcome: z.enum(["upheld_current", "reassigned", "report_removed", "inconclusive", "dismissed"]), note }), (c) => rep.resolveDispute(c.user, c.p.id, c.body.outcome, c.body.note)),
  "POST admin/appeal/:id/decide": on(staff("appeals.decide"), z.object({ grant: z.boolean(), note }), (c) => rep.decideAppeal(c.user, c.p.id, c.body.grant, c.body.note)),
  "POST admin/devices/:id/identifiers/:sub/reveal": on(staff("identifiers.reveal"), z.object({ reason: note }), (c) => adm.staffReveal(c.user, c.p.id, c.p.sub, c.body.reason)),
  "POST admin/users/:id/suspend": on(staff("users.manage"), z.object({ suspend: z.boolean(), reason: note }), (c) => adm.suspendUser(c.user, c.p.id, c.body.suspend, c.body.reason)),
  "POST admin/users/:id/delete": on(staff("users.manage"), none, (c) => acc.completeDeletion(c.user, c.p.id)),
  "POST admin/abuse/:id/decide": on(staff("moderation.decide"), z.object({ action: z.enum(["actioned", "dismissed"]), note }), (c) => con.decideAbuse(c.user, c.p.id, c.body.action, c.body.note)),
  "POST admin/dealers/:id": on(staff("dealers.manage"), z.object({ status: z.enum(["authorized", "rejected", "suspended"]) }), (c) => adm.decideDealer(c.user, c.p.id, c.body.status)),
  "POST admin/staff": on(staff("staff.manage"), z.object({ email, role: z.enum(["super_admin", "verifier", "investigator", "support", "auditor"]), active: z.boolean(), resetMfa: z.boolean().optional() }), (c) => adm.setStaff(c.user, c.body)),
  "POST admin/audit/verify": on(staff("audit.view"), none, () => adm.verifyChain()),
};

const compiled = Object.entries(endpoints).map(([k, e]) => {
  const [method, path] = k.split(" ");
  return { method, parts: path.split("/"), e };
});
export function match(method: string, path: string[]) {
  outer: for (const c of compiled) {
    if (c.method !== method || c.parts.length !== path.length) continue;
    const p: Record<string, string> = {};
    for (let i = 0; i < path.length; i++) {
      if (c.parts[i][0] === ":") p[c.parts[i].slice(1)] = path[i];
      else if (c.parts[i] !== path[i]) continue outer;
    }
    return { endpoint: c.e, p };
  }
  return null;
}
