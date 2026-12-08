import "server-only";
import { ObjectId, type ClientSession } from "mongodb";
import { getDb } from "@/lib/db/client";
import { COLLECTIONS } from "@/lib/db/collections";
import { DomainError } from "@/lib/errors/api";
import type { StaffDepartmentDoc } from "@/lib/staff/types";

function slugify(name: string) {
  return name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

export async function listStaffDepartments(includeInactive = false) {
  const db = await getDb();
  const filter = includeInactive ? {} : { active: true };
  const rows = await db
    .collection<StaffDepartmentDoc>(COLLECTIONS.staffDepartments)
    .find(filter)
    .sort({ name: 1 })
    .toArray();
  return rows;
}

export async function getStaffDepartment(id: string) {
  if (!ObjectId.isValid(id)) return null;
  const db = await getDb();
  return db.collection<StaffDepartmentDoc>(COLLECTIONS.staffDepartments).findOne({ _id: new ObjectId(id) });
}

export async function countStaffInDepartment(departmentId: string) {
  const db = await getDb();
  return db.collection(COLLECTIONS.users).countDocuments({ departmentId });
}

export async function createStaffDepartment(
  input: { name: string; description?: string; active?: boolean },
  actorId: string,
  session?: ClientSession,
) {
  const db = await getDb();
  const name = input.name.trim();
  if (name.length < 2) throw new DomainError("VALIDATION_ERROR", "Department name is too short.", 422);
  const slug = slugify(name);
  const existing = await db.collection(COLLECTIONS.staffDepartments).findOne({ slug }, session ? { session } : undefined);
  if (existing) throw new DomainError("CONFLICT", "A department with this name already exists.", 409);
  const now = new Date();
  const doc: StaffDepartmentDoc = {
    _id: new ObjectId(),
    name,
    slug,
    description: input.description?.trim() || undefined,
    active: input.active !== false,
    version: 1,
    createdAt: now,
    updatedAt: now,
  };
  await db.collection(COLLECTIONS.staffDepartments).insertOne(doc, session ? { session } : undefined);
  return doc;
}

export async function updateStaffDepartment(
  id: string,
  input: { name?: string; description?: string; active?: boolean; version: number },
  session?: ClientSession,
) {
  if (!ObjectId.isValid(id)) throw new DomainError("NOT_FOUND", "Department not found.", 404);
  const db = await getDb();
  const update: Partial<StaffDepartmentDoc> = { updatedAt: new Date() };
  if (input.name !== undefined) update.name = input.name.trim();
  if (input.description !== undefined) update.description = input.description.trim() || undefined;
  if (input.active !== undefined) update.active = input.active;
  if (input.active === false) {
    const count = await countStaffInDepartment(id);
    if (count > 0) {
      throw new DomainError("CONFLICT", "Reassign staff before deactivating this department.", 409);
    }
  }
  const updated = await db.collection<StaffDepartmentDoc>(COLLECTIONS.staffDepartments).findOneAndUpdate(
    { _id: new ObjectId(id), version: input.version },
    { $set: update, $inc: { version: 1 } },
    { returnDocument: "after", ...(session ? { session } : {}) },
  );
  if (!updated) throw new DomainError("CONFLICT", "Department was updated by someone else.", 409);
  return updated;
}