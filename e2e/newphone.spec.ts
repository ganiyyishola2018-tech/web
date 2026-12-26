import { expect, test, type Page } from "@playwright/test";
import { codeFor, PASSWORD, person } from "./helpers";
const enter = async (page: Page, email: string) => { await page.getByLabel("Email").fill(email); await page.getByLabel("Password", { exact: true }).fill(PASSWORD); await page.getByRole("button", { name: "Sign in" }).click(); };
const signedIn = async (page: Page) => (await page.request.get("/api/v1/me")).status();

test("signing up sends a code, and the same phone is not asked again", async ({ page }) => {
  const email = `ngozi.${Date.now()}@example.test`;
  await page.goto("/signup");
  await page.getByLabel("Your name").fill("Ngozi Tester"); await page.getByLabel("Email").fill(email); await page.getByLabel("Password", { exact: true }).fill(PASSWORD);
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByRole("heading", { name: "Check your email" })).toBeVisible();
  await page.getByLabel("Verification code").fill(await codeFor(page, email)); await page.getByRole("button", { name: "Confirm email" }).click();
  await expect.poll(() => signedIn(page)).toBe(200);
  expect((await page.request.post("/api/v1/auth/signout", { data: {}, headers: { origin: "http://localhost:3100" } })).ok()).toBe(true);
  await page.goto("/signin?next=/profile"); await enter(page, email);
  await expect(page).toHaveURL(/\/profile$/);
});
test("a new phone needs the emailed code, once", async ({ browser }) => {
  const p = await person(browser, "Emeka"), page = await (await browser.newContext()).newPage();
  await page.goto("/signin?next=/profile"); await enter(page, p.email);
  await expect(page.getByRole("heading", { name: "Check your email" })).toBeVisible(); await expect(page.getByText("new to your account")).toContainText(p.email);
  expect(await signedIn(page)).toBe(401); expect(page.url()).not.toContain(p.email);
  await page.goto("/profile"); await expect(page).toHaveURL(/\/signin/); // the password alone opens nothing
  await page.goto("/signin?code=1&next=%2Fprofile");
  const code = await codeFor(page, p.email);
  await page.getByLabel("Verification code").fill(code === "111111" ? "222222" : "111111"); await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByText(/not right or has expired/)).toBeVisible(); expect(await signedIn(page)).toBe(401);
  await page.getByLabel("Verification code").fill(code); await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/profile$/); expect(await signedIn(page)).toBe(200);
  for (const c of (await page.context().cookies()).filter((c) => c.name.startsWith("identra"))) expect(c.httpOnly, c.name).toBe(true);
  await page.request.post("/api/v1/auth/signout", { data: {}, headers: { origin: "http://localhost:3100" } });
  await page.goto("/signin?next=/profile"); await enter(page, p.email); await expect(page).toHaveURL(/\/profile$/);
});
test("a new code can be sent, and a sign-in left too long says what to do", async ({ browser }) => {
  const p = await person(browser, "Halima"), page = await (await browser.newContext()).newPage();
  await page.emulateMedia({ reducedMotion: "reduce" }); await page.clock.install();
  await page.goto("/signin"); await enter(page, p.email); await expect(page.getByRole("button", { name: /Send a new code in/ })).toBeDisabled();
  const first = await codeFor(page, p.email); for (let i = 0; i < 31; i++) await page.clock.fastForward(1000);
  await page.getByRole("button", { name: "Send a new code", exact: true }).click(); await expect(page.getByText("A new code is on its way")).toBeVisible();
  const second = await codeFor(page, p.email);
  if (first !== second) { await page.getByLabel("Verification code").fill(first); await page.getByRole("button", { name: "Sign in" }).click(); await expect(page.getByText(/not right or has expired/)).toBeVisible(); }
  await page.context().clearCookies(); await page.getByLabel("Verification code").fill(second); await page.getByRole("button", { name: "Sign in" }).click();
  await page.getByRole("link", { name: "Sign in again" }).click(); await expect(page.getByLabel("Email")).toBeVisible();
});
