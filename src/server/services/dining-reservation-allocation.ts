import "server-only";
import { ObjectId, type ClientSession } from "mongodb";
import { getDb } from "@/lib/db/client";
import { COLLECTIONS } from "@/lib/db/collections";
import { runDiningTransaction } from "@/lib/dining/dining-transaction";
import { emitNotificationEvent } from "@/server/services/notifications/emit";
import { scheduleNotificationProcessing } from "@/server/services/notifications/schedule";
import { DomainError } from "@/lib/errors/api";
import { buildSlots, isReservationStartAllowed, minutesOf, partyFits } from "@/lib/dining/slots";
import {
  getDiningConfig,
  type CreateReservationResult,
  type DiningTableDoc,
  type OrderItemInput,
  type ReservationDoc,
  type ReservationStatus,
  createOrder,
  normalizeEmail,
  normalizePhone,
} from "@/server/repositories/dining";
import { recordDiningActivity } from "@/server/repositories/dining-activities";

const BLOCKING_STATUSES: ReservationStatus[] = ["CONFIRMED", "SEATED"];

type DiningTableDayLockDoc = {
  _id: string;
  tableId: string;
  date: string;
  intervals: Array<{ startMinutes: number; endMinutes: number; reservationId: string }>;
  lockVersion: number;
  updatedAt: Date;
};

export type DiningTableAllocationDoc = {
  _id: ObjectId;
  tableId: string;
  date: string;
  startMinutes: number;
  endMinutes: number;
  reservationId: string;
  status: "ACTIVE" | "RELEASED";
  createdAt: Date;
  updatedAt: Date;
};

function newReservationCode() {
  return Math.random().toString(36).slice(2, 10).toUpperCase();
}

export async function findReservationOverlap(
  tableId: string,
  date: string,
  startMinutes: number,
  endMinutes: number,
  excludeReservationId?: string,
  session?: ClientSession,
) {
  const db = await getDb();
  const filter: Record<string, unknown> = {
    tableId,
    date,
    status: { $in: BLOCKING_STATUSES },
    startMinutes: { $lt: endMinutes },
    endMinutes: { $gt: startMinutes },
  };
  if (excludeReservationId) {
    filter._id = { $ne: new ObjectId(excludeReservationId) };
  }
  return db.collection<ReservationDoc>(COLLECTIONS.tableReservations).findOne(filter, session ? { session } : undefined);
}

async function insertAllocation(
  allocation: Pick<DiningTableAllocationDoc, "tableId" | "date" | "startMinutes" | "endMinutes" | "reservationId">,
  session: ClientSession,
) {
  const db = await getDb();
  const now = new Date();
  await db.collection(COLLECTIONS.diningTableAllocations).insertOne(
    {
      _id: new ObjectId(),
      status: "ACTIVE",
      ...allocation,
      createdAt: now,
      updatedAt: now,
    },
    { session },
  );
}

async function releaseAllocationsForReservation(reservationId: string, session: ClientSession) {
  const db = await getDb();
  await db.collection(COLLECTIONS.diningTableAllocations).updateMany(
    { reservationId, status: "ACTIVE" },
    { $set: { status: "RELEASED", updatedAt: new Date() } },
    { session },
  );
}

export function tableDayLockId(tableId: string, date: string) {
  return `${tableId}|${date}`;
}

