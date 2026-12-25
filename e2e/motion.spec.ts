import { expect, type Page, test } from "@playwright/test";
import { imei, person, register } from "./helpers";
for (const reducedMotion of ["no-preference", "reduce"] as const) test(`a device card opens, turns over and closes, motion: ${reducedMotion}`, async ({ browser }) => {
  const { page, ctx } = await person(browser, "Amina", { width: 393, height: 851 }), errors: string[] = [];
  page.on("pageerror", (e) => errors.push(String(e))); page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  await page.emulateMedia({ reducedMotion });
  await register(page, { brand: "Apple", model: "iPhone 15", imei: imei() });
  await expect(page.getByRole("heading", { name: "Your device is registered" })).toBeVisible();
  await page.goto("/assets"); await page.getByRole("link", { name: /iPhone 15/ }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Apple iPhone 15" })).toBeVisible();
  const qr = page.getByRole("img", { name: /^QR code for IDT-/ }), share = page.getByRole("button", { name: "Share link" });
  const reachable = () => share.evaluate((b: HTMLElement) => { b.focus(); return document.activeElement === b; });
  expect(await reachable()).toBe(false); // the hidden side cannot be reached by keyboard
  await page.getByRole("button", { name: "QR code" }).click(); await expect(qr).toBeVisible(); expect(await reachable()).toBe(true);
  const saved = page.waitForEvent("download"); await page.getByRole("button", { name: "Save image" }).click();
  expect((await saved).suggestedFilename()).toMatch(/^IDT-.{4}-.{4}\.png$/);
  await page.getByRole("button", { name: "Show card" }).click(); expect(await reachable()).toBe(false);
  await page.getByRole("link", { name: "My assets" }).click(); await expect(page).toHaveURL(/\/assets$/);
  for (const tab of ["Verify", "Register", "Report", "Profile", "Home"]) { await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: tab }).click(); await expect(page.getByRole("link", { name: tab, exact: true })).toHaveAttribute("aria-current", "page"); }
  await expect(page.getByRole("heading", { name: "Hello, Amina" })).toBeVisible();
  expect(errors).toEqual([]); await ctx.close();
});
test("the onboarding can be swiped, and goes on to sign up", async ({ page }) => {
  await page.goto("/welcome");
  await page.getByRole("button", { name: "Step 3: Protect against theft and loss" }).click();
  await expect(page.getByRole("link", { name: "Create an account" })).toBeVisible();
  await page.locator(".snap-x").evaluate((el) => { el.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true })); el.scrollTo({ left: el.clientWidth }); });
  await expect(page.getByRole("button", { name: "Step 2: Check before you buy" })).toHaveAttribute("aria-current", "step");
  await page.getByRole("button", { name: "Continue" }).click(); await page.getByRole("link", { name: "Create an account" }).click();
  await expect(page.getByRole("heading", { name: "Create your account" })).toBeVisible();
});
/** Where the camera is now. */
const camera = (page: Page) => page.locator(".live-front, .live-pan, .live-self").first().evaluate((e) => getComputedStyle(e).transform);
test("the onboarding plays by itself on a slow connection, and can be paused", async ({ browser }) => {
  const c = await browser.newContext(), page = await c.newPage(), net = await c.newCDPSession(page);
  await net.send("Network.emulateNetworkConditions", { offline: false, latency: 300, downloadThroughput: 200e3, uploadThroughput: 80e3 });
  await page.goto("/welcome");
  await expect(page.locator(".live[data-ready]").first()).toBeAttached({ timeout: 15_000 });
  await page.waitForTimeout(3000); const a = await camera(page); await page.waitForTimeout(600); expect(await camera(page)).not.toBe(a); // long after the page has loaded
  await expect(page.getByRole("button", { name: "Step 2: Check before you buy" })).toHaveAttribute("aria-current", "step", { timeout: 12_000 });
  await page.getByRole("button", { name: "Pause" }).click(); const b = await camera(page); await page.waitForTimeout(600); expect(await camera(page)).toBe(b);
  await page.getByRole("button", { name: "Play" }).click(); await expect(page.getByRole("link", { name: "Create an account" })).toBeVisible({ timeout: 12_000 });
  await c.close();
});
test("motion follows the phone until the person chooses", async ({ browser }) => {
  const { page, ctx } = await person(browser, "Sade"); await page.emulateMedia({ reducedMotion: "reduce" });
  const moves = async () => { const a = await camera(page); await page.waitForTimeout(500); return a !== (await camera(page)); };
  await page.goto("/home"); expect(await moves()).toBe(false);
  await page.goto("/welcome"); await page.getByRole("button", { name: "Play" }).click(); await expect.poll(moves).toBe(true);
  await page.goto("/home"); await expect.poll(moves).toBe(true);
  await page.goto("/profile"); await page.getByRole("switch", { name: "Motion" }).click(); await expect(page.getByRole("switch", { name: "Motion" })).not.toBeChecked();
  await page.goto("/home"); expect(await moves()).toBe(false);
  await ctx.close();
});
