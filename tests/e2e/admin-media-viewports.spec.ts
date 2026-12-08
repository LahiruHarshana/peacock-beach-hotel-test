import { expect, test } from "@playwright/test";

const widths = [1440, 1280, 1024, 768, 393] as const;

for (const width of widths) {
  test(`media library at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/admin/media");
    await expect(page.getByRole("heading", { name: /^Media$/ })).toBeVisible();
    await page.screenshot({
      path: `tests/e2e/screenshots/media-library-${width}.png`,
      fullPage: true,
    });
  });
}

test("media collections and archive workspaces", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/admin/media/collections");
  await expect(page.getByRole("heading", { name: "Collections" })).toBeVisible();
  await page.screenshot({ path: "tests/e2e/screenshots/media-collections-1280.png", fullPage: true });
  await page.goto("/admin/media/archive");
  await expect(page.getByRole("heading", { name: "Archive" })).toBeVisible();
  await page.screenshot({ path: "tests/e2e/screenshots/media-archive-1280.png", fullPage: true });
});