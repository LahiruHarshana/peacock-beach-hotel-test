import { expect, test } from "@playwright/test";
import { loginAsStaff } from "./admin-auth-helpers";
import { E2E_EDITOR_EMAIL, E2E_EDITOR_PASSWORD } from "./e2e-role-credentials";

test.describe("Staff management (OWNER)", () => {
  test("overview and directory APIs respond", async ({ page }) => {
    const overview = await page.request.get("/api/admin/staff/overview");
    expect(overview.status()).toBe(200);
    const list = await page.request.get("/api/admin/staff?page=1");
    expect(list.status()).toBe(200);
    const roles = await page.request.get("/api/admin/staff/roles");
    expect(roles.status()).toBe(200);
  });

  test("staff UI routes render", async ({ page }) => {
    await page.goto("/admin/staff/overview");
    await expect(page.getByRole("heading", { name: /Staff overview/i })).toBeVisible();
    await page.goto("/admin/staff");
    await expect(page.getByRole("heading", { name: /Staff directory/i })).toBeVisible();
    await page.goto("/admin/staff/roles");
    await expect(page.getByRole("heading", { name: /Roles & permissions/i })).toBeVisible();
    await page.goto("/admin/account/security");
    await expect(page.getByRole("heading", { name: /Account security/i })).toBeVisible();
  });

  test("EDITOR cannot list staff", async ({ page }) => {
    test.skip(!E2E_EDITOR_EMAIL || !E2E_EDITOR_PASSWORD, "Editor credentials missing");
    await loginAsStaff(page, E2E_EDITOR_EMAIL, E2E_EDITOR_PASSWORD);
    const res = await page.request.get("/api/admin/staff");
    expect(res.status()).toBe(403);
  });
});