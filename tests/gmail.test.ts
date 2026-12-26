import { readFileSync } from "node:fs";
import vm from "node:vm";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { db, tx } from "@/server/db";
import { flushOutbox, sendMail } from "@/server/notify";
import { newEmail } from "./helpers";

// Its own mail queue, so it neither sends nor removes what the other test files are waiting for.
vi.hoisted(() => { const u = new URL(process.env.DATABASE_URL!); u.searchParams.set("options", "-c search_path=gmail_test,public"); process.env.DATABASE_URL = u.href; });
beforeAll(async () => {
  await db.one(`drop schema if exists gmail_test cascade`); await db.one(`create schema gmail_test`);
  await db.one(`create table gmail_test.outbox (like public.outbox including all)`);
  expect((await db.one(`select 'outbox'::regclass::oid = 'gmail_test.outbox'::regclass::oid as own`))!.own).toBe(true);
});

// Runs the real script against stand-ins for Google's services, and joins it to the app through fetch.
const URL_ = "https://script.google.com/macros/s/AKfy_test-1/exec";
function google(quota = 100) {
  const props = new Map<string, string>(), cache = new Map<string, string>(), logs: string[] = [], sent: { to: string; subject: string; body: string; htmlBody: string; name: string }[] = [];
  const world = vm.createContext({
    PropertiesService: { getScriptProperties: () => ({ getProperty: (k: string) => props.get(k) ?? null, setProperty: (k: string, v: string) => props.set(k, v) }) },
    CacheService: { getScriptCache: () => ({ get: (k: string) => cache.get(k) ?? null, put: (k: string, v: string) => cache.set(k, v) }) },
    LockService: { getScriptLock: () => ({ tryLock: () => true, releaseLock: () => {} }) },
    Utilities: { getUuid: () => crypto.randomUUID() }, Logger: { log: (s: string) => logs.push(s) },
    MailApp: { getRemainingDailyQuota: () => quota - sent.length, sendEmail: (m: (typeof sent)[number]) => sent.push(m) },
    ContentService: { MimeType: { JSON: "json" }, createTextOutput: (text: string) => ({ text, setMimeType() { return this; } }) },
  });
  vm.runInContext(readFileSync("scripts/gmail-sender.gs", "utf8"), world);
  const run = (name: string, arg?: unknown) => (world as Record<string, (a?: unknown) => { text: string }>)[name](arg);
  run("setup");
  return { sent, logs, run, key: props.get("KEY")!, post: (contents: string) => JSON.parse(run("doPost", { postData: { contents } }).text).result as string };
}
let g: ReturnType<typeof google>, errors: ReturnType<typeof vi.spyOn>;
const use = (o: { url?: string; key?: string } = {}) => { vi.stubEnv("GMAIL_SCRIPT_URL", ` ${o.url ?? URL_} `); vi.stubEnv("GMAIL_SCRIPT_KEY", o.key ?? g.key); };
const queue = (to: string, until?: number) => tx((t) => sendMail(t, null, { to, subject: "Your code", text: "Enter it:\n\n123456", until }));
const again = () => db.one(`update outbox set next_attempt_at = now() where sent_at is null`);
const last = () => db.one(`select sent_at, last_error from outbox order by id desc limit 1`);
beforeEach(async () => {
  await db.one(`delete from gmail_test.outbox`); g = google(); use();
  vi.stubGlobal("fetch", vi.fn(async (_: string, init: RequestInit) => Response.json({ result: g.post(init.body as string) })));
  errors = vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); errors.mockRestore(); });

describe("sending from Gmail", () => {
  it("sends through the script, ahead of Resend", async () => {
    vi.stubEnv("RESEND_API_KEY", "re_x");
    const to = newEmail(); await queue(to);
    expect(await flushOutbox()).toBe(1);
    expect(g.sent).toEqual([expect.objectContaining({ to, subject: "Your code", name: "IDENTRA", body: expect.stringContaining("123456"), htmlBody: expect.stringContaining("123456") })]);
    expect((await last())!.sent_at).not.toBeNull();
  });
  it("does not send twice when Google's answer is lost", async () => {
    vi.stubGlobal("fetch", vi.fn(async (_: string, init: RequestInit) => { g.post(init.body as string); throw new Error("timeout"); }));
    await queue(newEmail()); expect(await flushOutbox()).toBe(0);
    vi.stubGlobal("fetch", vi.fn(async (_: string, init: RequestInit) => Response.json({ result: g.post(init.body as string) })));
    await again(); expect(await flushOutbox()).toBe(1);
    expect(g.sent).toHaveLength(1);
  });
  it("says what is wrong, without writing the person's address in the log", async () => {
    const to = newEmail(), why = async () => { await db.one(`delete from gmail_test.outbox`); errors.mockClear(); await queue(to); expect(await flushOutbox()).toBe(0); const r = await last(); expect(r!.sent_at).toBeNull(); expect(errors.mock.calls.flat().join(" ")).not.toContain(to); expect(errors.mock.calls.flat().join(" ")).toContain("email not sent"); return r!.last_error as string; };
    use({ key: "wrong" }); expect(await why()).toMatch(/GMAIL_SCRIPT_KEY/);
    use({ url: "https://script.google.com/macros/s/x/dev" }); expect(await why()).toMatch(/end in \/exec/);
    use({ url: "https://evil.test/script.google.com/exec" }); expect(await why()).toMatch(/script\.google\.com/);
    use(); vi.stubGlobal("fetch", vi.fn(async () => new Response("<html>Sign in</html>"))); expect(await why()).toMatch(/Anyone can access/);
    g = google(0); use(); vi.stubGlobal("fetch", vi.fn(async (_: string, init: RequestInit) => Response.json({ result: g.post(init.body as string) }))); expect(await why()).toMatch(/daily limit/);
  });
  it("does not send a code that has already expired", async () => {
    await queue(newEmail(), Date.now() - 1); expect(await flushOutbox()).toBe(0);
    expect(g.sent).toHaveLength(0); expect((await last())!.sent_at).not.toBeNull();
  });
  it("the script refuses strangers, lists of people and nonsense, and keeps its key when set up again", () => {
    const m = { key: g.key, id: "1", to: "a@example.test", subject: "s", text: "t", html: "h" };
    expect(g.key).toMatch(/^[0-9a-f]{64}$/);
    expect(["", undefined, "x"].map((key) => g.post(JSON.stringify({ ...m, key })))).toEqual(["wrong_key", "wrong_key", "wrong_key"]);
    expect(["a@example.test,b@example.test", "x", ""].map((to) => g.post(JSON.stringify({ ...m, to })))).toEqual(["bad_address", "bad_address", "bad_address"]);
    expect(g.post("not json")).toBe("failed"); expect(g.sent).toHaveLength(0);
    g.run("setup"); expect(g.logs.filter((l) => l.includes(g.key))).toHaveLength(2);
    expect(g.run("doGet").text).not.toContain(g.key);
  });
});
