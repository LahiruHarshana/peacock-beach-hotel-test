import { describe, expect, it, afterEach } from "vitest";
import { getEnv, resetServerEnvCache } from "@/lib/env";

const base = {
  NODE_ENV: "production",
  PEACOCK_ENV: "production",
  APP_URL: "https://example.com",
  MONGODB_URI: "mongodb://127.0.0.1:27018/peacock_beach_prod?replicaSet=rs0",
  MONGODB_DB: "peacock_beach_prod",
  AUTH_SECRET: "production-test-auth-secret-32chars-minimum",
  CLOUDINARY_CLOUD_NAME: "x",
  CLOUDINARY_API_KEY: "x",
  CLOUDINARY_API_SECRET: "x",
};

describe("production env isolation", () => {
  afterEach(() => {
    resetServerEnvCache();
    delete process.env.CI;
    delete process.env.PEACOCK_USE_TEST_MONGO;
    delete process.env.MONGODB_URI_TEST;
  });

  it("refuses test Mongo flags in production runtime", () => {
    Object.assign(process.env, base);
    process.env.CI = "1";
    process.env.MONGODB_URI_TEST = "mongodb://127.0.0.1:27018/?replicaSet=rs0";
    expect(() => getEnv()).toThrow(/Production runtime cannot set CI=1/);
  });
});