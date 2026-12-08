import { readFileSync, existsSync } from "node:fs";
import { parse } from "dotenv";
import { MongoClient, ObjectId } from "mongodb";
import { hashPassword } from "@/lib/auth/password";
import { COLLECTIONS } from "@/lib/db/collections";
import { resolveIsolatedTestDatabase } from "@/lib/security/test-database";
import {
  applyE2eRoleEnvDefaults,
  E2E_EDITOR_EMAIL,
  E2E_EDITOR_PASSWORD,
  E2E_GUEST_RELATIONS_EMAIL,
  E2E_GUEST_RELATIONS_PASSWORD,
  E2E_REVIEW_MODERATOR_EMAIL,
  E2E_REVIEW_MODERATOR_PASSWORD,
  E2E_RESTAURANT_MANAGER_EMAIL,
  E2E_RESTAURANT_HOST_EMAIL,
  E2E_RESTAURANT_KITCHEN_EMAIL,
  E2E_RESTAURANT_SERVICE_EMAIL,
  E2E_RESTAURANT_ROLE_PASSWORD,
} from "./e2e-role-credentials";

const DEFAULT_RS_URI = "mongodb://127.0.0.1:27018/?replicaSet=rs0";

function loadEnvFiles() {
  for (const file of [".env.local", ".env"]) {
    if (!existsSync(file)) continue;
    const parsed = parse(readFileSync(file, "utf8"));
    for (const [key, value] of Object.entries(parsed)) {
      if (process.env[key] === undefined) process.env[key] = value;
    }
  }
  process.env.MONGODB_URI_TEST ??= DEFAULT_RS_URI;
  applyE2eRoleEnvDefaults();
}

async function upsertStaffUser(
  db: Awaited<ReturnType<MongoClient["db"]>>,
  email: string,
  password: string,
  role:
    | "OWNER"
    | "EDITOR"
    | "GUEST_RELATIONS"
    | "REVIEW_MODERATOR"
    | "RESTAURANT_MANAGER"
    | "RESTAURANT_HOST"
    | "RESTAURANT_KITCHEN"
    | "RESTAURANT_SERVICE",
  name: string,
) {
  const passwordHash = await hashPassword(password);
  await db.collection(COLLECTIONS.users).updateOne(
    { emailNormalized: email },
    {
      $set: {
        emailNormalized: email,
        name,
        role,
        status: "ACTIVE",
        passwordHash,
        tokenVersion: 0,
        version: 1,
        updatedAt: new Date(),
      },
      $setOnInsert: { createdAt: new Date() },
    },
    { upsert: true },
  );
}

/**
 * Seeds an OWNER account on the isolated e2e database when credentials are provided.
 */
export default async function globalSetup() {
  loadEnvFiles();
  const email = process.env.E2E_ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.E2E_ADMIN_PASSWORD;
  if (!email || !password) {
    console.warn("[e2e] E2E_ADMIN_EMAIL/PASSWORD unset — authenticated tests will skip or fail.");
    return;
  }

  const isolated = resolveIsolatedTestDatabase("e2e");
  console.info(`[e2e] Seeding OWNER on isolated database: ${isolated.dbName}`);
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
  await upsertStaffUser(db, E2E_GUEST_RELATIONS_EMAIL, E2E_GUEST_RELATIONS_PASSWORD, "GUEST_RELATIONS", "E2E Guest Relations");
  await upsertStaffUser(db, E2E_EDITOR_EMAIL, E2E_EDITOR_PASSWORD, "EDITOR", "E2E Editor");
  await upsertStaffUser(db, E2E_REVIEW_MODERATOR_EMAIL, E2E_REVIEW_MODERATOR_PASSWORD, "REVIEW_MODERATOR", "E2E Review Moderator");
  await upsertStaffUser(
    db,
    E2E_RESTAURANT_MANAGER_EMAIL,
    E2E_RESTAURANT_ROLE_PASSWORD,
    "RESTAURANT_MANAGER",
    "E2E Restaurant Manager",
  );
  await upsertStaffUser(db, E2E_RESTAURANT_HOST_EMAIL, E2E_RESTAURANT_ROLE_PASSWORD, "RESTAURANT_HOST", "E2E Restaurant Host");
  await upsertStaffUser(
    db,
    E2E_RESTAURANT_KITCHEN_EMAIL,
    E2E_RESTAURANT_ROLE_PASSWORD,
    "RESTAURANT_KITCHEN",
    "E2E Restaurant Kitchen",
  );
  await upsertStaffUser(
    db,
    E2E_RESTAURANT_SERVICE_EMAIL,
    E2E_RESTAURANT_ROLE_PASSWORD,
    "RESTAURANT_SERVICE",
    "E2E Restaurant Service",
  );

  const now = new Date();
  await db.collection(COLLECTIONS.mediaAssets).updateOne(
    { publicId: "e2e/synthetic/test-asset" },
    {
      $set: {
        publicId: "e2e/synthetic/test-asset",
        resourceType: "image",
        displayName: "E2E Synthetic Asset",
        archiveStatus: "ACTIVE",
        version: 1,
        updatedAt: now,
      },
      $setOnInsert: { _id: new ObjectId(), createdAt: now },
    },
    { upsert: true },
  );

  await db.collection(COLLECTIONS.diningTables).updateOne(
    { name: "E2E Availability Table" },
    {
      $set: {
        name: "E2E Availability Table",
        seats: 6,
        active: true,
        sortOrder: 1,
        updatedAt: now,
      },
      $setOnInsert: { _id: new ObjectId(), createdAt: now },
    },
    { upsert: true },
  );

  await client.close();
}