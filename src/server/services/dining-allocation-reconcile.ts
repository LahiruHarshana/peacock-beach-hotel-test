import "server-only";
import { ObjectId } from "mongodb";
import { getDb } from "@/lib/db/client";
import { COLLECTIONS } from "@/lib/db/collections";
import { hotelTodayDateString } from "@/lib/admin/timezone";
import type { ReservationDoc, ReservationStatus } from "@/server/repositories/dining";
import { tableDayLockId } from "@/server/services/dining-reservation-allocation";

const BLOCKING: ReservationStatus[] = ["CONFIRMED", "SEATED"];

export type AllocationReconcileRow = {
  reservationId: string;
  tableId: string;
  date: string;
  startMinutes: number;
  endMinutes: number;
  status: ReservationStatus;
  issue?: "missing_lock_interval" | "missing_allocation" | "orphan_interval" | "interval_overlap" | "invalid_table";
};

export type AllocationReconcileReport = {
  mode: "preflight" | "dry-run" | "apply";
  fromDate: string;
  rows: AllocationReconcileRow[];
  wouldUpsertLocks: number;
  wouldUpsertAllocations: number;
  appliedLocks?: number;
  appliedAllocations?: number;
};

export async function auditReservationAllocations(fromDate = hotelTodayDateString()): Promise<AllocationReconcileReport> {
  const db = await getDb();
  const reservations = await db
    .collection<ReservationDoc>(COLLECTIONS.tableReservations)
    .find({ date: { $gte: fromDate }, status: { $in: BLOCKING } })
    .toArray();

  const tableIds = [...new Set(reservations.map((r) => r.tableId))];
  const tables = await db
    .collection(COLLECTIONS.diningTables)
    .find({ _id: { $in: tableIds.filter((id) => ObjectId.isValid(id)).map((id) => new ObjectId(id)) } })
    .project({ _id: 1 })
    .toArray();
  const validTables = new Set(tables.map((t) => String(t._id)));

  const locks = await db
    .collection<{ _id: string; intervals?: Array<{ startMinutes: number; endMinutes: number; reservationId: string }> }>(
      COLLECTIONS.diningTableDayLocks,
    )
    .find({ date: { $gte: fromDate } })
    .toArray();
  const lockByKey = new Map(locks.map((lock) => [lock._id, lock.intervals ?? []]));

  const allocations = await db
    .collection(COLLECTIONS.diningTableAllocations)
    .find({ status: "ACTIVE", date: { $gte: fromDate } })
    .toArray();
  const activeAllocationByReservation = new Map(allocations.map((a) => [a.reservationId, a]));

  const rows: AllocationReconcileRow[] = [];

  for (const reservation of reservations) {
    const id = String(reservation._id);
    const row: AllocationReconcileRow = {
      reservationId: id,
      tableId: reservation.tableId,
      date: reservation.date,
      startMinutes: reservation.startMinutes,
      endMinutes: reservation.endMinutes,
      status: reservation.status,
    };
    if (!validTables.has(reservation.tableId)) row.issue = "invalid_table";
    const lockIntervals = lockByKey.get(tableDayLockId(reservation.tableId, reservation.date)) ?? [];
    const hasInterval = lockIntervals.some((i) => i.reservationId === id);
    const hasAllocation = activeAllocationByReservation.has(id);
    if (!hasInterval && !row.issue) row.issue = "missing_lock_interval";
    if (!hasAllocation && !row.issue) row.issue = "missing_allocation";
    rows.push(row);
  }

  for (const lock of locks) {
    for (const interval of lock.intervals ?? []) {
      const exists = reservations.some((r) => String(r._id) === interval.reservationId);
      if (!exists) {
        rows.push({
          reservationId: interval.reservationId,
          tableId: lock._id.split("|")[0] ?? "",
          date: lock._id.split("|")[1] ?? "",
          startMinutes: interval.startMinutes,
          endMinutes: interval.endMinutes,
          status: "CONFIRMED",
          issue: "orphan_interval",
        });
      }
    }
  }

  return {
    mode: "preflight",
    fromDate,
    rows,
    wouldUpsertLocks: rows.filter((r) => r.issue === "missing_lock_interval").length,
    wouldUpsertAllocations: rows.filter((r) => r.issue === "missing_allocation").length,
  };
}

export async function reconcileReservationAllocations(input: {
  fromDate?: string;
  mode: "dry-run" | "apply";
  actorId: string;
}): Promise<AllocationReconcileReport> {
  const fromDate = input.fromDate ?? hotelTodayDateString();
  const preflight = await auditReservationAllocations(fromDate);
  const report: AllocationReconcileReport = { ...preflight, mode: input.mode, appliedLocks: 0, appliedAllocations: 0 };
  if (input.mode === "dry-run") return report;

  const db = await getDb();
  const now = new Date();
  const needs = preflight.rows.filter(
    (r) => r.issue === "missing_lock_interval" || r.issue === "missing_allocation",
  );

  for (const row of needs) {
    if (row.issue === "missing_lock_interval") {
      const lockId = tableDayLockId(row.tableId, row.date);
      const result = await db.collection(COLLECTIONS.diningTableDayLocks).updateOne(
        {
          _id: lockId,
          "intervals.reservationId": { $ne: row.reservationId },
        } as Record<string, unknown>,
        {
          $push: {
            intervals: {
              startMinutes: row.startMinutes,
              endMinutes: row.endMinutes,
              reservationId: row.reservationId,
            },
          },
          $inc: { lockVersion: 1 },
          $set: { updatedAt: now, tableId: row.tableId, date: row.date },
          $setOnInsert: { _id: lockId },
        } as Record<string, unknown>,
        { upsert: true },
      );
      if (result.modifiedCount > 0 || result.upsertedCount > 0) report.appliedLocks! += 1;
    }
    if (row.issue === "missing_allocation") {
      const exists = await db.collection(COLLECTIONS.diningTableAllocations).findOne({
        reservationId: row.reservationId,
        status: "ACTIVE",
      });
      if (!exists) {
        await db.collection(COLLECTIONS.diningTableAllocations).insertOne({
          _id: new ObjectId(),
          tableId: row.tableId,
          date: row.date,
          startMinutes: row.startMinutes,
          endMinutes: row.endMinutes,
          reservationId: row.reservationId,
          status: "ACTIVE",
          createdAt: now,
          updatedAt: now,
        });
        report.appliedAllocations! += 1;
      }
    }
  }

  return report;
}