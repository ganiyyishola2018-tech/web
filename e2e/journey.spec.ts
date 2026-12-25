import { expect, type Page, test } from "@playwright/test";
import { codeFor, imei, newEmail, PASSWORD, person, RECEIPT, reference, register, staff } from "./helpers";
type P = Awaited<ReturnType<typeof person>>;
test.describe.configure({ mode: "serial" });
const number = imei();
let ada: Page, ben: P, admin: P, ref: string, home: string;
test.beforeAll(async ({ browser }) => { ada = await (await browser.newContext()).newPage(); ben = await person(browser, "Ben"); admin = await staff(browser, "Vera", "super_admin"); });
const check = async (page: Page, value: string) => { await page.goto("/verify"); await page.getByLabel("IMEI number").fill(value); await page.getByRole("button", { name: "Check this device" }).click(); };

test("a new person signs up and confirms their email", async () => {
  const email = newEmail("ada");
  await ada.goto("/welcome");
  for (let i = 0; i < 2; i++) await ada.getByRole("button", { name: "Continue" }).click();
  await ada.getByRole("link", { name: /Create|Get started/ }).first().click();
  await ada.getByLabel("Your name").fill("Ada Tester"); await ada.getByLabel("Email").fill(email); await ada.getByLabel("Password", { exact: true }).fill(PASSWORD);
  await ada.getByRole("button", { name: "Create account" }).click();
  await expect(ada.getByRole("heading", { name: "Check your email" })).toBeVisible();
  await ada.getByLabel("Verification code").fill("000000"); await ada.getByRole("button", { name: "Confirm email" }).click();
  await expect(ada.getByRole("alert").filter({ hasText: /./ }).first()).toBeVisible();
  await ada.getByLabel("Verification code").fill(await codeFor(ada, email)); await ada.getByRole("button", { name: "Confirm email" }).click();
  await expect(ada.getByRole("heading", { name: /Ada/ })).toBeVisible();
});
test("she registers a phone, and progress survives a reload", async () => {
  await ada.goto("/register"); await ada.getByRole("button", { name: "Smartphone" }).click();
  await ada.getByRole("button", { name: "Continue" }).click();
  await expect(ada.getByText("Enter the brand.")).toBeVisible();
  await ada.getByLabel("Brand").fill("Acme"); await ada.getByLabel("Model").fill("One"); 
  const saved = ada.waitForResponse((r) => r.url().endsWith("/draft") && r.request().method() === "PUT");
  await ada.getByRole("button", { name: "Continue" }).click(); await saved;
  await ada.reload(); await expect(ada.getByText("We kept your progress")).toBeVisible(); await expect(ada.getByRole("heading", { name: "How can it be identified?" })).toBeVisible();
  await ada.getByText("It has a number").click(); await ada.getByRole("textbox", { name: /IMEI/ }).fill(number.slice(0, 14) + ((+number[14] + 1) % 10));
  await ada.getByRole("button", { name: "Continue" }).click(); await expect(ada.getByRole("heading", { name: "How can it be identified?" })).toBeVisible();
  await ada.getByRole("textbox", { name: /IMEI/ }).fill(number); await ada.getByRole("button", { name: "Continue" }).click();
  await ada.locator('input[type="file"]').last().setInputFiles(RECEIPT); await expect(ada.getByText("receipt.jpg")).toBeVisible();
  await ada.getByRole("button", { name: "Continue" }).click(); await ada.getByText("Not now").click(); await ada.getByRole("button", { name: "Register device" }).click();
  await expect(ada.getByRole("heading", { name: "Your device is registered" })).toBeVisible();
  ref = await reference(ada); home = new URL(ada.url()).pathname;
});
test("nobody else can register the same number", async () => {
  await register(ben.page, { brand: "Acme", model: "One", imei: number });
  await expect(ben.page.getByText("This number is already registered")).toBeVisible();
  await expect(ben.page.getByRole("link", { name: "This is my device" })).toHaveAttribute("href", new RegExp(ref));
});
test("anyone can check it without an account, and sees no owner details", async ({ page }) => {
  await check(page, number);
  await expect(page.getByRole("heading", { name: "No matching report found" })).toBeVisible(); await expect(page.getByRole("heading", { name: "Unverified" })).toBeVisible();
  await expect(page.getByText("It does not guarantee that the device is genuine, legally owned or free from reports in external databases.")).toBeVisible();
  expect(await page.content()).not.toContain("Ada"); 
  await page.goto(`/v/${ref}`); expect(await page.content()).not.toContain("Ada"); expect(await page.content()).not.toContain(number);
  await check(page, imei()); await expect(page.getByText("Nobody has registered or reported this number")).toBeVisible();
});
test("a reviewer verifies ownership, and evidence stays locked until they claim the case", async () => {
  await ada.goto(`${home}/verify-ownership`); await ada.getByRole("button", { name: "Send for review" }).click();
  await expect(ada.getByText("A reviewer is checking your evidence")).toBeVisible();
  const p = admin.page; await p.goto("/admin/verifications"); await p.getByRole("link", { name: /^OWN-/ }).first().click();
  await expect(p.getByText("Locked until you claim the case")).toBeVisible();
  await p.getByRole("button", { name: "Claim case" }).click(); await expect(p.getByRole("link", { name: /receipt\.jpg/ })).toBeVisible();
  const file = await p.getByRole("link", { name: /receipt\.jpg/ }).getAttribute("href");
  expect((await p.request.get(file!)).status()).toBe(200); expect((await ben.page.request.get(file!)).status()).toBe(404);
  await p.getByRole("button", { name: "Approve ownership" }).click(); await p.getByRole("button", { name: "Confirm" }).click();
  await expect(p.getByText("Approved", { exact: true })).toBeVisible();
  await ada.goto(home); await expect(ada.getByText("Your ownership is verified")).toBeVisible();
  await ada.goto("/notifications"); await expect(ada.getByText("Ownership verified").first()).toBeVisible();
});
test("a stolen report shows as an allegation until staff review it", async ({ page }) => {
  await ada.goto(`/report?device=${home.split("/").pop()}`); await ada.getByText("It was stolen", { exact: true }).click();
  await ada.getByLabel("Date").fill(new Date().toISOString().slice(0, 10)); await ada.getByLabel("Approximate place").fill("Main market"); await ada.getByRole("textbox", { name: "What happened" }).fill("Taken from my bag on the way home.");
  await ada.getByRole("button", { name: "Submit report" }).click(); await expect(ada).toHaveURL(/\/reports\/RPT-/);
  await check(page, number); await expect(page.getByRole("heading", { name: "Reported stolen" })).toBeVisible(); await expect(page.getByText("User-submitted, not reviewed")).toBeVisible(); expect(await page.content()).not.toContain("Main market");
  await ada.goto(home); await expect(ada.getByText("Transfers are paused while a report is active.")).toBeVisible();
  const p = admin.page; await p.goto("/admin/reports"); await p.getByRole("link", { name: /^RPT-/ }).first().click(); await p.getByRole("button", { name: "Claim case" }).click();
  await p.getByLabel("Explanation").fill("The receipt and the report agree."); await p.getByRole("button", { name: "Confirm the report" }).click(); await p.getByRole("button", { name: "Confirm", exact: true }).click();
  await expect(p.getByText("Confirmed report")).toBeVisible(); await check(page, number); await expect(page.getByText("Reviewed by IDENTRA", { exact: true })).toBeVisible();
});
test("a finder and the owner talk without seeing who the other is", async () => {
  await ben.page.goto(`/contact/${ref}`); await ben.page.getByLabel("Message").fill("I found this phone near the station."); await ben.page.getByRole("button", { name: "Send to the owner" }).click(); await expect(ben.page).toHaveURL(/\/messages\//);
  await ada.goto("/messages"); await ada.getByRole("link", { name: /Acme One/ }).click(); expect(await ada.content()).not.toContain("Ben Tester"); await ada.getByRole("button", { name: "Accept" }).click();
  await ada.getByRole("textbox", { name: "Message" }).fill("Thank you, can we meet at the police station?"); await ada.getByRole("button", { name: "Send" }).click();
  await expect(ben.page.getByText("can we meet at the police station")).toBeVisible({ timeout: 15_000 }); expect(await ben.page.content()).not.toContain("Ada Tester");
});
test("after recovery she transfers it, and the verified status moves with it", async ({ page }) => {
  await ada.goto("/report"); await ada.getByRole("link", { name: /RPT-/ }).first().click(); await ada.getByRole("button", { name: "I have it back" }).click();
  const yes = ada.getByRole("dialog").getByRole("button").last(); if (await yes.isVisible().catch(() => false)) await yes.click();
  await expect(ada.getByText("Marked as recovered")).toBeVisible(); // the dialog itself says "recovered", so wait for the result
  await ada.goto(`${home}/transfer`); await ada.getByLabel("New owner's email").fill(ben.email); await ada.getByLabel("Your password").fill(PASSWORD); await ada.getByRole("button", { name: "Send transfer request" }).click();
  await expect(ada.getByText(`Waiting for ${ben.email}`)).toBeVisible();
  await ben.page.goto("/notifications"); await ben.page.locator('a[href^="/transfers/"]').first().click();
  await ben.page.getByRole("button", { name: /Accept/ }).click(); const ok = ben.page.getByRole("dialog").getByRole("button").last(); if (await ok.isVisible().catch(() => false)) await ok.click();
  await expect(ben.page).toHaveURL(/\/assets/); await expect(ben.page.getByText(ref)).toBeVisible();
  await ada.goto(home); await expect(ada.getByText("Your ownership is verified")).toHaveCount(0); await expect(ada.getByText(/not find|not exist/).first()).toBeVisible();
  await page.goto(`/v/${ref}`); await expect(page.getByRole("heading", { name: "Verified" })).toBeVisible();
});
test("the audit chain is intact after all of that", async () => {
  await admin.page.goto("/admin/audit"); await admin.page.getByRole("button", { name: "Check integrity" }).click(); await expect(admin.page.getByText(/entries are intact/)).toBeVisible();
});
