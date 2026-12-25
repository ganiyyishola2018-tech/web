import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium, expect, test } from "@playwright/test";
import QRCode from "qrcode";
import { imei, person, reference, register } from "./helpers";
test("loading, server error and offline states on the check form", async ({ page }) => {
  await page.goto("/verify"); const field = page.getByLabel("IMEI number"), go = page.getByRole("button", { name: "Check this device" });
  await field.fill("123"); await go.click(); await expect(page.locator('[role="alert"]').filter({ hasText: /15/ }).first()).toBeVisible();
  await page.route("**/api/v1/check", async (r) => { await new Promise((f) => setTimeout(f, 1200)); await r.fulfill({ status: 500, json: { error: { code: "server_error", message: "Something went wrong. Try again." } } }); });
  await field.fill(imei()); await go.click(); await expect(page.locator('button[aria-busy="true"], button:disabled').first()).toBeVisible();
  await expect(page.getByText("Something went wrong").first()).toBeVisible({ timeout: 15_000 });
  await page.unroute("**/api/v1/check"); await page.route("**/api/v1/check", (r) => r.abort("internetdisconnected")); await go.click();
  await expect(page.locator('[role="alert"]').filter({ hasText: /connect|offline|internet/i }).first()).toBeVisible({ timeout: 15_000 });
  await page.unroute("**/api/v1/check"); await go.click(); await expect(page.getByRole("heading", { name: "No matching report found" })).toBeVisible();
});
test("missing pages, wrong passwords and bad files explain themselves", async ({ page, browser }) => {
  expect((await page.goto("/nothing-here"))!.status()).toBe(404); await expect(page.getByRole("heading").first()).toBeVisible();
  await page.goto("/signin"); await page.getByLabel("Email").fill("nobody@example.test"); await page.getByLabel("Password", { exact: true }).fill("not the password"); await page.getByRole("button", { name: "Sign in" }).click(); await expect(page.locator('[role="alert"]').filter({ hasText: /./ }).first()).toBeVisible();
  const p = await person(browser, "Fay"); await register(p.page, { brand: "Acme", model: "Two", imei: imei() }); await expect(p.page.getByRole("heading", { name: "Your device is registered" })).toBeVisible();
  await p.page.goto(p.page.url().split("?")[0] + "/verify-ownership"); await p.page.locator('input[type="file"]').setInputFiles({ name: "receipt.pdf", mimeType: "application/pdf", buffer: Buffer.from("MZ not a pdf") }); await expect(p.page.locator('[role="alert"]').filter({ hasText: /./ }).first()).toBeVisible();
});
test("the service worker shows an offline page", async ({ page, context }) => {
  await page.goto("/verify"); await page.evaluate(() => navigator.serviceWorker.ready); await page.reload(); await context.setOffline(true);
  await page.goto("/trust").catch(() => {}); await expect(page.getByText(/offline/i).first()).toBeVisible(); await context.setOffline(false);
});
test("the camera scanner reads a real QR code", async ({ browser }) => {
  const p = await person(browser, "Quin"); await register(p.page, { brand: "Acme", model: "Scan", imei: imei() }); await expect(p.page.getByRole("heading", { name: "Your device is registered" })).toBeVisible(); const ref = await reference(p.page);
  const m = QRCode.create(`http://localhost:3100/v/${ref}`, { errorCorrectionLevel: "M" }).modules, W = 640, H = 480, k = 10, s = m.size * k, y = Buffer.alloc(W * H, 235), x0 = (W - s) >> 1, y0 = (H - s) >> 1;
  for (let r = 0; r < s; r++) for (let c = 0; c < s; c++) if (m.data[Math.floor(r / k) * m.size + Math.floor(c / k)]) y[(y0 + r) * W + x0 + c] = 16;
  const frame = Buffer.concat([Buffer.from("FRAME\n"), y, Buffer.alloc((W * H) / 2, 128)]), file = join(mkdtempSync(join(tmpdir(), "qr-")), "qr.y4m"); writeFileSync(file, Buffer.concat([Buffer.from(`YUV4MPEG2 W${W} H${H} F10:1 Ip A1:1 C420jpeg\n`), ...Array(10).fill(frame)]));
  const b = await chromium.launch({ args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream", `--use-file-for-fake-video-capture=${file}`] });
  try { const g = await (await b.newContext({ baseURL: "http://localhost:3100", permissions: ["camera"] })).newPage(); await g.goto("/verify"); await g.getByRole("button", { name: "Scan a QR code" }).click(); await expect(g).toHaveURL(new RegExp(`/v/${ref}`), { timeout: 20_000 }); await expect(g.getByRole("heading", { name: "Acme Scan" }).or(g.getByText("Acme Scan"))).toBeVisible(); } finally { await b.close(); }
});
test("no screen scrolls sideways on small phones, large phones, tablets or desktop", async ({ browser, page }) => {
  for (const width of [320, 768, 1440]) { await page.setViewportSize({ width, height: 800 }); for (const u of ["/", "/welcome", "/signup"]) { await page.goto(u); expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), `${u} at ${width}`).toBeLessThanOrEqual(0); } }
  const p = await person(browser, "Wes"); await register(p.page, { brand: "A very long brand name for a phone", model: "With an equally long model name 5G", imei: imei() }); await expect(p.page.getByRole("heading", { name: "Your device is registered" })).toBeVisible(); const a = new URL(p.page.url()).pathname;
  for (const width of [320, 393, 768, 1440]) { await p.page.setViewportSize({ width, height: 800 }); for (const u of ["/verify", "/trust", "/home", "/assets", a, `${a}/verify-ownership`, `${a}/transfer`, "/register", "/report", "/messages", "/notifications", "/profile", "/profile/security"]) { await p.page.goto(u); expect(await p.page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), `${u} at ${width}`).toBeLessThanOrEqual(0); } }
});

test("photos load, describe themselves, and stay visible when motion is reduced", async ({ browser }) => {
  for (const reducedMotion of ["no-preference", "reduce"] as const) {
    const page = await (await browser.newContext({ reducedMotion })).newPage(), problems: string[] = [];
    page.on("console", (m) => { if (m.type() === "error") problems.push(m.text()); });
    for (const u of ["/", "/welcome"]) {
      await page.goto(u);
      const whole = page.locator(".photo-whole:visible");
      await expect(whole.first()).toBeVisible();
      for (const img of await whole.all()) {
        await img.evaluate((i) => i.scrollIntoView({ block: "center" })); // the camera never holds still, so do not wait for that
        await expect(img).toHaveAttribute("alt", /\w+ \w+/);
        await expect.poll(() => img.evaluate((i: HTMLImageElement) => i.complete && i.naturalWidth > 0)).toBe(true);
        if (reducedMotion === "reduce") await expect(img).toHaveCSS("opacity", "1");
      }
    }
    expect(problems).toEqual([]);
  }
});
