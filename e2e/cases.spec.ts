import { expect, type Page, test } from "@playwright/test";
import { imei, person, RECEIPT, reference, register, staff } from "./helpers";
const decide = async (p: Page, button: string, note: string) => { await p.getByLabel("Explanation").fill(note); await p.getByRole("button", { name: button }).click(); await p.getByRole("button", { name: "Confirm", exact: true }).click(); await expect(p.getByRole("dialog")).toHaveCount(0); };
async function registered(page: Page, model: string, number: string) { await register(page, { brand: "Acme", model, imei: number, receipt: true }); await expect(page.getByRole("heading", { name: "Your device is registered" })).toBeVisible(); return { ref: await reference(page), path: new URL(page.url()).pathname }; }

test("a rejected request can be appealed, but only to a different reviewer", async ({ browser }) => {
  const [o, a, b] = await Promise.all([person(browser, "Olu"), staff(browser, "Rita", "verifier"), staff(browser, "Sam", "verifier")]), d = await registered(o.page, "Appeal", imei());
  await o.page.goto(`${d.path}/verify-ownership`); await o.page.getByRole("button", { name: "Send for review" }).click(); await expect(o.page.getByText("A reviewer is checking your evidence")).toBeVisible();
  await a.page.goto("/admin/verifications"); await a.page.getByRole("row", { name: /Acme Appeal/ }).getByRole("link").click(); await a.page.getByRole("button", { name: "Claim case" }).click(); await decide(a.page, "Reject", "The receipt is not readable.");
  await o.page.goto(d.path); await expect(o.page.getByText("The receipt is not readable.")).toBeVisible(); await o.page.getByRole("button", { name: /Appeal/i }).click(); await o.page.getByRole("dialog").getByRole("textbox").fill("The receipt is clear when you open it at full size."); await o.page.getByRole("dialog").getByRole("button").last().click(); await expect(o.page.getByText("Your appeal is with a different reviewer.")).toBeVisible();
  await a.page.goto("/admin/appeals"); await expect(a.page.getByText("You made the original decision")).toBeVisible();
  await b.page.goto("/admin/appeals"); await b.page.getByRole("button", { name: "Claim case" }).click(); await expect(b.page.getByRole("link", { name: /receipt\.jpg/ })).toBeVisible(); await decide(b.page, "Grant the appeal", "The receipt is readable at full size.");
  await o.page.goto(d.path); await expect(o.page.getByText("Your ownership is verified")).toBeVisible();
});
test("a dispute changes the public record only once accepted, and can reassign the device", async ({ browser, page }) => {
  const number = imei(), [first, rightful, s] = await Promise.all([person(browser, "Finn"), person(browser, "Gina"), staff(browser, "Ivo", "investigator")]), d = await registered(first.page, "Dispute", number);
  await register(rightful.page, { brand: "Acme", model: "Dispute", imei: number }); await rightful.page.getByRole("link", { name: "This is my device" }).click();
  await rightful.page.getByLabel("Explain what happened").fill("I bought this phone new and it was taken from my home."); await rightful.page.locator('input[type="file"]').setInputFiles(RECEIPT); await expect(rightful.page.getByText("receipt.jpg")).toBeVisible(); await rightful.page.getByRole("button", { name: "Send to an investigator" }).click(); await expect(rightful.page).toHaveURL(/\/disputes$/);
  await page.goto(`/v/${d.ref}`); await expect(page.getByRole("heading", { name: "Disputed", exact: true })).toHaveCount(0);
  await s.page.goto("/admin/disputes"); await s.page.getByRole("row", { name: /Acme Dispute/ }).getByRole("link").click(); await s.page.getByRole("button", { name: "Claim case" }).click(); await s.page.getByRole("button", { name: "Start investigation" }).click(); await expect(s.page.getByText("Investigating", { exact: true })).toBeVisible();
  await page.reload(); await expect(page.getByRole("heading", { name: "Disputed", exact: true })).toBeVisible();
  await decide(s.page, "Reassign to the claimant", "The purchase documents match the claimant."); await rightful.page.goto("/assets"); await expect(rightful.page.getByText(d.ref)).toBeVisible(); await first.page.goto("/assets"); await expect(first.page.getByText(d.ref)).toHaveCount(0);
});
test("a reported conversation closes and reaches a moderator", async ({ browser }) => {
  const [o, f, s] = await Promise.all([person(browser, "Hana"), person(browser, "Zed"), staff(browser, "Mo", "support")]), d = await registered(o.page, "Chat", imei());
  await o.post("reports", { deviceId: d.path.split("/").pop(), kind: "lost", date: new Date().toISOString().slice(0, 10), location: "Park", description: "Left on a bench in the park.", fileIds: [] });
  await f.page.goto(`/contact/${d.ref}`); await f.page.getByLabel("Message").fill("Send me money and I will return it."); await f.page.getByRole("button", { name: "Send to the owner" }).click(); await expect(f.page).toHaveURL(/\/messages\//);
  await o.page.goto("/messages"); await o.page.getByRole("link", { name: /Acme Chat/ }).click(); await o.page.getByRole("button", { name: "Report this person" }).click(); await o.page.getByLabel("What is wrong?").selectOption("extortion"); await o.page.getByRole("button", { name: "Report", exact: true }).click(); await expect(o.page.getByText("Our moderators will review it")).toBeVisible();
  await s.page.goto("/admin/moderation"); await expect(s.page.getByText("Send me money and I will return it.")).toBeVisible(); await decide(s.page, "Record a breach", "Asked for payment."); await expect(s.page.getByText("Nothing to moderate")).toBeVisible();
});
test("the dark theme applies and is remembered", async ({ browser }) => {
  const p = await person(browser, "Dee"), bg = () => p.page.evaluate(() => getComputedStyle(document.body).backgroundColor); await p.page.goto("/profile"); const light = await bg(); const saved = p.page.waitForResponse((r) => r.url().endsWith("/me")); await p.page.getByRole("radio", { name: "Dark" }).click(); await saved; expect(await bg()).not.toBe(light); await p.page.reload(); expect(await bg()).not.toBe(light);
});
