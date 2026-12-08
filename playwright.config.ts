// CI installs Chromium with `pnpm exec playwright install --with-deps chromium`.
// A machine-local PLAYWRIGHT_BROWSERS_PATH is a developer workaround only. This config does not set it.
import { existsSync, readFileSync } from "node:fs";
import { parse } from "dotenv";
import { defineConfig, devices } from "@playwright/test";

if (existsSync(".env.local")) {
  const parsed = parse(readFileSync(".env.local", "utf8"));
  for (const [key, value] of Object.entries(parsed)) {
    if (process.env[key] === undefined) process.env[key] = value;
  }
}
import { resolveIsolatedTestDatabase } from "./src/lib/security/test-database";
import { applyE2eRoleEnvDefaults } from "./tests/e2e/e2e-role-credentials";

process.env.MONGODB_URI_TEST ??= "mongodb://127.0.0.1:27018/?replicaSet=rs0";
applyE2eRoleEnvDefaults();
const isolated = resolveIsolatedTestDatabase("e2e");
const e2eSecret = "e2e-only-auth-secret-not-for-production-xx";
const e2ePort = process.env.PLAYWRIGHT_PORT ?? "3099";
const baseURL = `http://127.0.0.1:${e2ePort}`;
const reuseServer = process.env.PLAYWRIGHT_REUSE_SERVER === "1";
/** `next dev` allows one instance per repo; Playwright defaults to `pnpm start` on a separate port. */
const useStartServer = process.env.CI === "1" || process.env.PLAYWRIGHT_USE_START === "1" || !reuseServer;

export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: false,
  workers: process.env.CI ? 1 : undefined,
  globalSetup: "./tests/e2e/global-setup.ts",
  timeout: 60_000,
  use: {
    baseURL,
    trace: "on-first-retry",
  },
  projects: [
    { name: "setup", testMatch: /auth\.setup\.ts/ },
    {
      name: "chromium",
      testIgnore: [
        /auth\.setup\.ts/,
        /admin-(authenticated|analytics|notifications|notifications-viewports|crm-workflows|content-cms|cms-workflows|cms-authorization|cms-viewports|restaurant-ops|reservation-workflows|food-service-workflows|restaurant-roles|restaurant-viewports|media-workspace|media-mutations|media-viewports|staff-workflows|staff-viewports)\.spec\.ts/,
      ],
      use: { ...devices["Desktop Chrome"] },
    },
    {
      name: "chromium-authenticated",
      testMatch: /admin-(authenticated|analytics|notifications|notifications-viewports|crm-workflows|content-cms|cms-workflows|cms-authorization|cms-viewports|restaurant-ops|reservation-workflows|food-service-workflows|restaurant-roles|restaurant-viewports|media-workspace|media-mutations|media-viewports|staff-workflows|staff-viewports)\.spec\.ts/,
      use: {
        ...devices["Desktop Chrome"],
        storageState: "tests/e2e/.auth/admin.json",
      },
      dependencies: ["setup"],
    },
    {
      name: "chromium-cms-authz",
      testMatch: /admin-cms-authorization\.spec\.ts/,
      use: { ...devices["Desktop Chrome"] },
      dependencies: ["setup"],
    },
  ],
  webServer: {
    command: useStartServer ? `PORT=${e2ePort} pnpm start` : `PORT=${e2ePort} pnpm dev`,
    url: baseURL,
    timeout: process.env.CI ? 120_000 : 90_000,
    reuseExistingServer: reuseServer,
    env: {
      ...process.env,
      APP_URL: baseURL,
      PEACOCK_ENV: "development",
      PEACOCK_PROTECT_SHARED_MEDIA: "1",
      MONGODB_URI: isolated.uri,
      MONGODB_URI_TEST: isolated.uri,
      MONGODB_DB: isolated.dbName,
      AUTH_SECRET: e2eSecret,
      CLOUDINARY_CLOUD_NAME: "ci-test",
      CLOUDINARY_API_KEY: "ci-test-key",
      CLOUDINARY_API_SECRET: "ci-test-secret",
      TRUSTED_PROXY_HOPS: "0",
      NODE_ENV: "development",
      PEACOCK_NOTIFICATION_PROCESSOR_SECRET:
        process.env.PEACOCK_NOTIFICATION_PROCESSOR_SECRET ?? "e2e-notification-processor-secret",
      PEACOCK_LEGACY_JWT_ALLOW: "0",
    },
  },
});
