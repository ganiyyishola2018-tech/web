import { expect, test } from "@playwright/test";
import { codeFor, PASSWORD, person, sql, staff, totp } from "./helpers";
test("signed-out visitors and ordinary users cannot reach private areas", async ({ page, browser }) => {
  for (const u of ["/home", "/assets"]) { await page.goto(u); await expect(page).toHaveURL(/\/signin\?next=/); }
  for (const u of ["/admin", "/admin/users"]) { await page.goto(u); await expect(page).toHaveURL(/\/admin\/signin\?next=/); }
  expect((await page.request.get("/api/v1/me")).status()).toBe(401);
  const u = await person(browser, "Una"); for (const path of ["/admin", "/admin/users", "/admin/check"]) { await u.page.goto(path); await expect(u.page.getByText("We could not find that page")).toBeVisible(); await expect(u.page).not.toHaveTitle(/staff|admin|console|users/i); await expect(u.page.locator("html")).not.toHaveAttribute("data-theme", "console"); }
  const r = await u.page.request.post("/api/v1/admin/staff", { data: { email: u.email, role: "super_admin", active: true }, headers: { origin: "http://localhost:3100" } }); expect(r.status()).toBeGreaterThanOrEqual(403);
  const x = await u.page.request.patch("/api/v1/me", { data: { fullName: "x" }, headers: { origin: "https://evil.example" } }); expect(x.status()).toBe(403);
});
test("each staff role sees only its own work", async ({ browser }) => {
  const s = await staff(browser, "Suki", "support"), nav = s.page.getByRole("navigation", { name: "Admin" }).first();
  await expect(nav.getByRole("link", { name: "Users" })).toBeVisible(); await expect(nav.getByRole("link", { name: "Ownership" })).toHaveCount(0); await expect(nav.getByRole("link", { name: "Staff access" })).toHaveCount(0);
  for (const p of ["verifications", "reports", "disputes", "staff", "audit"]) { await s.page.goto(`/admin/${p}`); await expect(s.page.getByText("Your role does not include this")).toBeVisible(); }
  await sql(`update admin_users set active = false where user_id = (select id from users where email = $1)`, [s.email]); await s.page.goto("/admin"); await expect(s.page.getByText("We could not find that page")).toBeVisible();
});
test("a super admin gives access, and the new person needs an authenticator", async ({ browser }) => {
  const a = await staff(browser, "Root", "super_admin"), n = await person(browser, "Nina"); await a.page.goto("/admin/staff");
  await a.page.getByLabel("Email of an existing account").fill(n.email); await a.page.getByLabel("Role").selectOption("auditor"); await a.page.getByRole("button", { name: "Give access" }).click(); await expect(a.page.getByRole("cell", { name: n.email })).toBeVisible();
  await n.page.goto("/admin"); await expect(n.page).toHaveURL(/\/admin\/check/);
});
test("the app never mentions the console, even to staff, and staff have their own way in", async ({ browser, page }) => {
  const s = await staff(browser, "Tola", "super_admin"), u = await person(browser, "Kemi");
  await expect(s.page.locator("html")).toHaveAttribute("data-theme", "console"); await expect(s.page.locator('a[href="/home"], a[href="/profile"]')).toHaveCount(0);
  await sql(`insert into notifications (user_id, kind, title, body, href) select id, 'staff', 'OWN-TEST has new evidence', 'x', '/admin/verifications' from users where email = $1`, [s.email]);
  for (const path of ["/", "/home", "/profile", "/profile/security", "/notifications", "/verify"]) { await s.page.goto(path); await expect(s.page.locator("#main").first()).toBeVisible(); await expect(s.page.locator('a[href^="/admin"]')).toHaveCount(0); await expect(s.page.getByText(/admin console|OWN-TEST/i)).toHaveCount(0); await expect(s.page.locator("html")).not.toHaveAttribute("data-theme", "console"); }
  await s.page.goto("/admin"); await expect(s.page.getByRole("link", { name: /OWN-TEST has new evidence/ })).toBeVisible();
  const enter = async (email: string) => { await page.getByLabel("Email").fill(email); await page.getByLabel("Password", { exact: true }).fill(PASSWORD); await page.getByRole("button", { name: "Sign in" }).click(); };
  await page.goto("/admin/audit"); await expect(page.getByRole("heading", { name: "Staff sign in" })).toBeVisible(); await expect(page.getByRole("link", { name: /account|sign up/i })).toHaveCount(0);
  await enter(u.email); await expect(page.getByText("That email and password do not match.")).toBeVisible(); expect((await page.request.get("/api/v1/me")).status()).toBe(401);
  await enter(s.email); await expect(page.getByRole("heading", { name: "Check your email" })).toBeVisible(); await expect(page.locator("html")).toHaveAttribute("data-theme", "console");
  await page.getByLabel("Verification code").fill(await codeFor(page, s.email)); await page.getByRole("button", { name: "Continue" }).click(); await expect(page).toHaveURL(/\/admin\/check/); await expect(page.getByLabel("6-digit code")).toBeVisible();
  await page.getByRole("button", { name: "Sign out" }).click(); await expect(page).toHaveURL(/\/admin\/signin/);
});
test("the console fits phones and wide screens", async ({ browser }) => {
  const s = await staff(browser, "Wale", "super_admin");
  for (const width of [320, 768, 1440]) { await s.page.setViewportSize({ width, height: 800 }); for (const u of ["", "/verifications", "/reports", "/disputes", "/appeals", "/moderation", "/dealers", "/devices", "/duplicates", "/users", "/staff", "/audit"]) { await s.page.goto(`/admin${u}`); await expect(s.page.getByRole("heading", { level: 1 })).toBeVisible(); expect(await s.page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), `${u} at ${width}`).toBeLessThanOrEqual(0); } }
});
test("staff can set up an authenticator on the phone they are using", async ({ browser }) => {
  const p = await person(browser, "Dayo", { width: 393, height: 851 }); await sql(`insert into admin_users (user_id, role) select id, 'auditor' from users where email = $1`, [p.email]);
  await p.ctx.grantPermissions(["clipboard-read", "clipboard-write"]); await p.page.goto("/admin"); await p.page.getByRole("button", { name: "Set up authenticator" }).click();
  const secret = await p.page.locator("code").innerText(), link = p.page.getByRole("link", { name: "Open in authenticator app" });
  await expect(link).toBeVisible(); expect(await link.getAttribute("href")).toMatch(new RegExp(`^otpauth://totp/IDENTRA:.+[?]secret=${secret}&issuer=IDENTRA$`));
  await p.page.getByRole("button", { name: "Copy key" }).click(); await expect(p.page.getByText("Copied")).toBeVisible(); expect(await p.page.evaluate(() => navigator.clipboard.readText())).toBe(secret);
  await p.page.getByLabel("6-digit code").fill(totp(secret)); await p.page.getByRole("button", { name: "Continue" }).click(); await expect(p.page.getByRole("heading", { name: "Overview" })).toBeVisible();
});
