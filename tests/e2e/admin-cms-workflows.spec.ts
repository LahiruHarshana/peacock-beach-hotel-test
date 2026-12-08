import { expect, test } from "@playwright/test";
import { COLLECTIONS } from "@/lib/db/collections";
import { cleanupMenuFixture, readLiveMenuRu, seedMenuItemFixture, withE2eDb } from "./e2e-db";

const fixturePrefix = `e2e-cms-${Date.now()}`;

test.describe.serial("CMS menu publishing workflow (OWNER)", () => {
  let menuId = "";
  let draftId = "";
  const entityKey = () => `menu:${menuId}`;

  test.beforeAll(async () => {
    menuId = await seedMenuItemFixture(fixturePrefix);
  });

  test.afterAll(async () => {
    if (menuId) await cleanupMenuFixture(menuId, entityKey());
  });

  test("creates draft via API without mutating live content", async ({ request }) => {
    const create = await request.post("/api/admin/content/drafts", {
      data: { entityKey: entityKey() },
    });
    expect(create.ok()).toBeTruthy();
    const body = await create.json();
    draftId = String(body.data.draft._id);
    expect(await readLiveMenuRu(menuId)).toBe("Старое");
  });

  test("edits bilingual fields, saves, and compares to live", async ({ page }) => {
    await page.goto(`/admin/content/drafts/${draftId}`);
    await expect(page.locator('input[name="name-ru"]')).toBeVisible({ timeout: 20_000 });
    const ruField = page.locator('input[name="name-ru"]');
    await ruField.fill("Черновик RU");
    await page.getByRole("button", { name: "Save draft" }).click();
    await expect(page.getByText("Draft saved")).toBeVisible({ timeout: 15_000 });
    expect(await readLiveMenuRu(menuId)).toBe("Старое");

    await page.getByRole("button", { name: "Compare to live" }).click();
    await expect(page.getByText(/changed|different|draft|live/i).first()).toBeVisible({ timeout: 10_000 });
  });

  test("submits, requests changes, re-approves, and invalidates approval on edit", async ({ page, request }) => {
    await request.post(`/api/admin/content/drafts/${draftId}/submit`);
    const changes = await request.post(`/api/admin/content/drafts/${draftId}/request-changes`, {
      data: { note: "Please refine RU copy" },
    });
    expect(changes.ok()).toBeTruthy();
    await request.post(`/api/admin/content/drafts/${draftId}/submit`);
    await request.post(`/api/admin/content/drafts/${draftId}/approve`, { data: { note: "ok" } });

    await page.goto(`/admin/content/drafts/${draftId}`);
    await expect(page.locator('input[name="name-ru"]')).toBeVisible({ timeout: 20_000 });
    await page.locator('input[name="name-ru"]').fill("После одобрения");
    await page.getByRole("button", { name: "Save draft" }).click();
    await expect(page.getByText("Draft saved")).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText("Draft", { exact: true })).toBeVisible({ timeout: 15_000 });
  });

  test("rejects stale draft version conflicts", async ({ request }) => {
    const detail = await request.get(`/api/admin/content/drafts/${draftId}/detail`);
    const json = await detail.json();
    const version = json.data.draft.version as number;
    const stale = await request.patch(`/api/admin/content/drafts/${draftId}`, {
      data: {
        version: version - 1,
        mediaFields: json.data.draft.mediaFields,
        translationFields: json.data.draft.translationFields,
      },
    });
    expect(stale.status()).toBe(409);
  });

  test("publishes through publishing center and creates revision history", async ({ page, request }) => {
    await page.goto(`/admin/content/drafts/${draftId}`);
    await page.getByRole("button", { name: "Submit for review" }).click();
    await expect(page.getByText("In review", { exact: true })).toBeVisible({ timeout: 15_000 });
    await page.getByRole("button", { name: "Approve" }).click();
    await expect(page.getByText("Approved", { exact: true })).toBeVisible({ timeout: 15_000 });

    await page.goto(`/admin/content/publishing?draft=${draftId}`);
    await expect(page.getByText(/Publication readiness:\s*Ready/i)).toBeVisible({ timeout: 20_000 });
    await page.getByRole("button", { name: "Publish approved" }).click();
    await page.getByRole("button", { name: "Publish", exact: true }).click();
    await expect(page.getByText("Workflow updated")).toBeVisible({ timeout: 20_000 });

    await expect.poll(() => readLiveMenuRu(menuId), { timeout: 15_000 }).toBe("После одобрения");

    const revRes = await request.get(`/api/admin/content/revisions?entityKey=${encodeURIComponent(entityKey())}`);
    expect(revRes.ok()).toBeTruthy();
    const revJson = await revRes.json();
    expect((revJson.data?.items ?? []).length).toBeGreaterThan(0);
  });

  test("restores a revision as private draft without overwriting live", async ({ page, request }) => {
    const revRes = await request.get(`/api/admin/content/revisions?entityKey=${encodeURIComponent(entityKey())}`);
    const revJson = await revRes.json();
    const revisions = (revJson.data?.items ?? []) as { _id: string }[];
    const revisionId = revisions[0]?._id;
    expect(revisionId).toBeTruthy();

    const restore = await request.post(`/api/admin/content/revisions/${revisionId}/restore`);
    expect(restore.ok()).toBeTruthy();
    const restoreJson = await restore.json();
    const restoredDraftId = String(restoreJson.data.draft._id);

    expect(await readLiveMenuRu(menuId)).toBe("После одобрения");

    await page.goto(`/admin/content/drafts/${restoredDraftId}`);
    await expect(page.locator('input[name="name-ru"]')).toBeVisible({ timeout: 20_000 });
    await expect(page.getByText(/DRAFT/i).first()).toBeVisible();

    await withE2eDb(async (db) => {
      const live = await db.collection(COLLECTIONS.menuItems).findOne({ _id: new (await import("mongodb")).ObjectId(menuId) });
      expect(live?.name?.ru).toBe("После одобрения");
    });
  });
});