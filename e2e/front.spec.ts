import { expect, test } from "@playwright/test";
test("the front page scene answers to its buttons and keys, and leaves typing alone", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Every asset. One identity.");
  const burst = page.getByRole("button", { name: "Hold for a burst of colour" }), record = page.locator(".cells-meta");
  await expect(burst).toBeVisible();
  await page.getByRole("button", { name: "Change the shape" }).click(); await expect(record).toContainText("002");
  await page.evaluate(() => (document.activeElement as HTMLElement).blur());
  await page.keyboard.press("f"); await expect(record).toContainText("003");
  await page.keyboard.down("Space"); await expect(burst).toHaveAttribute("data-on"); await page.keyboard.up("Space"); await expect(burst).not.toHaveAttribute("data-on");
  await page.getByRole("tab", { name: "Serial" }).click();
  await page.getByLabel("Serial number").fill(""); await page.keyboard.type("F P"); await expect(page.getByLabel("Serial number")).toHaveValue("F P"); await expect(record).toContainText("003");
});
test("the front page works without WebGL and stands still when motion is reduced", async ({ browser }) => {
  const plain = await browser.newPage(); await plain.addInitScript(() => { HTMLCanvasElement.prototype.getContext = () => null; });
  await plain.goto("/"); await expect(plain.getByRole("heading", { level: 1 })).toBeVisible(); await expect(plain.getByRole("button", { name: "Change the shape" })).toHaveCount(0);
  const still = await (await browser.newContext({ reducedMotion: "reduce" })).newPage(); await still.goto("/");
  await still.getByRole("button", { name: "Change the shape" }).click(); await expect(still.locator(".cells-meta")).toContainText("002");
  const lit = still.locator(".cells-gauge span").last(), first = await lit.textContent(); await still.waitForTimeout(700); await expect(lit).toHaveText(first!);
});
