import { type Page, expect, test } from "@playwright/test";

export function requireE2ECredentials(): { email: string; password: string } {
  const email = process.env.E2E_ADMIN_EMAIL?.trim();
  const password = process.env.E2E_ADMIN_PASSWORD;
  test.skip(!email || !password, "Set E2E_ADMIN_EMAIL and E2E_ADMIN_PASSWORD in .env.local");
  return { email: email!, password: password! };
}

export async function loginAsStaff(page: Page, email: string, password: string) {
  await page.goto("/admin/login");
  await page.getByLabel("Email").fill(email);
  await page.getByRole("textbox", { name: "Password" }).fill(password);
  await page.getByRole("button", { name: /sign in/i }).click();
  const invalid = page.getByText(/Invalid email or password|Too many sign-in attempts/i);
  if (await invalid.isVisible({ timeout: 2_000 }).catch(() => false)) {
    const msg = await invalid.textContent();
    throw new Error(msg ?? "Sign-in failed");
  }
  await expect(page).toHaveURL(/\/admin(\/)?$/, { timeout: 20_000 });
  await expect(page.getByRole("heading", { name: /^Dashboard$/i })).toBeVisible({ timeout: 15_000 });
}

export async function loginAsAdmin(page: Page) {
  const { email, password } = requireE2ECredentials();
  await loginAsStaff(page, email, password);
}

export async function expectAdminHeading(page: Page, name: RegExp | string) {
  await expect(page.getByRole("heading", { name })).toBeVisible();
}