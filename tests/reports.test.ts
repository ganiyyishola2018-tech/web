import { describe, expect, it } from "vitest";
import * as adm from "@/server/admin";
import * as con from "@/server/contact";
import { db } from "@/server/db";
import { registerDevice, removeDevice } from "@/server/devices";
import { checkReference } from "@/server/public";
import * as rep from "@/server/reports";
import type { User } from "@/server/session";
import { imei, meta, person, phone, refuses, register, staff, status } from "./helpers";

const report = (u: User, deviceId: string, kind: "lost" | "stolen" = "stolen") => rep.createReport(u, { deviceId, kind, date: "2026-01-02", location: "Lagos Island", description: "Taken from my bag on the bus.", fileIds: [] });
const look = async (ref: string) => (await checkReference(ref, meta().ip)).results[0];

describe("lost and stolen reports", () => {
  it("shows a report as user-submitted until staff confirm it", async () => {
    const u = await person(), s = await staff("investigator"), d = await register(u), r = await report(u, d.id);
    expect(r.reference).toMatch(/^RPT-/);
    expect(await look(d.reference)).toMatchObject({ deviceStatus: "reported_stolen", reportBasis: "user_submitted", ownershipStatus: "unverified", contactable: true });
    await adm.claimCase(s, "report", r.id);
    await rep.staffReportStatus(s, r.id, "confirmed", "Matches the police reference.");
    expect(await look(d.reference)).toMatchObject({ deviceStatus: "reported_stolen", reportBasis: "reviewed" });
    await rep.ownerResolve(u, r.reference, "recovered");
    expect((await look(d.reference)).deviceStatus).toBe("recovered");
    const { events, report: kept } = await rep.getReport(u, r.reference);
    expect(events.map((e) => e.status)).toEqual(["submitted", "confirmed", "recovered"]);
    expect(kept.status).toBe("recovered");
  });
  it("only accepts reports from the owner, one at a time", async () => {
    const u = await person(), d = await register(u);
    await refuses(report(await person(), d.id), "not_found");
    await report(u, d.id);
    await refuses(report(u, d.id), "conflict");
    await refuses(removeDevice(u, d.id), "conflict");
  });
  it("lets staff close a false report and the owner appeal", async () => {
    const u = await person(), a = await staff("investigator"), b = await staff("investigator"), d = await register(u), r = await report(u, d.id);
    await adm.claimCase(a, "report", r.id);
    await rep.staffReportStatus(a, r.id, "closed", "Evidence contradicts the claim.");
    expect((await status(d.id)).device_status).toBe("clear");
    const ap = await rep.openAppeal(u, { reportReference: r.reference, reason: "I now have a police report number." });
    await adm.claimCase(b, "appeal", ap.id);
    await rep.decideAppeal(b, ap.id, true, "New evidence supplied.");
    expect((await status(d.id)).device_status).toBe("reported_stolen");
  });
});

