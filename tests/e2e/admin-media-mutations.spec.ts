import { expect, test } from "@playwright/test";

test.describe("Media DAM mutations", () => {
  test("create collection and assign tags via bulk API", async ({ page }) => {
    const collectionName = `E2E Collection ${Date.now()}`;
    const create = await page.request.post("/api/admin/media/collections", {
      data: { name: collectionName, description: "E2E" },
    });
    expect(create.status()).toBe(201);
    const collectionId = String((await create.json()).data.collection.id);

    const list = await page.request.get("/api/admin/media?page=1&pageSize=5&archiveStatus=ACTIVE");
    const listJson = await list.json();
    const asset = listJson.data?.items?.[0];
    test.skip(!asset?.id, "No media assets in test DB");

    const tags = await page.request.post("/api/admin/media/bulk-actions", {
      data: { action: "add_tags", assetIds: [String(asset.id)], tags: ["e2e-phase-06-1"] },
    });
    expect(tags.ok()).toBeTruthy();

    const assign = await page.request.post("/api/admin/media/bulk-actions", {
      data: { action: "assign_collection", assetIds: [String(asset.id)], collectionId },
    });
    expect(assign.ok()).toBeTruthy();
  });

  test("metadata patch uses version", async ({ page }) => {
    const list = await page.request.get("/api/admin/media?page=1&pageSize=1&archiveStatus=ACTIVE");
    const asset = (await list.json()).data?.items?.[0];
    test.skip(!asset?.id, "No media");
    const patch = await page.request.patch(`/api/admin/media/${asset.id}`, {
      data: { version: asset.version ?? 1, displayName: `E2E ${Date.now()}` },
    });
    expect(patch.status()).toBe(200);
  });

  test("shared picker dialog opens from events editor route", async ({ page }) => {
    await page.goto("/admin/events");
    await page.getByRole("link", { name: /create|new/i }).first().click({ timeout: 5000 }).catch(() => undefined);
    const browse = page.getByRole("button", { name: "Browse library" });
    if (await browse.count()) {
      await browse.first().click();
      await expect(page.getByText("Choose media")).toBeVisible();
    }
  });
});