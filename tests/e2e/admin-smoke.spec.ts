import { test, expect } from "@playwright/test";

test.describe("admin smoke", () => {
  test("login page renders", async ({ page }) => {
    await page.goto("/admin/login");
    await expect(page.getByRole("heading", { name: /Peacock Beach Hotel/i })).toBeVisible();
    await expect(page.getByLabel("Email")).toBeVisible();
    await expect(page.getByRole("textbox", { name: "Password" })).toBeVisible();
  });

  test("enquiries API requires authentication", async ({ request }) => {
    const res = await request.get("/api/admin/enquiries");
    expect(res.status()).toBe(401);
  });

  test("unauthenticated dashboard redirects to login", async ({ page }) => {
    await page.goto("/admin");
    await expect(page).toHaveURL(/\/admin\/login/);
  });

});

test.describe("public regression", () => {
  test("english homepage renders", async ({ page }) => {
    await page.goto("/en");
    await expect(page.locator("body")).toBeVisible();
  });

  test("russian homepage renders", async ({ page }) => {
    await page.goto("/ru");
    await expect(page.locator("body")).toBeVisible();
  });
});