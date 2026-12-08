import { expect, test } from "@playwright/test";

test.describe("Media DAM workspace", () => {
  test("overview and library navigation", async ({ page }) => {
    await page.goto("/admin/media/overview");
    await expect(page.getByRole("heading", { name: /Media/i }).first()).toBeVisible();
    await expect(page.getByRole("navigation", { name: "Media workspace" })).toBeVisible();
    await page.getByRole("link", { name: "Library", exact: true }).click();
    await expect(page).toHaveURL(/\/admin\/media$/);
  });

  test("website originals workspace lists slot mappings", async ({ page }) => {
    await page.goto("/admin/media/website-assets");
    await expect(page.getByText(/slot/i).first()).toBeVisible({ timeout: 15_000 });
  });

  test("media overview API returns metrics", async ({ request }) => {
    const res = await request.get("/api/admin/media/overview");
    expect(res.status()).toBe(200);
    const json = await res.json();
    expect(json.ok).toBe(true);
    expect(json.data?.totals).toBeTruthy();
  });
});