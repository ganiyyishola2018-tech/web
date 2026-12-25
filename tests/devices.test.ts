import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import { db } from "@/server/db";
import * as dev from "@/server/devices";
import { checkIdentifier, checkReference } from "@/server/public";
import { file, imei, meta, person, phone, refuses, register, serial, status } from "./helpers";

describe("registration", () => {
  it("creates an unverified record with a reference, even with a receipt attached", async () => {
    const u = await person(), receipt = await file(u);
    const d = await register(u, { evidence: [{ fileId: receipt, kind: "receipt" }] });
    expect(d.reference).toMatch(/^IDT-[0-9A-Z]{4}-[0-9A-Z]{4}$/);
    expect(await status(d.id)).toEqual({ device_status: "clear", ownership_status: "unverified", current_owner_id: u.id });
  });
  it("supports dual-SIM phones and stores no number in clear text", async () => {
    const u = await person(), a = imei(), b = imei();
    const d = await register(u, { identifiers: [{ kind: "imei", value: a }, { kind: "imei", value: b }, { kind: "serial", value: serial() }] });
    const rows = await db.many(`select id, value_enc, last4, encode(lookup_hash,'hex') as h from device_identifiers where device_id = $1`, [d.id]);
    expect(rows).toHaveLength(3);
    expect(JSON.stringify(rows)).not.toContain(a);
    const first = rows.find((r) => r.last4 === a.slice(-4))!;
    expect((await dev.revealIdentifier(u, d.id, first.id)).value).toBe(a);
    expect((await checkIdentifier("imei", b, meta().ip)).results[0].reference).toBe(d.reference);
    const dump = await db.one(`select string_agg(data::text, '') as t from audit_logs`);
    expect(dump.t).not.toContain(a);
  });
  it("prevents duplicate identifiers across accounts and within one", async () => {
    const a = await person(), b = await person(), n = imei();
    const d = await register(a, { identifiers: [{ kind: "imei", value: n }] });
    await expect(register(b, { identifiers: [{ kind: "imei", value: n.replace(/(\d{6})/, "$1 ") }] })).rejects.toMatchObject({ code: "duplicate_identifier", extra: { reference: d.reference, mine: false } });
    await expect(register(a, { identifiers: [{ kind: "imei", value: n }] })).rejects.toMatchObject({ extra: { mine: true } });
    const other = imei();
    await expect(register(a, { identifiers: [{ kind: "imei", value: other }, { kind: "imei", value: other }] })).rejects.toThrow(/same number twice/);
  });
  it("lets only one of many simultaneous registrations win", async () => {
    const people = await Promise.all(Array.from({ length: 5 }, () => person()));
    const n = imei();
    const r = await Promise.allSettled(people.map((u) => register(u, { identifiers: [{ kind: "imei", value: n }] })));
    expect(r.filter((x) => x.status === "fulfilled")).toHaveLength(1);
    expect((await db.one(`select count(*)::int as n from device_identifiers where lookup_hash = $1`, [dev.lookupHash("imei", n)])).n).toBe(1);
  });
  it("treats a retried request as the same registration", async () => {
    const u = await person(), body = phone({ requestId: randomUUID() });
    const [a, b] = await Promise.all([dev.registerDevice(u, body), dev.registerDevice(u, body)].map((p) => p.catch((e) => e)));
    const c = await dev.registerDevice(u, body);
    expect([a.reference, b.reference].filter(Boolean)).toContain(c.reference);
    expect((await dev.listDevices(u.id))).toHaveLength(1);
  });
  it("allows equal serials from different brands and shows both in a check", async () => {
    const s = serial();
    const a = await register(await person(), { brand: "Canon", identifiers: [{ kind: "serial", value: s }] });
    const b = await register(await person(), { brand: "Sony", identifiers: [{ kind: "serial", value: s }] });
    await refuses(register(await person(), { brand: "CANON Inc", identifiers: [{ kind: "serial", value: s }] }), "duplicate_identifier");
    expect((await checkIdentifier("serial", s, meta().ip)).results.map((r) => r.reference).sort()).toEqual([a.reference, b.reference].sort());
  });
  it("labels items without numbers as alternatively identified", async () => {
    const u = await person();
    const alt = { identification: "alternative" as const, identifiers: [], category: "other", brand: "Handmade", model: "Guitar" };
    await refuses(register(u, { ...alt, marks: "Carved initials on the neck" }), "photo_required");
    await refuses(register(u, { ...alt, photoIds: [await file(u)] }), "marks_required");
    const d = await register(u, { ...alt, photoIds: [await file(u)], marks: "Carved initials on the neck" });
    expect((await checkReference(d.reference, meta().ip)).results[0].identification).toBe("alternative");
  });
  it("refuses other people's files and devices", async () => {
    const a = await person(), b = await person();
    await expect(register(b, { photoIds: [await file(a)] })).rejects.toThrow(/missing/);
    const d = await register(a);
    await refuses(dev.deviceDetail(b, d.id), "not_found");
    await refuses(dev.updateDevice(b, d.id, { name: "mine" }), "not_found");
    await refuses(dev.removeDevice(b, d.id), "not_found");
  });
  it("keeps drafts encrypted and clears them on completion", async () => {
    const u = await person();
    await dev.saveDraft(u, 3, { identifiers: ["490154203237518"] });
    expect((await db.one(`select data_enc from registration_drafts where user_id = $1`, [u.id])).data_enc).not.toContain("4901");
    expect(await dev.loadDraft(u)).toMatchObject({ step: 3, data: { identifiers: ["490154203237518"] } });
    await register(u);
    expect(await dev.loadDraft(u)).toBeNull();
  });
  it("frees the number when a record is retired", async () => {
    const a = await person(), n = imei(), ids = { identifiers: [{ kind: "imei" as const, value: n }] };
    const d = await register(a, ids);
    await dev.removeDevice(a, d.id);
    expect((await checkReference(d.reference, meta().ip)).results[0].retired).toBe(true);
    await register(await person(), ids);
  });
});

describe("public verification", () => {
  it("answers clearly when nothing is found", async () => {
    expect((await checkIdentifier("imei", imei(), meta().ip)).results).toEqual([]);
    await refuses(checkReference("nonsense", meta().ip), "bad_reference");
  });
  it("never exposes the owner, the device nickname or the number", async () => {
    const u = await person("Zebulon"), n = imei();
    const d = await register(u, { name: "Zebulon's secret phone", details: "kept at 4 Private Road", identifiers: [{ kind: "imei", value: n }] });
    const out = JSON.stringify(await checkReference(d.reference, meta().ip));
    for (const s of ["Zebulon", "Private Road", n, u.id, u.email, d.id]) expect(out).not.toContain(s);
  });
  it("limits how fast one visitor can search", async () => {
    const { ip } = meta();
    for (let i = 0; i < 15; i++) await checkIdentifier("imei", imei(), ip);
    await refuses(checkIdentifier("imei", imei(), ip), "rate_limited");
  });
});
