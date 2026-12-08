import { expect, test } from "@playwright/test";

test.describe("CMS content (authenticated OWNER)", () => {
  test("content studio loads with sections", async ({ page }) => {
    await page.goto("/admin/content");
    await expect(page.getByRole("heading", { name: /Website Content Studio/i })).toBeVisible();
    await expect(page.getByText(/repository media|homepage/i).first()).toBeVisible();
  });

  test("drafts list page loads", async ({ page }) => {
    await page.goto("/admin/content/drafts");
    await expect(page.getByRole("heading", { name: /draft/i })).toBeVisible();
  });

  test("translations center lists entities", async ({ page }) => {
    await page.goto("/admin/content/translations");
    await expect(page.getByRole("heading", { name: /Translation Center/i })).toBeVisible();
    await expect(page.getByRole("main").getByText(/EN\/RU fields only/i).first()).toBeVisible({ timeout: 25_000 });
  });

  test("publishing center loads", async ({ page }) => {
    await page.goto("/admin/content/publishing");
    await expect(page.getByRole("heading", { name: /Publishing Center/i })).toBeVisible();
    await expect(
      page.getByRole("main").getByText(/Publish updates database-backed entities only/i).first(),
    ).toBeVisible({ timeout: 15_000 });
  });

  test("revisions workspace loads", async ({ page }) => {
    await page.goto("/admin/content/revisions");
    await expect(page.getByRole("heading", { name: /^Revision history$/i })).toBeVisible();
    await expect(page.getByRole("main").getByText(/Includes CMS publishes/i).first()).toBeVisible({
      timeout: 15_000,
    });
  });
});