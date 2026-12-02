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

const isolated = resolveIsolatedTestDatabase("e2e");
const e2eSecret = "e2e-only-auth-secret-not-for-production-xx";
const e2ePort = process.env.PLAYWRIGHT_PORT ?? "3000";
const baseURL = `http://127.0.0.1:${e2ePort}`;

export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: false,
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
      testIgnore: [/auth\.setup\.ts/, /admin-authenticated\.spec\.ts/],
      use: { ...devices["Desktop Chrome"] },
    },
    {
      name: "chromium-authenticated",
      testMatch: /admin-(authenticated|crm-workflows|content-cms)\.spec\.ts/,
      use: {
        ...devices["Desktop Chrome"],
        storageState: "tests/e2e/.auth/admin.json",
      },
      dependencies: ["setup"],
    },
  ],
  webServer: {
    command: process.env.CI
      ? `PORT=${e2ePort} pnpm start`
      : `PORT=${e2ePort} pnpm dev`,
    url: baseURL,
    timeout: process.env.CI ? 120_000 : 60_000,
    reuseExistingServer: !process.env.CI,
    env: {
      ...process.env,
      APP_URL: baseURL,
      PEACOCK_ENV: "development",
      PEACOCK_PROTECT_SHARED_MEDIA: "1",
      MONGODB_URI: isolated.uri,
      MONGODB_DB: isolated.dbName,
      AUTH_SECRET: e2eSecret,
      CLOUDINARY_CLOUD_NAME: "ci-test",
      CLOUDINARY_API_KEY: "ci-test-key",
      CLOUDINARY_API_SECRET: "ci-test-secret",
      TRUSTED_PROXY_HOPS: "0",
      NODE_ENV: "development",
    },
  },
});
