import { expect, test } from "@playwright/test";

test.describe("Restaurant reservation workflows (OWNER)", () => {
  test("create reservation from admin UI", async ({ page }) => {
    await page.goto("/admin/dining/reservations");
    await expect(page.getByRole("heading", { name: "Reservations", exact: true })).toBeVisible();
    await page.getByRole("button", { name: /New reservation/i }).click();
    await page.getByPlaceholder("Guest name").fill("E2E Reservation Guest");
    await page.getByPlaceholder("Email").fill("e2e-reservation@example.com");
    await page.getByPlaceholder("Phone").fill("+94771234001");
    let chosen: { time: string; tables: Array<{ id: string }> } | null = null;
    let dateValue = "";
    for (let dayOffset = 14; dayOffset <= 35 && !chosen; dayOffset += 1) {
      const date = new Date();
      date.setUTCDate(date.getUTCDate() + dayOffset);
      dateValue = date.toISOString().slice(0, 10);
      const availability = await page.request.get(`/api/dining/availability?date=${dateValue}&guests=2`);
      const slots = await availability.json();
      const entries = (slots.data?.slots ?? []) as Array<{
        time: string;
        tables: Array<{ id: string }>;
      }>;
      chosen = entries.find((entry) => entry.tables?.length > 0) ?? null;
    }
    test.skip(!chosen, "No availability slots in 14–35 day window");
    const slot = chosen!;
    await page.locator('input[name="date"]').fill(dateValue);
    await page.locator('select[name="time"]').waitFor({ state: "visible" });
    await page.locator('select[name="time"]').selectOption(slot.time);
    await page.locator('select[name="tableId"]').selectOption(slot.tables[0].id);
    await page.getByRole("button", { name: /Create reservation/i }).click();
    await expect(page.getByText(/Reservation .+ created/i)).toBeVisible({ timeout: 15_000 });
  });
});