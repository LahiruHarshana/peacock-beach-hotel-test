import { expect, test } from "@playwright/test";

test.describe("Restaurant operations (OWNER)", () => {
  test("overview API and page load", async ({ page, request }) => {
    const api = await request.get("/api/admin/dining/overview");
    expect(api.ok()).toBeTruthy();
    await page.goto("/admin/dining");
    await expect(page.getByRole("heading", { name: /Restaurant operations/i })).toBeVisible();
    await expect(page.getByText(/Reservations today/i)).toBeVisible();
  });

  test("floor plan logical view", async ({ page }) => {
    await page.goto("/admin/dining/floor-plan");
    await expect(page.getByRole("heading", { name: /Floor plan/i })).toBeVisible();
    await expect(page.getByText(/Logical floor view — table positions are not/i)).toBeVisible();
  });

  test("kitchen display polling notice", async ({ page }) => {
    await page.goto("/admin/dining/kitchen");
    await expect(page.getByRole("heading", { name: /Kitchen display/i })).toBeVisible();
    await expect(page.getByText(/Polling refresh/i)).toBeVisible({ timeout: 25_000 });
  });

  test("waitlist workspace", async ({ page }) => {
    await page.goto("/admin/dining/waitlist");
    await expect(page.getByRole("heading", { name: /Waiting list/i })).toBeVisible();
    await expect(page.getByRole("button", { name: /Add to queue/i })).toBeVisible();
  });
});