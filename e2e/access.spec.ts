import { expect, test } from "@playwright/test";
import { person, sql, staff } from "./helpers";
test("signed-out visitors and ordinary users cannot reach private areas", async ({ page, browser }) => {
  for (const u of ["/home", "/assets", "/admin", "/admin/users"]) { await page.goto(u); await expect(page).toHaveURL(/\/signin\?next=/); }
  expect((await page.request.get("/api/v1/me")).status()).toBe(401);
  const u = await person(browser, "Una"); await u.page.goto("/admin/users"); await expect(u.page).toHaveURL(/\/home/);
  const r = await u.page.request.post("/api/v1/admin/staff", { data: { email: u.email, role: "super_admin", active: true }, headers: { origin: "http://localhost:3100" } }); expect(r.status()).toBeGreaterThanOrEqual(403);
  const x = await u.page.request.patch("/api/v1/me", { data: { fullName: "x" }, headers: { origin: "https://evil.example" } }); expect(x.status()).toBe(403);
});
test("each staff role sees only its own work", async ({ browser }) => {
  const s = await staff(browser, "Suki", "support"), nav = s.page.getByRole("navigation", { name: "Admin" }).first();
  await expect(nav.getByRole("link", { name: "Users" })).toBeVisible(); await expect(nav.getByRole("link", { name: "Ownership" })).toHaveCount(0); await expect(nav.getByRole("link", { name: "Staff access" })).toHaveCount(0);
  for (const p of ["verifications", "reports", "disputes", "staff", "audit"]) { await s.page.goto(`/admin/${p}`); await expect(s.page.getByText("Your role does not include this")).toBeVisible(); }
  await sql(`update admin_users set active = false where user_id = (select id from users where email = $1)`, [s.email]); await s.page.goto("/admin"); await expect(s.page).toHaveURL(/\/home/);
});
test("a super admin gives access, and the new person needs an authenticator", async ({ browser }) => {
  const a = await staff(browser, "Root", "super_admin"), n = await person(browser, "Nina"); await a.page.goto("/admin/staff");
  await a.page.getByLabel("Email of an existing account").fill(n.email); await a.page.getByLabel("Role").selectOption("auditor"); await a.page.getByRole("button", { name: "Give access" }).click(); await expect(a.page.getByRole("cell", { name: n.email })).toBeVisible();
  await n.page.goto("/admin"); await expect(n.page).toHaveURL(/staff-check/);
});
