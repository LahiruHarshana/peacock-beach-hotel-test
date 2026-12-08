import { expect, test } from "@playwright/test";

const paths = ["/admin/staff", "/admin/staff/overview", "/admin/staff/roles", "/admin/account/security"];

for (const path of paths) {
  for (const width of [1440, 768, 393]) {
    test(`staff layout ${path} @ ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(path);
      await expect(page.locator("body")).toBeVisible();
      await page.screenshot({
        path: `tests/e2e/screenshots/staff-${path.replace(/\//g, "_")}-${width}.png`,
        fullPage: true,
      });
    });
  }
}

test("staff dark theme snapshot", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/admin/staff");
  await page.evaluate(() => document.documentElement.classList.add("dark"));
  await page.screenshot({ path: "tests/e2e/screenshots/staff-directory-dark-1280.png", fullPage: true });
});