async function claimTableInterval(input: {
  tableId: string;
  date: string;
  startMinutes: number;
  endMinutes: number;
  reservationId: string;
  session: ClientSession;
}) {
  const db = await getDb();
  const now = new Date();
  const lockId = tableDayLockId(input.tableId, input.date);
  try {
    const lockCollection = db.collection<DiningTableDayLockDoc>(COLLECTIONS.diningTableDayLocks);
    const claimed = await lockCollection.findOneAndUpdate(
      {
        _id: lockId,
        $or: [
          { intervals: { $exists: false } },
          { intervals: { $size: 0 } },
          {
            intervals: {
              $not: {
                $elemMatch: {
                  startMinutes: { $lt: input.endMinutes },
                  endMinutes: { $gt: input.startMinutes },
                },
              },
            },
          },
        ],
      },
      {
        $push: {
          intervals: {
            startMinutes: input.startMinutes,
            endMinutes: input.endMinutes,
            reservationId: input.reservationId,
          },
        },
        $inc: { lockVersion: 1 },
        $set: { updatedAt: now },
        $setOnInsert: {
          _id: lockId,
          tableId: input.tableId,
          date: input.date,
        },
      },
      { upsert: true, session: input.session, returnDocument: "after" },
    );
    if (!claimed) {
      throw new DomainError("CONFLICT", "That table was just reserved. Choose another time.", 409);
    }
  } catch (error) {
    const code = error && typeof error === "object" ? Number((error as { code?: number }).code) : NaN;
    if (code === 11000) {
      throw new DomainError("CONFLICT", "That table was just reserved. Choose another time.", 409);
    }
    throw error;
  }
}

async function releaseTableInterval(tableId: string, date: string, reservationId: string, session: ClientSession) {
  const db = await getDb();
  await db.collection(COLLECTIONS.diningTableDayLocks).updateOne(
    { _id: tableDayLockId(tableId, date) } as Record<string, string>,
    {
      $pull: { intervals: { reservationId } },
      $inc: { lockVersion: 1 },
      $set: { updatedAt: new Date() },
    } as Record<string, unknown>,
    { session },
  );
}

export type CreateReservationInput = {
  guestName: string;
  email: string;
  phone: string;
  date: string;
  time: string;
  guests: number;
  tableId: string;
  notes?: string;
  locale: "en" | "ru";
  items?: OrderItemInput[];
  actorId?: string;
  source?: "public" | "admin";
};

function isTransientTransactionError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const labels = (error as { errorLabels?: string[] }).errorLabels;
  if (labels?.includes("TransientTransactionError")) return true;
  if (labels?.includes("UnknownTransactionCommitResult")) return true;
  const code = "code" in error ? Number((error as { code?: number }).code) : NaN;
  return code === 112;
}

/** Unified reservation creation with transactional overlap protection (requires replica set). */
export async function createReservationWithAllocation(input: CreateReservationInput): Promise<CreateReservationResult> {
  const maxAttempts = 5;
  let lastError: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await createReservationWithAllocationAttempt(input);
    } catch (error) {
      lastError = error;
      if (error instanceof DomainError) throw error;
      if (!isTransientTransactionError(error) || attempt === maxAttempts) throw error;
    }
  }
  throw lastError;
}

