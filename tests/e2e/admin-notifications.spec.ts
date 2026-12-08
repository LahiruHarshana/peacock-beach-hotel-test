import { test, expect } from "@playwright/test";

test.describe("admin notifications", () => {
  test("bell and inbox load for OWNER", async ({ page }) => {
    await page.goto("/admin/notifications");
    await expect(page.getByRole("heading", { name: "Notifications" })).toBeVisible();
    await expect(page.getByLabel(/Notifications/)).toBeVisible();
  });

  test("summary API returns unread envelope", async ({ page, request }) => {
    await page.goto("/admin");
    const cookies = await page.context().cookies();
    const cookieHeader = cookies.map((c) => `${c.name}=${c.value}`).join("; ");
    const res = await request.get("/api/admin/notifications/summary", {
      headers: { cookie: cookieHeader },
    });
    expect(res.ok()).toBeTruthy();
    const json = await res.json();
    expect(json.ok).toBe(true);
    expect(typeof json.data.unread).toBe("number");
  });
});