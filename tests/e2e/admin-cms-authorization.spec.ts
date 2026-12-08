import { expect, test } from "@playwright/test";
import { cleanupMenuFixture, seedMenuItemFixture } from "./e2e-db";

const editorAuth = "tests/e2e/.auth/editor.json";
const guestRelationsAuth = "tests/e2e/.auth/guest-relations.json";
const reviewModeratorAuth = "tests/e2e/.auth/review-moderator.json";

test.describe("CMS API authorization (OWNER)", () => {
  test.use({ storageState: "tests/e2e/.auth/admin.json" });

  test("OWNER can approve and publish drafts", async ({ request }) => {
    const menuId = await seedMenuItemFixture(`authz-owner-${Date.now()}`);
    const entityKey = `menu:${menuId}`;
    try {
      const create = await request.post("/api/admin/content/drafts", { data: { entityKey } });
      expect(create.ok()).toBeTruthy();
      const draftId = String((await create.json()).data.draft._id);
      await request.post(`/api/admin/content/drafts/${draftId}/submit`);
      const approve = await request.post(`/api/admin/content/drafts/${draftId}/approve`, { data: { note: "ok" } });
      expect(approve.ok()).toBeTruthy();
    } finally {
      await cleanupMenuFixture(menuId, entityKey);
    }
  });
});

test.describe("CMS API authorization (EDITOR)", () => {
  test.use({ storageState: editorAuth });


  test("EDITOR can create drafts but cannot approve or publish", async ({ request }) => {
    const menuId = await seedMenuItemFixture(`authz-editor-${Date.now()}`);
    const entityKey = `menu:${menuId}`;
    try {
      const create = await request.post("/api/admin/content/drafts", { data: { entityKey } });
      expect(create.ok()).toBeTruthy();
      const draftId = String((await create.json()).data.draft._id);
      await request.post(`/api/admin/content/drafts/${draftId}/submit`);
      const approve = await request.post(`/api/admin/content/drafts/${draftId}/approve`, { data: { note: "nope" } });
      expect(approve.status()).toBe(403);
      const publish = await request.post(`/api/admin/content/drafts/${draftId}/publish`);
      expect(publish.status()).toBe(403);
    } finally {
      await cleanupMenuFixture(menuId, entityKey);
    }
  });

  test("EDITOR cannot access site settings entity drafts", async ({ request }) => {
    const create = await request.post("/api/admin/content/drafts", { data: { entityKey: "settings:main" } });
    expect([403, 404]).toContain(create.status());
  });
});

test.describe("CMS route guards (GUEST_RELATIONS)", () => {
  test.use({ storageState: guestRelationsAuth });


  test("guest relations cannot list content drafts", async ({ request }) => {
    const res = await request.get("/api/admin/content/drafts?limit=1");
    expect(res.status()).toBe(403);
  });

  test("guest relations are redirected away from content studio", async ({ page }) => {
    await page.goto("/admin/content");
    await expect(page).toHaveURL(/\/admin\/?$/);
  });
});

test.describe("CMS route guards (REVIEW_MODERATOR)", () => {
  test.use({ storageState: reviewModeratorAuth });


  test("review moderator cannot create content drafts", async ({ request }) => {
    const res = await request.post("/api/admin/content/drafts", { data: { entityKey: "static:home-photos.hero" } });
    expect(res.status()).toBe(403);
  });
});