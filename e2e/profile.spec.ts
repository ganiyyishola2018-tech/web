import { expect, type Page, test } from "@playwright/test";
import { person } from "./helpers";
const FACE = "brand/photos/register.jpg";
const loaded = (page: Page, name: string) => expect.poll(() => page.getByRole("img", { name }).evaluate((i: HTMLImageElement) => i.complete && i.naturalWidth)).toBe(640);
test("she adds her own photo, and it becomes the picture on her home screen", async ({ browser }) => {
  const p = await person(browser, "Ngozi", { width: 393, height: 851 }), page = p.page, other = await person(browser, "Musa");
  await page.goto("/home");
  await page.getByLabel("Add your photo").setInputFiles(FACE);
  const box = page.getByRole("dialog", { name: "Move and zoom" }), pic = box.locator("img");
  await expect(box).toBeVisible();
  const style = () => pic.getAttribute("style"), before = await style();
  await box.getByLabel("Zoom").fill("2"); expect(await style()).not.toBe(before);
  const zoomed = await style(), at = (await pic.locator("..").boundingBox())!;
  await page.mouse.move(at.x + 150, at.y + 150); await page.mouse.down(); await page.mouse.move(at.x + 190, at.y + 190, { steps: 4 }); await page.mouse.up();
  await expect.poll(style).not.toBe(zoomed);
  const dragged = await style(); await box.getByRole("group").press("ArrowDown"); await expect.poll(style).not.toBe(dragged);
  await box.getByRole("button", { name: "Save photo" }).click();
  await expect(box).toBeHidden(); await loaded(page, "Your profile photo");
  await expect(page.getByRole("banner").getByRole("link", { name: "Your profile" }).locator("img")).toBeVisible();
  // Nobody else can open it, signed in or not.
  const src = (await page.getByRole("img", { name: "Your profile photo" }).getAttribute("src"))!;
  expect((await other.page.request.get(src)).status()).toBe(404);
  expect((await (await browser.newContext()).request.get(`http://localhost:3100${src}`)).status()).toBe(401);
  await page.goto("/profile"); await page.getByRole("button", { name: "Remove photo" }).click();
  await expect(page.getByLabel("Add a profile photo")).toBeAttached();
  await page.goto("/home"); await expect(page.getByText("Add your photo")).toBeVisible();
  expect((await page.request.get(src)).status()).toBe(404);
});
test("a file that is not a photo is explained, not saved", async ({ browser }) => {
  const { page } = await person(browser, "Tunde"); await page.goto("/profile");
  await page.getByLabel("Add a profile photo").setInputFiles({ name: "x.png", mimeType: "image/png", buffer: Buffer.from("not a picture") });
  await expect(page.getByRole("alert").filter({ hasText: "We could not open that photo" })).toBeVisible();
});
