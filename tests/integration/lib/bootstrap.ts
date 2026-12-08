import { existsSync, readFileSync } from "node:fs";
import { parse } from "dotenv";
import { resolveIsolatedTestDatabase } from "@/lib/security/test-database";
import { resetMongoClient } from "@/lib/db/client";
import { resetServerEnvCache } from "@/lib/env";
import { mongoSupportsMultiDocumentTransactions, resetTransactionSupportCache } from "@/lib/db/transaction";

const DEFAULT_RS_URI = "mongodb://127.0.0.1:27018/?replicaSet=rs0";

export function bootstrapIntegrationEnv() {
  for (const file of [".env.local", ".env"]) {
    if (!existsSync(file)) continue;
    const parsed = parse(readFileSync(file, "utf8"));
    for (const [key, value] of Object.entries(parsed)) {
      if (process.env[key] === undefined) process.env[key] = value;
    }
  }
  const rsUri = process.env.MONGODB_URI_TEST ?? DEFAULT_RS_URI;
  process.env.MONGODB_URI = rsUri;
  const { dbName } = resolveIsolatedTestDatabase("ci");
  process.env.MONGODB_DB = process.env.MONGODB_DB_TEST ?? dbName;
  process.env.APP_URL = process.env.APP_URL ?? "http://127.0.0.1:3099";
  process.env.AUTH_SECRET = process.env.AUTH_SECRET ?? "integration-test-auth-secret-32chars-min";
  process.env.CLOUDINARY_CLOUD_NAME = process.env.CLOUDINARY_CLOUD_NAME ?? "ci-test";
  process.env.CLOUDINARY_API_KEY = process.env.CLOUDINARY_API_KEY ?? "ci-test-key";
  process.env.CLOUDINARY_API_SECRET = process.env.CLOUDINARY_API_SECRET ?? "ci-test-secret";
  resetServerEnvCache();
  resetMongoClient();
  resetTransactionSupportCache();
  return rsUri;
}

export async function requireReplicaSetTransactions() {
  const ok = await mongoSupportsMultiDocumentTransactions();
  if (!ok) {
    throw new Error(
      "MongoDB replica set required. Start: bash scripts/mongodb-replica-test/start.sh (or docker compose -f docker-compose.test-mongo.yml up -d) and set MONGODB_URI_TEST.",
    );
  }
  return ok;
}