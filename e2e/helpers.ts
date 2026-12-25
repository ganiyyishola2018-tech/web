import { createHmac, randomInt } from "node:crypto";
import { type Browser, expect, type Page } from "@playwright/test";
import { Client } from "pg";
import { DB } from "../playwright.config";

export const PASSWORD = "a short test sentence";
export const RECEIPT = { name: "receipt.png", mimeType: "image/png", buffer: Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64") };
export function imei() {
  const b = `00101${String(randomInt(1e9)).padStart(9, "0")}`;
  const sum = [...b].reduce((s, c, i) => { let n = +c; if (i % 2) { n *= 2; if (n > 9) n -= 9; } return s + n; }, 0);
  return b + ((10 - (sum % 10)) % 10);
}
export async function sql(q: string, v: unknown[] = []) { const c = new Client({ connectionString: DB }); await c.connect(); try { return (await c.query(q, v)).rows; } finally { await c.end(); } }
/** Reads the newest code sent to an address, the way a person would read their email. */
export async function codeFor(page: Page, email: string) {
  const html = await (await page.request.get("/dev/inbox")).text();
  const after = html.slice(html.indexOf(email));
  return after.replace(/<[^>]+>/g, " ").match(/(?<!\d)\d{6}(?!\d)/)![0];
}
let n = 0;
export const newEmail = (who: string) => `${who}.${Date.now()}.${process.pid}.${n++}@example.test`;
/** A signed-in person in their own browser context. */
export async function person(browser: Browser, name: string, viewport?: { width: number; height: number }) {
  const ctx = await browser.newContext(viewport ? { viewport, isMobile: false } : {}), page = await ctx.newPage(), email = newEmail(name.toLowerCase());
  const post = async (path: string, data: object) => { const r = await page.request.post(`/api/v1/${path}`, { data, headers: { origin: "http://localhost:3100" } }); expect(r.ok(), await r.text()).toBe(true); return r.json(); };
  await post("auth/signup", { fullName: `${name} Tester`, email, password: PASSWORD });
  await post("auth/verify-email", { email, code: await codeFor(page, email) });
  return { page, email, post, ctx };
}
export async function register(page: Page, o: { brand: string; model: string; imei: string; receipt?: boolean }) {
  await page.goto("/register");
  await page.getByRole("button", { name: "Smartphone" }).click();
  await page.getByLabel("Brand").fill(o.brand); await page.getByLabel("Model").fill(o.model);
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByText("It has a number").click();
  await page.getByRole("textbox", { name: /IMEI/ }).fill(o.imei);
  await page.getByRole("button", { name: "Continue" }).click();
  if (o.receipt) { await page.locator('input[type="file"]').last().setInputFiles(RECEIPT); await expect(page.getByText("receipt.jpg")).toBeVisible(); }
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByText("Not now").click();
  await page.getByRole("button", { name: "Register device" }).click();
}
export function totp(secret: string) {
  const bits = [...secret.replace(/\s|=/g, "")].map((c) => "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567".indexOf(c).toString(2).padStart(5, "0")).join("");
  const key = Buffer.from(bits.match(/.{8}/g)!.map((b) => parseInt(b, 2))), t = Buffer.alloc(8);
  t.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30_000)));
  const h = createHmac("sha1", key).update(t).digest(), o = h[19] & 15;
  return String((h.readUInt32BE(o) & 0x7fffffff) % 1e6).padStart(6, "0");
}
/** A staff member who has set up their authenticator through the real screen. */
export async function staff(browser: Browser, name: string, role: string) {
  const p = await person(browser, name, { width: 1280, height: 850 });
  await sql(`insert into admin_users (user_id, role) select id, $2::staff_role from users where email = $1`, [p.email, role]);
  await p.page.goto("/admin"); await expect(p.page).toHaveURL(/\/admin\/check/);
  await p.page.getByRole("button", { name: "Set up authenticator" }).click();
  await p.page.getByLabel("6-digit code").fill(totp(await p.page.locator("code").innerText()));
  await p.page.getByRole("button", { name: "Continue" }).click();
  await expect(p.page.getByRole("heading", { name: "Overview" })).toBeVisible();
  return p;
}
export const reference = async (page: Page) => (await page.getByText(/^IDT-[0-9A-Z]{4}-[0-9A-Z]{4}$/).first().innerText()).trim();
