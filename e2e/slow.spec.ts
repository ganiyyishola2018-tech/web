import { type Browser, expect, test } from "@playwright/test";
import { imei, person, register } from "./helpers";
/** A page whose scripts arrive late, as on a slow phone connection. */
async function slowPage(browser: Browser, state?: Awaited<ReturnType<Awaited<ReturnType<Browser["newContext"]>>["storageState"]>>) {
  const page = await (await browser.newContext({ storageState: state, serviceWorkers: "block" })).newPage();
  await page.route("**/*.js", async (r) => { await new Promise((f) => setTimeout(f, 2000)); await r.continue(); });
  return page;
}
test("a file chosen before the page has finished loading is not lost", async ({ browser }) => {
  const p = await person(browser, "Pia"); await register(p.page, { brand: "Acme", model: "Slow", imei: imei() }); await expect(p.page.getByRole("heading", { name: "Your device is registered" })).toBeVisible();
  const page = await slowPage(browser, await p.page.context().storageState());
  await page.goto(p.page.url().split("?")[0] + "/verify-ownership", { waitUntil: "commit" });
  await page.locator('input[type="file"]').setInputFiles({ name: "receipt.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4 early") });
  await expect(page.getByRole("button", { name: "Remove receipt.pdf" })).toBeVisible({ timeout: 15_000 });
});
test("signing in before the page has finished loading never puts the password in the address", async ({ browser }) => {
  const page = await slowPage(browser), seen: string[] = [];
  page.on("request", (r) => seen.push(r.url()));
  await page.goto("/signin", { waitUntil: "commit" });
  await page.getByLabel("Email").fill("nobody@example.test"); await page.getByLabel("Password", { exact: true }).fill("SECRET-PW-1");
  const button = page.getByRole("button", { name: "Sign in" }); await button.click({ noWaitAfter: true });
  expect(await page.getByLabel("Password", { exact: true }).inputValue()).toBe("SECRET-PW-1");
  await page.waitForLoadState("networkidle"); await button.click();
  await expect(page.locator('[role="alert"]').filter({ hasText: /./ }).first()).toBeVisible();
  expect(seen.join(" ")).not.toContain("SECRET-PW-1");
});
