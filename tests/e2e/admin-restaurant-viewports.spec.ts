import { expect, test } from "@playwright/test";

const routes = [
  "/admin/dining/reservations",
  "/admin/dining/floor-plan",
  "/admin/dining/orders",
  "/admin/dining/kitchen",
  "/admin/dining/menu",
  "/admin/dining/reports",
];

const widths = [1440, 1280, 1024, 768, 393] as const;

for (const width of widths) {
  test.describe(`Restaurant admin viewports @ ${width}px`, () => {
    for (const route of routes) {
      test(`${route} renders without horizontal overflow`, async ({ page }) => {
        await page.setViewportSize({ width, height: width < 768 ? 844 : 900 });
        await page.goto(route);
        await expect(page.locator("body")).toBeVisible();
        const scrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);
        const clientWidth = await page.evaluate(() => document.documentElement.clientWidth);
        expect(scrollWidth).toBeLessThanOrEqual(clientWidth + 2);
        await page.screenshot({
          path: `tests/e2e/screenshots/restaurant-${width}-${route.replace(/\//g, "_")}.png`,
          fullPage: true,
        });
      });
    }
  });
}