async function createReservationWithAllocationAttempt(input: CreateReservationInput): Promise<CreateReservationResult> {
  const config = await getDiningConfig();
  const start = minutesOf(input.time);
  const slots = buildSlots(config);
  if (start == null || !slots.includes(input.time) || input.guests > config.maxPartySize) {
    throw new DomainError("VALIDATION_ERROR", "Choose an open seating time.", 422);
  }
  if (!isReservationStartAllowed(input.date, input.time)) {
    throw new DomainError("VALIDATION_ERROR", "Choose a future seating time.", 422);
  }
  const dbForTable = await getDb();
  const table = await dbForTable.collection<DiningTableDoc>(COLLECTIONS.diningTables).findOne({
    _id: new ObjectId(input.tableId),
    active: true,
  });
  if (!table || !partyFits(table.seats, input.guests)) {
    throw new DomainError("NOT_FOUND", "That table is not available for this party.", 404);
  }
  const end = start + config.durationMinutes;

  const doc = await runDiningTransaction(async ({ session }) => {
    const db = await getDb();
    const now = new Date();
    const reservationId = new ObjectId();
    const clash = await findReservationOverlap(input.tableId, input.date, start, end, undefined, session);
    if (clash) {
      throw new DomainError("CONFLICT", "That table was just reserved. Choose another time.", 409);
    }
    await claimTableInterval({
      tableId: input.tableId,
      date: input.date,
      startMinutes: start,
      endMinutes: end,
      reservationId: String(reservationId),
      session,
    });
    const reservation: ReservationDoc = {
      _id: reservationId,
      code: newReservationCode(),
      guestName: input.guestName.trim(),
      email: normalizeEmail(input.email),
      phone: normalizePhone(input.phone),
      date: input.date,
      startMinutes: start,
      endMinutes: end,
      durationMinutes: config.durationMinutes,
      guests: input.guests,
      tableId: String(table._id),
      tableName: table.name,
      status: "CONFIRMED",
      notes: input.notes?.trim() ?? "",
      locale: input.locale,
      version: 1,
      createdAt: now,
      updatedAt: now,
    };
    await db.collection(COLLECTIONS.tableReservations).insertOne(reservation, { session });
    await insertAllocation(
      {
        tableId: reservation.tableId,
        date: reservation.date,
        startMinutes: reservation.startMinutes,
        endMinutes: reservation.endMinutes,
        reservationId: String(reservation._id),
      },
      session,
    );
    await recordDiningActivity(
      {
        entityType: "reservation",
        entityId: String(reservation._id),
        action: "reservation.created",
        newState: "CONFIRMED",
        actorId: input.actorId ?? "public",
        metadata: { source: input.source ?? "public", tableId: reservation.tableId },
      },
      session,
    );
    await emitNotificationEvent(
      {
        eventType: "dining.reservation.created",
        entityType: "dining_reservation",
        entityId: String(reservation._id),
        actorId: input.actorId ?? null,
        payload: { code: reservation.code, date: reservation.date, time: String(reservation.startMinutes) },
      },
      { session },
    );
    return reservation;
  });
  scheduleNotificationProcessing();

  if (input.items && input.items.length > 0) {
    try {
      const order = await createOrder({
        guestName: input.guestName,
        email: input.email,
        phone: input.phone,
        notes: input.notes,
        locale: input.locale,
        reservationCode: doc.code,
        items: input.items,
      });
      const db = await getDb();
      const refreshed = await db.collection<ReservationDoc>(COLLECTIONS.tableReservations).findOne({ _id: doc._id });
      return { reservation: refreshed ?? doc, order };
    } catch (error) {
      await cancelReservationWithAllocation(String(doc._id), doc.version, input.actorId ?? "system");
      throw error;
    }
  }

  return { reservation: doc };
}

async function releaseTerminalReservationStatus(
  id: string,
  version: number,
  actorId: string,
  terminalStatus: "CANCELLED" | "NO_SHOW",
  action: string,
) {
  return runDiningTransaction(async ({ session }) => {
    const db = await getDb();
    const existing = await db.collection<ReservationDoc>(COLLECTIONS.tableReservations).findOne(
      { _id: new ObjectId(id), version },
      { session },
    );
    if (!existing || existing.status === "CANCELLED" || existing.status === "COMPLETED") {
      throw new DomainError("CONFLICT", "Reservation was updated by someone else.", 409);
    }
    const updated = await db.collection<ReservationDoc>(COLLECTIONS.tableReservations).findOneAndUpdate(
      { _id: existing._id, version },
      { $set: { status: terminalStatus, updatedAt: new Date() }, $inc: { version: 1 } },
      { returnDocument: "after", session },
    );
    if (!updated) throw new DomainError("CONFLICT", "Reservation was updated by someone else.", 409);
    await releaseAllocationsForReservation(id, session);
    await releaseTableInterval(updated.tableId, updated.date, id, session);
    await recordDiningActivity(
      {
        entityType: "reservation",
        entityId: id,
        action,
        previousState: existing.status,
        newState: terminalStatus,
        actorId,
      },
      session,
    );
    return updated;
  });
}

export async function cancelReservationWithAllocation(id: string, version: number, actorId: string) {
  return releaseTerminalReservationStatus(id, version, actorId, "CANCELLED", "reservation.cancelled");
}

export async function markReservationNoShowWithAllocation(id: string, version: number, actorId: string) {
  return releaseTerminalReservationStatus(id, version, actorId, "NO_SHOW", "reservation.no_show");
}

