import { test as setup } from "@playwright/test";
import { loginAsAdmin } from "./admin-auth-helpers";

const authFile = "tests/e2e/.auth/admin.json";

setup("authenticate admin", async ({ page }) => {
  await loginAsAdmin(page);
  await page.context().storageState({ path: authFile });
});