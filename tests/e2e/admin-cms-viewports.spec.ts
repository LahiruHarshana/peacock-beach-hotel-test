import { expect, test } from "@playwright/test";

const widths = [1440, 1280, 1024, 768, 393] as const;
const cmsPaths = [
  { path: "/admin/content/drafts", heading: /draft/i },
  { path: "/admin/content/publishing", heading: /Publishing Center/i },
  { path: "/admin/content/revisions", heading: /Revision history/i },
] as const;

for (const width of widths) {
  for (const { path, heading } of cmsPaths) {
    test(`CMS ${path} at ${width}px light theme`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.emulateMedia({ colorScheme: "light" });
      await page.goto(path);
      await expect(page.getByRole("heading", { name: heading })).toBeVisible({ timeout: 20_000 });
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 4);
      expect(overflow).toBe(true);
      await page.screenshot({
        path: `test-results/cms-viewport-${width}-light${path.replaceAll("/", "-")}.png`,
        fullPage: true,
      });
    });

    test(`CMS ${path} at ${width}px dark theme`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.emulateMedia({ colorScheme: "dark" });
      await page.goto(path);
      await expect(page.getByRole("heading", { name: heading })).toBeVisible({ timeout: 20_000 });
      await page.screenshot({
        path: `test-results/cms-viewport-${width}-dark${path.replaceAll("/", "-")}.png`,
        fullPage: true,
      });
    });
  }
}