import { readFileSync, existsSync } from "node:fs";
import { parse } from "dotenv";
import { MongoClient } from "mongodb";
import { hashPassword } from "@/lib/auth/password";
import { COLLECTIONS } from "@/lib/db/collections";
import { resolveIsolatedTestDatabase } from "@/lib/security/test-database";

function loadEnvFiles() {
  for (const file of [".env.local", ".env"]) {
    if (!existsSync(file)) continue;
    const parsed = parse(readFileSync(file, "utf8"));
    for (const [key, value] of Object.entries(parsed)) {
      if (process.env[key] === undefined) process.env[key] = value;
    }
  }
}

/**
 * Seeds an OWNER account on the isolated e2e database when credentials are provided.
 */
export default async function globalSetup() {
  loadEnvFiles();
  const email = process.env.E2E_ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.E2E_ADMIN_PASSWORD;
  if (!email || !password) return;

  const isolated = resolveIsolatedTestDatabase("e2e");
  const client = new MongoClient(isolated.uri);
  await client.connect();
  const db = client.db(isolated.dbName);
  const passwordHash = await hashPassword(password);
  const existing = await db.collection(COLLECTIONS.users).findOne({ emailNormalized: email });
  if (!existing) {
    await db.collection(COLLECTIONS.users).insertOne({
      emailNormalized: email,
      name: "E2E Admin",
      role: "OWNER",
      status: "ACTIVE",
      passwordHash,
      tokenVersion: 0,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
  } else {
    await db.collection(COLLECTIONS.users).updateOne(
      { emailNormalized: email },
      { $set: { passwordHash, status: "ACTIVE", role: "OWNER", updatedAt: new Date() } },
    );
  }
  await db.collection(COLLECTIONS.rateLimits).deleteMany({ bucket: { $regex: /^login:/ } });
  const grEmail = process.env.E2E_GUEST_RELATIONS_EMAIL?.trim().toLowerCase();
  const grPassword = process.env.E2E_GUEST_RELATIONS_PASSWORD;
  if (grEmail && grPassword) {
    const grHash = await hashPassword(grPassword);
    await db.collection(COLLECTIONS.users).updateOne(
      { emailNormalized: grEmail },
      {
        $set: {
          emailNormalized: grEmail,
          name: "E2E Guest Relations",
          role: "GUEST_RELATIONS",
          status: "ACTIVE",
          passwordHash: grHash,
          tokenVersion: 0,
          updatedAt: new Date(),
        },
        $setOnInsert: { createdAt: new Date() },
      },
      { upsert: true },
    );
  }

  await client.close();
}