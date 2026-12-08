import { expect, test } from "@playwright/test";

const widths = [1440, 1280, 1024, 768, 393] as const;
const notificationPaths = [
  { path: "/admin/notifications", heading: "Notifications" },
  { path: "/admin/notifications/preferences", heading: "Notification preferences" },
  { path: "/admin/notifications/rules", heading: "Notification rules" },
  { path: "/admin/notifications/delivery", heading: "Delivery history" },
  { path: "/admin/notifications/health", heading: "System health" },
] as const;

for (const theme of ["light", "dark"] as const) {
  for (const width of widths) {
    test(`${theme} theme notification surfaces at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.emulateMedia({ colorScheme: theme });
      await page.goto("/admin/notifications");
      await expect(page.getByRole("button", { name: /Notifications,/ })).toBeVisible();
      await page.getByRole("button", { name: /Notifications,/ }).click();
      await page.screenshot({
        path: `tests/e2e/screenshots/notifications-bell-${theme}-${width}.png`,
      });

      for (const route of notificationPaths) {
        await page.goto(route.path);
        await expect(page.getByRole("heading", { name: route.heading })).toBeVisible();
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 2);
        expect(overflow).toBe(true);
      }
      await page.screenshot({
        path: `tests/e2e/screenshots/notifications-inbox-${theme}-${width}.png`,
        fullPage: true,
      });
    });
  }
}