import { describe, expect, it } from "vitest";
import * as adm from "@/server/admin";
import { db } from "@/server/db";
import { deviceDetail } from "@/server/devices";
import { openFile } from "@/server/files";
import * as own from "@/server/ownership";
import { checkReference } from "@/server/public";
import * as rep from "@/server/reports";
import type { User } from "@/server/session";
import { file, meta, PASSWORD, person, refuses, register, staff, status } from "./helpers";

const submit = async (u: User, id: string) => own.submitVerification(u, id, { method: "receipt", evidence: [{ fileId: await file(u), kind: "receipt" }], reuse: [] });
const approve = async (s: User, id: string) => { await adm.claimCase(s, "verification", id); await own.decideVerification(s, id, "approve", ""); };
export const steal = (u: User, deviceId: string, kind: "lost" | "stolen" = "stolen") => rep.createReport(u, { deviceId, kind, date: "2026-01-02", location: "Lagos Island", description: "Taken from my bag on the bus.", fileIds: [] });

describe("ownership verification", () => {
  it("goes from unverified to pending to verified through a human", async () => {
    const u = await person(), s = await staff("verifier"), d = await register(u);
    const v = await submit(u, d.id);
    expect((await status(d.id)).ownership_status).toBe("pending");
    expect((await checkReference(d.reference, meta().ip)).results[0].ownershipStatus).toBe("unverified");
    await refuses(own.decideVerification(s, v.id, "approve", ""), "forbidden"); // not claimed
    await approve(s, v.id);
    expect((await checkReference(d.reference, meta().ip)).results[0]).toMatchObject({ ownershipStatus: "verified", deviceStatus: "no_report" });
    await refuses(own.decideVerification(s, v.id, "reject", "changed my mind"), "conflict");
  });
  it("needs evidence and allows one open request", async () => {
    const u = await person(), d = await register(u);
    await refuses(own.submitVerification(u, d.id, { method: "receipt", evidence: [], reuse: [] }), "evidence_required");
    await submit(u, d.id);
    await refuses(submit(u, d.id), "conflict");
  });
  it("supports asking for more evidence", async () => {
    const u = await person(), s = await staff("verifier"), d = await register(u), v = await submit(u, d.id);
    await adm.claimCase(s, "verification", v.id);
    await own.decideVerification(s, v.id, "more_info", "Please send a clearer photo.");
    await own.addToVerification(u, v.id, { evidence: [{ fileId: await file(u), kind: "receipt" }] });
    await own.decideVerification(s, v.id, "approve", "");
    expect((await status(d.id)).ownership_status).toBe("verified");
  });
  it("sends an appeal to a different reviewer", async () => {
    const u = await person(), a = await staff("verifier"), b = await staff("verifier"), d = await register(u), v = await submit(u, d.id);
    await adm.claimCase(a, "verification", v.id);
    await own.decideVerification(a, v.id, "reject", "The receipt is not readable.");
    expect((await status(d.id)).ownership_status).toBe("rejected");
    const ap = await rep.openAppeal(u, { verificationId: v.id, reason: "The receipt is readable when enlarged." });
    await refuses(rep.openAppeal(u, { verificationId: v.id, reason: "The receipt is readable when enlarged." }), "conflict");
    await refuses(adm.claimCase(a, "appeal", ap.id), "forbidden");
    await adm.claimCase(b, "appeal", ap.id);
    await rep.decideAppeal(b, ap.id, true, "Readable when enlarged.");
    expect((await status(d.id)).ownership_status).toBe("verified");
  });
  it("stops staff from reviewing themselves", async () => {
    const s = await staff("verifier"), d = await register(s), v = await submit(s, d.id);
    await refuses(adm.claimCase(s, "verification", v.id), "forbidden");
  });
  it("treats a dealer's confirmation as evidence, not a decision", async () => {
    const s = await staff("super_admin"), dealer = await person(), u = await person(), d = await register(u);
    await own.applyAsDealer(dealer, { businessName: "Test Phones Ltd" });
    const row = await db.one(`select id from dealers where user_id = $1`, [dealer.id]);
    const ask = () => own.submitVerification(u, d.id, { method: "dealer", dealerId: row.id, evidence: [], reuse: [] });
    await expect(ask()).rejects.toThrow(/authorised dealer/);
    await adm.decideDealer(s, row.id, "authorized");
    const v = await ask();
    await refuses(own.dealerAnswer(await person(), v.id, "confirmed"), "conflict");
    await own.dealerAnswer(dealer, v.id, "confirmed", "Invoice 1182");
    expect((await status(d.id)).ownership_status).toBe("pending");
  });
});

