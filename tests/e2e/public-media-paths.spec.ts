import { test, expect } from "@playwright/test";

test.describe("Public media path regression", () => {
  test("home hero still serves original local photograph", async ({ page }) => {
    await page.goto("/en");
    const heroImg = page.locator("[data-hero-media] img").first();
    await expect(heroImg).toBeVisible();
    const src = await heroImg.getAttribute("src");
    expect(src).toContain("balcony-freestanding-tub");
  });
});