export async function rescheduleReservationWithAllocation(input: {
  id: string;
  version: number;
  date: string;
  time: string;
  tableId?: string;
  actorId: string;
}) {
  const config = await getDiningConfig();
  const start = minutesOf(input.time);
  const slots = buildSlots(config);
  if (start == null || !slots.includes(input.time)) {
    throw new DomainError("VALIDATION_ERROR", "Choose an open seating time.", 422);
  }
  const end = start + config.durationMinutes;

  return runDiningTransaction(async ({ session }) => {
    const db = await getDb();
    const existing = await db.collection<ReservationDoc>(COLLECTIONS.tableReservations).findOne(
      { _id: new ObjectId(input.id), version: input.version },
      { session },
    );
    if (!existing) throw new DomainError("CONFLICT", "Reservation was updated by someone else.", 409);
    if (existing.status === "CANCELLED" || existing.status === "COMPLETED") {
      throw new DomainError("CONFLICT", "Reservation cannot be rescheduled.", 409);
    }
    const tableId = input.tableId ?? existing.tableId;
    const clash = await findReservationOverlap(tableId, input.date, start, end, input.id, session);
    if (clash) throw new DomainError("CONFLICT", "That table is already reserved for the selected time.", 409);
    const table = await db.collection(COLLECTIONS.diningTables).findOne({ _id: new ObjectId(tableId), active: true }, { session });
    if (!table) throw new DomainError("NOT_FOUND", "Table not found.", 404);
    if (!partyFits(table.seats, existing.guests)) {
      throw new DomainError("VALIDATION_ERROR", "Party size exceeds table capacity.", 422);
    }

    await releaseAllocationsForReservation(input.id, session);
    await releaseTableInterval(existing.tableId, existing.date, input.id, session);
    await claimTableInterval({
      tableId,
      date: input.date,
      startMinutes: start,
      endMinutes: end,
      reservationId: input.id,
      session,
    });
    const updated = await db.collection<ReservationDoc>(COLLECTIONS.tableReservations).findOneAndUpdate(
      { _id: existing._id, version: input.version },
      {
        $set: {
          date: input.date,
          startMinutes: start,
          endMinutes: end,
          durationMinutes: config.durationMinutes,
          tableId,
          tableName: table.name,
          updatedAt: new Date(),
        },
        $inc: { version: 1 },
      },
      { returnDocument: "after", session },
    );
    if (!updated) throw new DomainError("CONFLICT", "Reservation was updated by someone else.", 409);
    await insertAllocation(
      {
        tableId,
        date: input.date,
        startMinutes: start,
        endMinutes: end,
        reservationId: input.id,
      },
      session,
    );
    await recordDiningActivity(
      {
        entityType: "reservation",
        entityId: input.id,
        action: "reservation.rescheduled",
        actorId: input.actorId,
        metadata: { date: input.date, time: input.time, tableId },
      },
      session,
    );
    await emitNotificationEvent(
      {
        eventType: "dining.reservation.rescheduled",
        entityType: "dining_reservation",
        entityId: input.id,
        actorId: input.actorId,
        payload: { code: updated.code, date: input.date },
      },
      { session },
    );
    return updated;
  }).then((doc) => {
    scheduleNotificationProcessing();
    return doc;
  });
}

export type ReservationOperationalMeta = {
  checkedInAt?: Date;
  checkedInBy?: string;
};