describe("private evidence", () => {
  it("opens only for the owner and the reviewer who claimed the case, and is logged", async () => {
    const u = await person(), d = await register(u), f = await file(u);
    const v = await own.submitVerification(u, d.id, { method: "receipt", evidence: [{ fileId: f, kind: "receipt" }], reuse: [] });
    const verifier = await staff("verifier"), support = await staff("support"), admin = await staff("super_admin");
    expect((await openFile(u, f)).mime).toBe("image/png");
    await refuses(openFile(await person(), f), "not_found");
    await refuses(openFile(support, f), "forbidden");
    await refuses(openFile(admin, f), "forbidden"); // even a super admin has to claim it
    await refuses(openFile(verifier, f), "forbidden");
    await adm.claimCase(verifier, "verification", v.id);
    await openFile(verifier, f);
    await refuses(openFile({ ...verifier, staff: { ...verifier.staff!, mfaReady: false } }, f), "forbidden");
    expect(await db.one(`select data from audit_logs where action = 'evidence.viewed' and subject_id = $1 and actor_id = $2`, [f, verifier.id])).toMatchObject({ data: { caseId: v.id } });
  });
  it("is encrypted on disk", async () => {
    const { readFile } = await import("node:fs/promises");
    const u = await person(), f = await file(u);
    const k = await db.one(`select storage_key from files where id = $1`, [f]);
    const raw = await readFile(`.data/test-files/${k.storage_key}`);
    expect(raw.includes(Buffer.from("PNG"))).toBe(false);
  });
});

describe("transfers", () => {
  const start = (a: User, id: string, b: User) => own.startTransfer(a, id, { email: b.email, password: PASSWORD });
  it("moves the device, carries verification and keeps history private", async () => {
    const a = await person("Alice"), b = await person("Bob"), s = await staff("verifier");
    const d = await register(a, { name: "Alice's phone", details: "private note" });
    await approve(s, (await submit(a, d.id)).id);
    await refuses(own.startTransfer(a, d.id, { email: b.email, password: "wrong" }), "bad_password");
    const x = await start(a, d.id, b);
    await refuses(start(a, d.id, b), "conflict");
    await refuses(own.answerTransfer(await person(), x.id, "accept"), "not_found");
    await refuses(own.answerTransfer(a, x.id, "accept"), "not_found");
    await own.answerTransfer(b, x.id, "accept");
    expect(await status(d.id)).toEqual({ device_status: "clear", ownership_status: "verified", current_owner_id: b.id });
    await refuses(deviceDetail(a, d.id), "not_found");
    const seen = JSON.stringify(await deviceDetail(b, d.id));
    expect(seen).not.toMatch(/Alice|private note/);
    expect(seen).toContain("previous owner");
    const owners = await db.many(`select user_id, ended_at from ownership_records where device_id = $1 order by started_at`, [d.id]);
    expect(owners.map((o) => [o.user_id, !!o.ended_at])).toEqual([[a.id, true], [b.id, false]]);
    for (const u of [a, b]) expect(await db.one(`select 1 from notifications where user_id = $1 and title = 'Transfer complete'`, [u.id])).not.toBeNull();
  });
  it("does not verify the new owner of an unverified device", async () => {
    const a = await person(), b = await person(), d = await register(a);
    await own.answerTransfer(b, (await start(a, d.id, b)).id, "accept");
    expect((await status(d.id)).ownership_status).toBe("unverified");
  });
  it("is blocked by an active report, and a report cancels one in flight", async () => {
    const a = await person(), b = await person(), d = await register(a);
    const x = await start(a, d.id, b);
    await steal(a, d.id);
    await refuses(own.answerTransfer(b, x.id, "accept"), "conflict");
    await refuses(start(a, d.id, b), "active_report");
    // The database refuses too, whatever the application does.
    await expect(db.one(`insert into ownership_transfers (device_id, from_user_id, to_email) values ($1,$2,$3)`, [d.id, a.id, b.email])).rejects.toThrow(/active report/);
  });
  it("is blocked by an open dispute", async () => {
    const a = await person(), b = await person(), d = await register(a);
    await rep.openDispute(b, { reference: d.reference, kind: "ownership", statement: "I bought this new in 2024 and have the box.", fileIds: [] });
    await refuses(start(a, d.id, b), "open_dispute");
  });
  it("completes once when accepted twice at the same moment", async () => {
    const a = await person(), b = await person(), d = await register(a), x = await start(a, d.id, b);
    const r = await Promise.allSettled([1, 2, 3].map(() => own.answerTransfer(b, x.id, "accept")));
    expect(r.filter((y) => y.status === "fulfilled")).toHaveLength(1);
    expect((await db.one(`select count(*)::int as n from ownership_records where device_id = $1`, [d.id])).n).toBe(2);
  });
  it("never leaves a report and a transfer both in force", async () => {
    for (let i = 0; i < 5; i++) {
      const a = await person(), b = await person(), d = await register(a), x = await start(a, d.id, b);
      await Promise.allSettled([own.answerTransfer(b, x.id, "accept"), steal(a, d.id)]);
      const r = await db.one(`select (select count(*)::int from device_reports where device_id = $1 and status = 'submitted') as reports, (select current_owner_id = $2 from devices where id = $1) as moved`, [d.id, b.id]);
      expect(r.reports === 1 && r.moved).toBe(false);
    }
  });
});
