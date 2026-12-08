import "server-only";
import { z } from "zod";
import { assertProductionConfiguration } from "@/lib/security/database-target";

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  APP_URL: z.string().url(),
  MONGODB_URI: z.string().min(1),
  MONGODB_DB: z.string().min(1),
  AUTH_SECRET: z.string().min(32),
  CLOUDINARY_CLOUD_NAME: z.string().min(1),
  CLOUDINARY_API_KEY: z.string().min(1),
  CLOUDINARY_API_SECRET: z.string().min(1),
  BOOTSTRAP_ADMIN_EMAIL: z.string().email().optional(),
  TRUSTED_PROXY_HOPS: z
    .enum(["0", "1", "2", "3", "4", "5"])
    .default("0")
    .transform((value) => Number(value)),
});

export type ServerEnv = z.infer<typeof envSchema>;

let cached: ServerEnv | null = null;

/** Clears parsed env cache (integration / e2e harnesses that mutate process.env). */
export function resetServerEnvCache(): void {
  cached = null;
}

function resolvedMongoUri(fallback: string): string {
  const testUri = process.env.MONGODB_URI_TEST?.trim();
  const productionRuntime = process.env.PEACOCK_ENV === "production" && process.env.NODE_ENV === "production";
  if (productionRuntime && (process.env.PEACOCK_USE_TEST_MONGO === "1" || process.env.CI === "1")) {
    throw new Error(
      "Production runtime cannot set CI=1 or PEACOCK_USE_TEST_MONGO=1. Isolated Mongo is for builds and tests only.",
    );
  }
  if (testUri && !productionRuntime && (process.env.PEACOCK_USE_TEST_MONGO === "1" || process.env.CI === "1")) {
    return testUri;
  }
  return fallback;
}

export function getEnv(): ServerEnv {
  if (cached) return cached;
  const parsed = envSchema.safeParse(process.env);
  if (!parsed.success) {
    throw new Error(`Invalid environment: ${parsed.error.message}`);
  }
  const effectiveUri = resolvedMongoUri(parsed.data.MONGODB_URI);
  if (process.env.PEACOCK_ENV === "production") {
    assertProductionConfiguration({
      appUrl: parsed.data.APP_URL,
      uri: effectiveUri,
      dbName: parsed.data.MONGODB_DB,
      authSecret: parsed.data.AUTH_SECRET,
    });
  }
  cached = { ...parsed.data, MONGODB_URI: effectiveUri };
  return cached;
}