describe("disputes", () => {
  const statement = "I bought this phone new in 2024 and still have the box.";
  it("lets the real owner challenge an earlier registration", async () => {
    const thief = await person("Thief"), owner = await person("Owner"), s = await staff("investigator"), n = imei();
    const ids = { identifiers: [{ kind: "imei" as const, value: n }] };
    const d = await register(thief, ids);
    const e = await registerDevice(owner, phone(ids)).catch((x) => x);
    const x = await rep.openDispute(owner, { reference: e.extra.reference, kind: "duplicate_identifier", statement, fileIds: [] });
    expect((await look(d.reference)).ownershipStatus).toBe("unverified"); // a claim alone changes nothing in public
    await adm.claimCase(s, "dispute", x.id);
    await rep.investigateDispute(s, x.id);
    expect(await look(d.reference)).toMatchObject({ deviceStatus: "ownership_disputed", ownershipStatus: "disputed" });
    await rep.resolveDispute(s, x.id, "reassigned", "The claimant's invoice matches the IMEI.");
    expect(await status(d.id)).toEqual({ device_status: "clear", ownership_status: "verified", current_owner_id: owner.id });
  });
  it("restores the record when the current owner is upheld", async () => {
    const a = await person(), b = await person(), s = await staff("investigator"), d = await register(a);
    const x = await rep.openDispute(b, { reference: d.reference, kind: "ownership", statement, fileIds: [] });
    await adm.claimCase(s, "dispute", x.id);
    await refuses(rep.resolveDispute(s, x.id, "upheld_current", "No supporting evidence."), "conflict");
    await rep.investigateDispute(s, x.id);
    await rep.resolveDispute(s, x.id, "upheld_current", "No supporting evidence.");
    expect(await status(d.id)).toEqual({ device_status: "clear", ownership_status: "unverified", current_owner_id: a.id });
  });
  it("puts a contested report under investigation, then removes it", async () => {
    const seller = await person(), buyer = await person(), s = await staff("investigator"), d = await register(seller);
    const r = await report(seller, d.id);
    const x = await rep.openDispute(buyer, { reference: d.reference, kind: "false_report", statement, fileIds: [] });
    await adm.claimCase(s, "dispute", x.id);
    await rep.investigateDispute(s, x.id);
    expect((await look(d.reference)).deviceStatus).toBe("under_investigation");
    await refuses(rep.ownerResolve(seller, r.reference, "withdrawn"), "conflict");
    await rep.resolveDispute(s, x.id, "report_removed", "Sale receipt predates the report.");
    expect((await status(d.id)).device_status).toBe("clear");
  });
});

describe("recovery contact", () => {
  const ask = (u: User, reference: string) => con.requestContact(u, { reference, reason: "found", message: "I found this phone at the station." });
  it("connects finder and owner without exposing either", async () => {
    const owner = await person("Ownername"), finder = await person("Findername"), d = await register(owner);
    await refuses(ask(finder, d.reference), "conflict"); // no active report
    await report(owner, d.id, "lost");
    const c = await ask(finder, d.reference);
    await refuses(ask(finder, d.reference), "conflict");
    await refuses(con.sendMessage(finder, c.id, "hello"), "conflict"); // not accepted yet
    await refuses(con.answerContact(finder, c.id, "accept"), "not_found");
    await con.answerContact(owner, c.id, "accept");
    await con.sendMessage(finder, c.id, "I can leave it at the front desk.");
    await con.sendMessage(owner, c.id, "Thank you!");
    const seen = JSON.stringify([await con.getThread(owner, c.id), await con.getThread(finder, c.id)]);
    for (const s of ["Ownername", "Findername", owner.email, finder.email, owner.id, finder.id]) expect(seen).not.toContain(s);
    await refuses(con.getThread(await person(), c.id), "not_found");
  });
  it("closes a reported conversation and passes it to moderators", async () => {
    const owner = await person(), finder = await person(), s = await staff("support"), d = await register(owner);
    await report(owner, d.id);
    const c = await ask(finder, d.reference);
    await con.answerContact(owner, c.id, "accept");
    await con.sendMessage(finder, c.id, "Pay me or you never see it again.");
    await con.reportAbuse(owner, c.id, "extortion");
    await refuses(con.sendMessage(finder, c.id, "hello?"), "conflict");
    await refuses(ask(finder, d.reference), "conflict");
    const q = (await adm.abuseQueue("open")).find((a) => a.subject_id === finder.id)!;
    expect(q.messages).toHaveLength(1);
    await con.decideAbuse(s, q.id, "actioned", "Extortion attempt.");
  });
});

describe("audit log", () => {
  it("cannot be edited and proves its own integrity", async () => {
    await person();
    await expect(db.one(`update audit_logs set action = 'x' where id = 1`)).rejects.toThrow(/append-only/);
    await expect(db.one(`delete from audit_logs where id = 1`)).rejects.toThrow(/append-only/);
    expect((await adm.verifyChain()).broken).toBeNull();
  });
  it("detects tampering by someone with database access", async () => {
    const { Client } = await import("pg");
    const c = new Client({ connectionString: process.env.DATABASE_URL });
    await c.connect();
    try {
      await c.query("begin; alter table audit_logs disable trigger audit_append_only; update audit_logs set action = 'forged' where id = 2");
      expect(Number((await c.query("select audit_verify() as b")).rows[0].b)).toBe(2);
    } finally { await c.query("rollback"); await c.end(); }
  });
});