export async function checkInReservation(input: {
  id: string;
  version: number;
  actorId: string;
  tableId: string;
}) {
  return runDiningTransaction(async ({ session }) => {
    const db = await getDb();
    const existing = await db.collection<ReservationDoc & { operational?: ReservationOperationalMeta }>(
      COLLECTIONS.tableReservations,
    ).findOne({ _id: new ObjectId(input.id), version: input.version }, { session });
    if (!existing) throw new DomainError("CONFLICT", "Reservation was updated by someone else.", 409);
    if (existing.operational?.checkedInAt) {
      throw new DomainError("CONFLICT", "Reservation already checked in.", 409);
    }
    if (existing.tableId !== input.tableId) {
      throw new DomainError("CONFLICT", "Table does not match reservation assignment.", 409);
    }
    const now = new Date();
    const updated = await db.collection(COLLECTIONS.tableReservations).findOneAndUpdate(
      { _id: existing._id, version: input.version, "operational.checkedInAt": { $exists: false } },
      {
        $set: {
          operational: { checkedInAt: now, checkedInBy: input.actorId },
          updatedAt: now,
        },
        $inc: { version: 1 },
      },
      { returnDocument: "after", session },
    );
    if (!updated) throw new DomainError("CONFLICT", "Reservation already checked in or updated.", 409);
    await recordDiningActivity(
      {
        entityType: "reservation",
        entityId: input.id,
        action: "reservation.check_in",
        actorId: input.actorId,
      },
      session,
    );
    await emitNotificationEvent(
      {
        eventType: "dining.reservation.checked_in",
        entityType: "dining_reservation",
        entityId: input.id,
        actorId: input.actorId,
        payload: { code: updated.code },
      },
      { session },
    );
    return updated as ReservationDoc;
  }).then((doc) => {
    scheduleNotificationProcessing();
    return doc;
  });
}

/** Records arrival and opens a seating session in one transaction. */
export async function checkInAndSeatReservation(input: {
  id: string;
  version: number;
  actorId: string;
  tableId: string;
  guestCount?: number;
  requestId?: string;
}) {
  const { openTableSession } = await import("@/server/services/dining-operations");
  return runDiningTransaction(async ({ session }) => {
    const db = await getDb();
    const existing = await db.collection<ReservationDoc & { operational?: ReservationOperationalMeta }>(
      COLLECTIONS.tableReservations,
    ).findOne({ _id: new ObjectId(input.id), version: input.version }, { session });
    if (!existing) throw new DomainError("CONFLICT", "Reservation was updated by someone else.", 409);
    if (existing.status !== "CONFIRMED") {
      throw new DomainError("CONFLICT", "Only confirmed reservations can be seated.", 409);
    }
    if (existing.tableId !== input.tableId) {
      throw new DomainError("CONFLICT", "Table does not match reservation assignment.", 409);
    }
    const guestCount = input.guestCount ?? existing.guests;
    const now = new Date();
    let reservation = existing;
    if (!existing.operational?.checkedInAt) {
      const checked = await db.collection(COLLECTIONS.tableReservations).findOneAndUpdate(
        { _id: existing._id, version: input.version, "operational.checkedInAt": { $exists: false } },
        {
          $set: {
            operational: { checkedInAt: now, checkedInBy: input.actorId },
            updatedAt: now,
          },
          $inc: { version: 1 },
        },
        { returnDocument: "after", session },
      );
      if (!checked) throw new DomainError("CONFLICT", "Reservation already checked in or updated.", 409);
      reservation = checked as ReservationDoc;
    }

    const seatedReservation = await db.collection<ReservationDoc>(COLLECTIONS.tableReservations).findOneAndUpdate(
      { _id: reservation._id, status: "CONFIRMED", version: reservation.version },
      { $set: { status: "SEATED", updatedAt: now }, $inc: { version: 1 } },
      { returnDocument: "after", session },
    );
    if (!seatedReservation) {
      throw new DomainError("CONFLICT", "Reservation cannot be seated (status or version changed).", 409);
    }

    const seatedSession = await openTableSession(
      {
        tableId: input.tableId,
        guestCount,
        source: "RESERVATION",
        reservationId: input.id,
        guestDisplayName: existing.guestName,
        actorId: input.actorId,
        requestId: input.requestId,
      },
      session,
    );

    await recordDiningActivity(
      {
        entityType: "reservation",
        entityId: input.id,
        action: "reservation.check_in_and_seat",
        newState: "SEATED",
        actorId: input.actorId,
      },
      session,
    );
    await emitNotificationEvent(
      {
        eventType: "dining.reservation.checked_in",
        entityType: "dining_reservation",
        entityId: input.id,
        actorId: input.actorId,
        payload: { code: seatedReservation.code },
      },
      { session },
    );

    return seatedSession;
  }).then((doc) => {
    scheduleNotificationProcessing();
    return doc;
  });
}