import { test as setup } from "@playwright/test";
import { loginAsAdmin, loginAsStaff } from "./admin-auth-helpers";

const ownerAuthFile = "tests/e2e/.auth/admin.json";
const editorAuthFile = "tests/e2e/.auth/editor.json";
const guestRelationsAuthFile = "tests/e2e/.auth/guest-relations.json";
const reviewModeratorAuthFile = "tests/e2e/.auth/review-moderator.json";

setup("authenticate admin", async ({ page }) => {
  await loginAsAdmin(page);
  await page.context().storageState({ path: ownerAuthFile });
});

setup("authenticate editor", async ({ page }) => {
  const email = process.env.E2E_EDITOR_EMAIL?.trim();
  const password = process.env.E2E_EDITOR_PASSWORD;
  setup.skip(!email || !password, "Editor e2e credentials missing");
  await loginAsStaff(page, email!, password!);
  await page.context().storageState({ path: editorAuthFile });
});

setup("authenticate guest relations", async ({ page }) => {
  const email = process.env.E2E_GUEST_RELATIONS_EMAIL?.trim();
  const password = process.env.E2E_GUEST_RELATIONS_PASSWORD;
  setup.skip(!email || !password, "Set E2E_GUEST_RELATIONS_EMAIL / E2E_GUEST_RELATIONS_PASSWORD");
  await loginAsStaff(page, email!, password!);
  await page.context().storageState({ path: guestRelationsAuthFile });
});

setup("authenticate review moderator", async ({ page }) => {
  const email = process.env.E2E_REVIEW_MODERATOR_EMAIL?.trim();
  const password = process.env.E2E_REVIEW_MODERATOR_PASSWORD;
  setup.skip(!email || !password, "Set E2E_REVIEW_MODERATOR_EMAIL / E2E_REVIEW_MODERATOR_PASSWORD");
  await loginAsStaff(page, email!, password!);
  await page.context().storageState({ path: reviewModeratorAuthFile });
});