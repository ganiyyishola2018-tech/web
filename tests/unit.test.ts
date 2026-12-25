import { describe, expect, it, vi } from "vitest";
import { decrypt, encrypt, hashPassword, matchTotp, newReference, totp, verifyPassword } from "@/lib/crypto";
import { identifierProblem, luhnValid, normalizeBrand, parseReference } from "@/lib/identifiers";
import { match } from "@/server/api";
import { sniff } from "@/server/files";
import { can } from "@/server/permissions";
import { clientIp } from "@/server/ratelimit";

describe("identifiers", () => {
  it("validates IMEIs with the Luhn check", () => {
    expect(luhnValid("490154203237518")).toBe(true);
    expect(identifierProblem("imei", "49-015420-323751-8")).toBeNull();
    expect(identifierProblem("imei", "490154203237519")).toMatch(/not a valid IMEI/);
    expect(identifierProblem("imei", "4901542032375")).toMatch(/15 digits/);
    expect(identifierProblem("imei", "4901542032375181")).toMatch(/IMEISV/);
    expect(identifierProblem("imei", "000000000000000")).not.toBeNull();
  });
  it("refuses placeholder serials", () => {
    expect(identifierProblem("serial", "To be filled by O.E.M")).toMatch(/placeholder/);
    expect(identifierProblem("serial", "0000000")).toMatch(/placeholder/);
    expect(identifierProblem("serial", "C02XK1ABJHD2")).toBeNull();
  });
  it("reads references however they are typed, and from QR links", () => {
    expect(parseReference("idt 8k42 m91x")).toBe("IDT-8K42-M91X");
    expect(parseReference("IDT-8K42-M9IX")).toBe("IDT-8K42-M91X");
    expect(parseReference("https://identra.example/v/IDT-8K42-M91X?x=1")).toBe("IDT-8K42-M91X");
    expect(parseReference("hello")).toBeNull();
    for (let i = 0; i < 200; i++) { const r = newReference("IDT"); expect(parseReference(r)).toBe(r); }
  });
  it("treats brand spellings alike", () => expect(normalizeBrand("Apple Inc.")).toBe(normalizeBrand("apple")));
});

describe("cryptography", () => {
  it("round-trips and binds ciphertext to its context", () => {
    const c = encrypt("490154203237518", "a");
    expect(c).not.toContain("4901");
    expect(decrypt(c, "a")).toBe("490154203237518");
    expect(() => decrypt(c, "b")).toThrow();
  });
  it("hashes passwords", async () => {
    const h = await hashPassword("one two three");
    expect(await verifyPassword("one two three", h)).toBe(true);
    expect(await verifyPassword("one two four", h)).toBe(false);
  });
  it("matches the RFC 6238 test vector", () => {
    const secret = "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ";
    expect(totp(secret, 1)).toBe("287082");
    expect(matchTotp(secret, "287082", 59_000)).toBe(1);
    expect(matchTotp(secret, "287082", 59_000 + 300_000)).toBeNull();
  });
});

describe("edges", () => {
  it("identifies files by content", () => {
    expect(sniff(Buffer.from("%PDF-1.7 x"))).toBe("application/pdf");
    expect(sniff(Buffer.from("<svg onload=alert(1)>"))).toBeNull();
    expect(sniff(Buffer.from("<html>"))).toBeNull();
  });
  it("ignores forged proxy headers", () => {
    expect(clientIp(new Headers({ "x-forwarded-for": "1.1.1.1, 203.0.113.9" }))).toBe("203.0.113.9");
  });
  it("routes API paths and refuses unknown ones", () => {
    expect(match("POST", ["devices"])?.endpoint.access).toBe("user");
    expect(match("PATCH", ["devices", "abc"])?.p).toEqual({ id: "abc" });
    expect(match("GET", ["devices", "a", "b"])).toBeNull();
    for (const path of ["admin/verification/1/decide", "admin/users/1/suspend", "admin/staff"])
      expect(match("POST", path.split("/"))?.endpoint.access).toHaveProperty("staff");
  });
  it("limits what each staff role can do", () => {
    expect(can("support", "evidence.view")).toBe(false);
    expect(can("auditor", "evidence.view")).toBe(false);
    expect(can("verifier", "disputes.decide")).toBe(false);
    expect(can("investigator", "staff.manage")).toBe(false);
  });
});

describe("local-only switches", () => {
  it("are ignored on a public address", async () => {
    const { env } = await import("@/lib/env"), was = process.env.APP_URL;
    process.env.DEV_INBOX = "1";
    for (const [url, on] of [["http://localhost:3000", true], ["https://identra.example", false], ["http://localhost.evil.example", false], ["https://localhost", false]] as const) { process.env.APP_URL = url; expect(env.devInbox).toBe(on); }
    process.env.APP_URL = was;
  });
});

describe("hosting settings", () => {
  it("builds the mail address from a Resend key, and prefers SMTP_URL", async () => {
    const { env } = await import("@/lib/env");
    vi.stubEnv("SMTP_URL", ""); vi.stubEnv("RESEND_API_KEY", " re_a/b ");
    expect(env.smtpUrl).toBe("smtps://resend:re_a%2Fb@smtp.resend.com:2465");
    vi.stubEnv("SMTP_URL", "smtp://x"); expect(env.smtpUrl).toBe("smtp://x");
    vi.stubEnv("APP_URL", ""); vi.stubEnv("RENDER_EXTERNAL_URL", "https://identra.onrender.com"); expect(env.appUrl).toBe("https://identra.onrender.com");
    vi.unstubAllEnvs();
  });
  it("keeps files encrypted in the database, and refuses an unknown driver", async () => {
    vi.resetModules(); vi.stubEnv("STORAGE_DRIVER", "database");
    const { putFile, getFile, deleteFile } = await import("@/server/storage"), { db } = await import("@/server/db");
    const key = `test/${crypto.randomUUID()}`, plain = Buffer.from("a readable receipt");
    await putFile(key, plain); expect(await getFile(key)).toEqual(plain);
    expect((await db.one(`select data from stored_objects where key = $1`, [key])).data.includes(plain)).toBe(false);
    await deleteFile(key); await expect(getFile(key)).rejects.toThrow("not found");
    vi.resetModules(); vi.stubEnv("STORAGE_DRIVER", "floppy");
    const bad = await import("@/server/storage"); expect(() => bad.putFile(key, plain)).toThrow(/STORAGE_DRIVER/);
    vi.unstubAllEnvs();
  });
});
