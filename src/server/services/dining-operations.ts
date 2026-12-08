import "server-only";
import { ObjectId, type ClientSession } from "mongodb";
import { getDb } from "@/lib/db/client";
import { COLLECTIONS } from "@/lib/db/collections";
import { hotelNowMinutes, hotelTodayDateString } from "@/lib/admin/timezone";
import { runDiningTransaction, DiningTransactionUnavailableError } from "@/lib/dining/dining-transaction";
import { DomainError } from "@/lib/errors/api";
import { partyFits, rangesOverlap } from "@/lib/dining/slots";
import type { TableOperationalStatus, TableSessionSource } from "@/lib/dining/operational-types";
import { normalizeTableOperationalStatus } from "@/lib/dining/operational-types";
import {
  getDiningConfig,
  listTables,
  listReservationsForScheduleDate,
  listOrdersForBoard,
  priceOrderItems,
  normalizeStaffOrderPayload,
  type DiningTableDoc,
  type ReservationDoc,
  type ReservationStatus,
  type OrderDoc,
  type OrderItemInput,
  type OrderStatus,
  setReservationStatus,
} from "@/server/repositories/dining";
import { findActiveSessionForTable, listActiveSessions, type DiningTableSessionDoc } from "@/server/repositories/dining-sessions";
import { listWaitlistQueue, countWaitingParties, type DiningWaitlistDoc } from "@/server/repositories/dining-waitlist";
import { recordDiningActivity, listRecentRestaurantActivities } from "@/server/repositories/dining-activities";
import { writeAuditLog } from "@/server/audit/write-audit-log";
import { emitNotificationEvent } from "@/server/services/notifications/emit";
import { scheduleNotificationProcessing } from "@/server/services/notifications/schedule";

export { DiningTransactionUnavailableError };

type TableOperationalView = DiningTableDoc & {
  operationalStatus: TableOperationalStatus;
  activeSession: DiningTableSessionDoc | null;
  upcomingReservationCount: number;
};

function tableOperationalStatus(table: DiningTableDoc): TableOperationalStatus {
  return normalizeTableOperationalStatus(
    (table as DiningTableDoc & { operationalStatus?: string }).operationalStatus,
    table.active,
  );
}

export async function getRestaurantOverview() {
  const today = hotelTodayDateString();
  const db = await getDb();
  const [tables, todayReservations, activeSessions, waitingParties, orderBoard] = await Promise.all([
    listTables(false),
    listReservationsForScheduleDate(today),
    listActiveSessions(),
    countWaitingParties(),
    listOrdersForBoard(8, { staffKitchenOnly: true }),
  ]);
  const activeTables = tables.filter((t) => t.active);
  const seatedGuests = activeSessions.reduce((sum, s) => sum + s.guestCount, 0);
  const expectedGuests = todayReservations
    .filter((r) => r.status === "CONFIRMED" || r.status === "SEATED")
    .reduce((sum, r) => sum + r.guests, 0);
  const reservationsToday = todayReservations.length;
  const occupiedCount = activeSessions.length;
  const availableOps = activeTables.filter((table) => {
    const status = tableOperationalStatus(table);
    const hasSession = activeSessions.some((s) => s.tableId === String(table._id));
    return status !== "UNAVAILABLE" && !hasSession && status !== "OCCUPIED";
  }).length;

  const preparing = orderBoard.buckets.PREPARING?.length ?? 0;
  const ready = orderBoard.buckets.READY?.length ?? 0;
  const received = orderBoard.buckets.RECEIVED?.length ?? 0;
  const completedToday = await db.collection(COLLECTIONS.diningOrders).countDocuments({
    status: "COMPLETED",
    createdAt: { $gte: new Date(`${today}T00:00:00.000Z`) },
  });
  const upcoming = todayReservations
    .filter((r) => r.status === "CONFIRMED")
    .sort((a, b) => a.startMinutes - b.startMinutes)
    .slice(0, 8)
    .map((r) => ({
      id: String(r._id),
      code: r.code,
      time: r.startMinutes,
      guests: r.guests,
      tableName: r.tableName,
      guestName: r.guestName,
    }));
  const recentActivity = await listRecentRestaurantActivities(12);
  return {
    date: today,
    metrics: {
      reservationsToday,
      guestsExpectedToday: expectedGuests,
      guestsCurrentlySeated: seatedGuests,
      availableOperationalTables: availableOps,
      occupiedTables: occupiedCount,
      waitingParties,
      activeOrders: orderBoard.activeTotal,
      ordersPreparing: preparing,
      ordersReady: ready,
      ordersReceived: received,
      completedOrdersToday: completedToday,
    },
    upcomingReservations: upcoming,
    kitchenQueue: {
      received: (orderBoard.buckets.RECEIVED ?? []).map(sanitizeOrderForKitchen),
      preparing: (orderBoard.buckets.PREPARING ?? []).map(sanitizeOrderForKitchen),
      ready: (orderBoard.buckets.READY ?? []).map(sanitizeOrderForKitchen),
    },
    waitlistPreview: (await listWaitlistQueue(true)).slice(0, 6),
    recentActivity,
  };
}

function sanitizeOrderForKitchen(order: OrderDoc) {
  return {
    id: String(order._id),
    code: order.code,
    version: order.version,
    status: order.status,
    tableRef: order.tableId ?? order.reservationCode ?? undefined,
    items: order.items.map((line) => ({
      name: line.name.en,
      quantity: line.quantity,
      selections: line.selections.map((s) => s.label.en),
    })),
    receivedAt: order.createdAt.toISOString(),
    notes: order.notes?.slice(0, 200) ?? "",
  };
}

export async function getFloorPlanView() {
  const [tables, sessions, todayReservations, activeOrders] = await Promise.all([
    listTables(false),
    listActiveSessions(),
    listReservationsForScheduleDate(hotelTodayDateString()),
    getDb().then((db) =>
      db
        .collection<OrderDoc>(COLLECTIONS.diningOrders)
        .find({ status: { $in: ["RECEIVED", "PREPARING", "READY"] } })
        .project({ code: 1, status: 1, reservationCode: 1 })
        .toArray(),
    ),
  ]);
  const sessionByTable = new Map(sessions.map((s) => [s.tableId, s]));
  const upcomingByTable = new Map<string, number>();
  for (const reservation of todayReservations) {
    if (reservation.status !== "CONFIRMED") continue;
    upcomingByTable.set(reservation.tableId, (upcomingByTable.get(reservation.tableId) ?? 0) + 1);
  }
  const orderCodes = new Set(activeOrders.map((o) => o.reservationCode).filter(Boolean));
  const cards: TableOperationalView[] = tables.map((table) => {
    const id = String(table._id);
    const activeSession = sessionByTable.get(id) ?? null;
    const operationalStatus = activeSession
      ? "OCCUPIED"
      : tableOperationalStatus(table);
    return {
      ...table,
      operationalStatus,
      activeSession,
      upcomingReservationCount: upcomingByTable.get(id) ?? 0,
      hasActiveOrder: todayReservations.some(
        (r) => r.tableId === id && r.orderCode && orderCodes.has(r.orderCode),
      ),
    } as TableOperationalView & { hasActiveOrder?: boolean };
  });
  return { logicalFloorView: true, tables: cards };
}

export async function openTableSession(
  input: {
    tableId: string;
    guestCount: number;
    source: TableSessionSource;
    reservationId?: string;
    waitlistId?: string;
    guestDisplayName?: string;
    actorId: string;
    requestId?: string;
  },
  existingSession?: ClientSession,
) {
  const execute = async (session: ClientSession) => {
    const db = await getDb();
    const table = await db.collection<DiningTableDoc>(COLLECTIONS.diningTables).findOne(
      { _id: new ObjectId(input.tableId) },
      { session },
    );
    if (!table || !table.active) throw new DomainError("NOT_FOUND", "Table not available.", 404);
    const opStatus = tableOperationalStatus(table);
    if (opStatus === "UNAVAILABLE") throw new DomainError("CONFLICT", "Table is unavailable.", 409);
    if (!partyFits(table.seats, input.guestCount)) {
      throw new DomainError("VALIDATION_ERROR", "Party size exceeds table capacity.", 422);
    }
    const existing = await findActiveSessionForTable(input.tableId, session);
    if (existing) throw new DomainError("CONFLICT", "Table already has an active seating session.", 409);

    if (input.reservationId) {
      const reservation = await db.collection<ReservationDoc>(COLLECTIONS.tableReservations).findOne(
        { _id: new ObjectId(input.reservationId) },
        { session },
      );
      if (!reservation) throw new DomainError("NOT_FOUND", "Reservation not found.", 404);
      if (reservation.tableId !== input.tableId) {
        throw new DomainError("CONFLICT", "Reservation is assigned to a different table.", 409);
      }
    } else if (input.source === "WALK_IN") {
      const config = await getDiningConfig();
      const date = hotelTodayDateString();
      const nowMin = hotelNowMinutes();
      const occupancyEnd = nowMin + config.durationMinutes;
      const walkInBlock = await db.collection<ReservationDoc>(COLLECTIONS.tableReservations).findOne(
        {
          tableId: input.tableId,
          date,
          status: { $in: ["CONFIRMED", "SEATED"] as ReservationStatus[] },
          startMinutes: { $lt: occupancyEnd },
          endMinutes: { $gt: nowMin },
        },
        { session },
      );
      if (walkInBlock) {
        throw new DomainError("CONFLICT", "This table has a reservation overlapping the expected walk-in seating period.", 409);
      }
    }

    const now = new Date();
    const doc: DiningTableSessionDoc = {
      _id: new ObjectId(),
      tableId: input.tableId,
      reservationId: input.reservationId,
      waitlistId: input.waitlistId,
      guestCount: input.guestCount,
      guestDisplayName: input.guestDisplayName?.trim(),
      source: input.source,
      status: "ACTIVE",
      openedAt: now,
      openedBy: input.actorId,
      version: 1,
      createdAt: now,
      updatedAt: now,
    };
    await db.collection(COLLECTIONS.diningTableSessions).insertOne(doc, { session });
    await db.collection<DiningTableDoc>(COLLECTIONS.diningTables).updateOne(
      { _id: table._id, version: table.version },
      { $set: { operationalStatus: "OCCUPIED", updatedAt: now }, $inc: { version: 1 } },
      { session },
    );
    if (input.reservationId) {
      const reservation = await db.collection<ReservationDoc>(COLLECTIONS.tableReservations).findOne(
        { _id: new ObjectId(input.reservationId) },
        { session },
      );
      if (reservation && reservation.status === "CONFIRMED") {
        const seated = await db.collection<ReservationDoc>(COLLECTIONS.tableReservations).findOneAndUpdate(
          { _id: reservation._id, version: reservation.version, status: "CONFIRMED" },
          { $set: { status: "SEATED", updatedAt: now }, $inc: { version: 1 } },
          { returnDocument: "after", session },
        );
        if (!seated) throw new DomainError("CONFLICT", "Reservation status changed.", 409);
        await recordDiningActivity(
          {
            entityType: "reservation",
            entityId: input.reservationId,
            action: "reservation.seated",
            previousState: "CONFIRMED",
            newState: "SEATED",
            actorId: input.actorId,
          },
          session,
        );
      }
    }
    await recordDiningActivity(
      {
        entityType: "table_session",
        entityId: String(doc._id),
        action: "session.opened",
        newState: "ACTIVE",
        actorId: input.actorId,
        metadata: { tableId: input.tableId, source: input.source },
      },
      session,
    );
    if (input.requestId) {
      await writeAuditLog(
        {
          actorId: input.actorId,
          action: "dining.session.open",
          targetType: "dining_table_session",
          targetId: String(doc._id),
          requestId: input.requestId,
          summary: `Opened seating on table ${table.name}`,
        },
        { session },
      );
    }
    return doc;
  };
  if (existingSession) return execute(existingSession);
  return runDiningTransaction(async ({ session }) => execute(session));
}

export async function closeTableSession(input: {
  sessionId: string;
  actorId: string;
  requestId?: string;
}) {
  return runDiningTransaction(async ({ session: tx }) => {
    const db = await getDb();
    const active = await db.collection<DiningTableSessionDoc>(COLLECTIONS.diningTableSessions).findOne(
      { _id: new ObjectId(input.sessionId), status: "ACTIVE" },
      { session: tx },
    );
    if (!active) throw new DomainError("NOT_FOUND", "Active session not found.", 404);
    const openOrders = await db.collection<OrderDoc>(COLLECTIONS.diningOrders).countDocuments(
      {
        tableSessionId: String(active._id),
        status: { $in: ["RECEIVED", "PREPARING", "READY"] },
      },
      { session: tx },
    );
    if (openOrders > 0) {
      throw new DomainError("CONFLICT", "Complete or cancel open kitchen orders before closing this seating session.", 409);
    }
    const table = await db.collection<DiningTableDoc>(COLLECTIONS.diningTables).findOne(
      { _id: new ObjectId(active.tableId) },
      { session: tx },
    );
    if (!table) throw new DomainError("NOT_FOUND", "Table not found.", 404);
    const now = new Date();
    const closed = await db.collection<DiningTableSessionDoc>(COLLECTIONS.diningTableSessions).findOneAndUpdate(
      { _id: active._id, version: active.version, status: "ACTIVE" },
      { $set: { status: "CLOSED", closedAt: now, closedBy: input.actorId, updatedAt: now }, $inc: { version: 1 } },
      { returnDocument: "after", session: tx },
    );
    if (!closed) throw new DomainError("CONFLICT", "Session already closed.", 409);
    await db.collection<DiningTableDoc>(COLLECTIONS.diningTables).updateOne(
      { _id: table._id, version: table.version },
      { $set: { operationalStatus: "CLEANING", updatedAt: now }, $inc: { version: 1 } },
      { session: tx },
    );
    await recordDiningActivity(
      {
        entityType: "table_session",
        entityId: input.sessionId,
        action: "session.closed",
        previousState: "ACTIVE",
        newState: "CLOSED",
        actorId: input.actorId,
      },
      tx,
    );
    return closed;
  });
}

export async function setTableOperationalStatus(input: {
  tableId: string;
  version: number;
  operationalStatus: TableOperationalStatus;
  actorId: string;
}) {
  const db = await getDb();
  const active = await findActiveSessionForTable(input.tableId);
  if (active && input.operationalStatus !== "OCCUPIED") {
    throw new DomainError("CONFLICT", "Cannot change status while a seating session is active.", 409);
  }
  const updated = await db.collection<DiningTableDoc>(COLLECTIONS.diningTables).findOneAndUpdate(
    { _id: new ObjectId(input.tableId), version: input.version },
    { $set: { operationalStatus: input.operationalStatus, updatedAt: new Date() }, $inc: { version: 1 } },
    { returnDocument: "after" },
  );
  if (!updated) throw new DomainError("CONFLICT", "Table was updated by someone else.", 409);
  await recordDiningActivity({
    entityType: "table",
    entityId: input.tableId,
    action: "table.status",
    newState: input.operationalStatus,
    actorId: input.actorId,
  });
  return updated;
}

export async function addWaitlistParty(input: {
  partySize: number;
  guestDisplayName?: string;
  notes?: string;
  estimatedWaitMinutes?: number;
  actorId: string;
}) {
  const db = await getDb();
  const config = await getDiningConfig();
  if (input.partySize > config.maxPartySize) {
    throw new DomainError("VALIDATION_ERROR", "Party size exceeds restaurant maximum.", 422);
  }
  const now = new Date();
  const doc: DiningWaitlistDoc = {
    _id: new ObjectId(),
    partySize: input.partySize,
    guestDisplayName: input.guestDisplayName?.trim(),
    notes: input.notes?.trim(),
    status: "WAITING",
    estimatedWaitMinutes: input.estimatedWaitMinutes,
    arrivedAt: now,
    createdBy: input.actorId,
    version: 1,
    createdAt: now,
    updatedAt: now,
  };
  await db.collection(COLLECTIONS.diningWaitlist).insertOne(doc);
  await recordDiningActivity({
    entityType: "waitlist",
    entityId: String(doc._id),
    action: "waitlist.added",
    newState: "WAITING",
    actorId: input.actorId,
  });
  return doc;
}

export async function updateWaitlistParty(
  id: string,
  patch: Partial<
    Pick<DiningWaitlistDoc, "guestDisplayName" | "notes" | "estimatedWaitMinutes" | "status" | "tableId">
  > & {
    version: number;
  },
) {
  const db = await getDb();
  const { version, ...rest } = patch;
  const updated = await db.collection<DiningWaitlistDoc>(COLLECTIONS.diningWaitlist).findOneAndUpdate(
    { _id: new ObjectId(id), version },
    { $set: { ...rest, updatedAt: new Date() }, $inc: { version: 1 } },
    { returnDocument: "after" },
  );
  if (!updated) throw new DomainError("CONFLICT", "Waitlist entry was updated elsewhere.", 409);
  return updated;
}

export async function createReservationTransactional(input: {
  guestName: string;
  email: string;
  phone: string;
  date: string;
  time: string;
  guests: number;
  tableId: string;
  notes?: string;
  locale: "en" | "ru";
  actorId: string;
}) {
  const { createReservationWithAllocation } = await import("@/server/services/dining-reservation-allocation");
  const result = await createReservationWithAllocation({ ...input, source: "admin" });
  return result.reservation;
}

export async function seatWaitlistPartyTransactional(input: {
  id: string;
  tableId: string;
  actorId: string;
  requestId?: string;
}) {
  return runDiningTransaction(async (tx) => {
    const db = await getDb();
    const entry = await db.collection<DiningWaitlistDoc>(COLLECTIONS.diningWaitlist).findOne(
      { _id: new ObjectId(input.id), status: { $in: ["WAITING", "NOTIFIED"] } },
      { session: tx.session },
    );
    if (!entry) throw new DomainError("NOT_FOUND", "Waitlist entry not available.", 404);
    const session = await openTableSession(
      {
        tableId: input.tableId,
        guestCount: entry.partySize,
        source: "WALK_IN",
        waitlistId: input.id,
        guestDisplayName: entry.guestDisplayName,
        actorId: input.actorId,
        requestId: input.requestId,
      },
      tx.session,
    );
    const updated = await db.collection<DiningWaitlistDoc>(COLLECTIONS.diningWaitlist).findOneAndUpdate(
      { _id: entry._id, version: entry.version, status: { $in: ["WAITING", "NOTIFIED"] } },
      { $set: { status: "SEATED", tableId: input.tableId, updatedAt: new Date() }, $inc: { version: 1 } },
      { returnDocument: "after", session: tx.session },
    );
    if (!updated) throw new DomainError("CONFLICT", "Waitlist entry was updated elsewhere.", 409);
    await recordDiningActivity(
      {
        entityType: "waitlist",
        entityId: input.id,
        action: "waitlist.seated",
        previousState: entry.status,
        newState: "SEATED",
        actorId: input.actorId,
      },
      tx.session,
    );
    return { session, waitlist: updated };
  });
}

export async function registerWalkIn(input: {
  tableId: string;
  guestCount: number;
  guestDisplayName?: string;
  actorId: string;
  requestId?: string;
}) {
  return openTableSession({
    tableId: input.tableId,
    guestCount: input.guestCount,
    source: "WALK_IN",
    guestDisplayName: input.guestDisplayName,
    actorId: input.actorId,
    requestId: input.requestId,
  });
}

export async function transitionReservationStatus(input: {
  id: string;
  status: ReservationStatus;
  version: number;
  actorId: string;
}) {
  const updated = await setReservationStatus(input.id, input.status, input.version, input.actorId);
  if (input.status === "CANCELLED") {
    await emitNotificationEvent({
      eventType: "dining.reservation.cancelled",
      entityType: "dining_reservation",
      entityId: input.id,
      actorId: input.actorId,
      payload: { code: updated.code },
    });
    scheduleNotificationProcessing();
  }
  if (input.status !== "CANCELLED" && input.status !== "NO_SHOW") {
    await recordDiningActivity({
      entityType: "reservation",
      entityId: input.id,
      action: "reservation.status",
      newState: input.status,
      actorId: input.actorId,
    });
  }
  return updated;
}

const ORDER_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  RECEIVED: ["PREPARING", "CANCELLED"],
  PREPARING: ["READY", "CANCELLED"],
  READY: ["COMPLETED", "CANCELLED"],
  COMPLETED: [],
  CANCELLED: [],
};

function statusTimestampField(status: OrderStatus): keyof NonNullable<OrderDoc["statusAt"]> | null {
  if (status === "PREPARING") return "preparingAt";
  if (status === "READY") return "readyAt";
  if (status === "COMPLETED") return "completedAt";
  if (status === "CANCELLED") return "cancelledAt";
  return null;
}

export async function createStaffOrder(input: {
  tableSessionId: string;
  items: OrderItemInput[];
  notes?: string;
  actorId: string;
  idempotencyKey?: string;
  requestId?: string;
}) {
  const payloadFingerprint = normalizeStaffOrderPayload(input.items);
  return runDiningTransaction(async ({ session }) => {
    const db = await getDb();
    if (input.idempotencyKey?.trim()) {
      const existing = await db.collection<OrderDoc>(COLLECTIONS.diningOrders).findOne(
        { staffIdempotencyKey: input.idempotencyKey.trim() },
        { session },
      );
      if (existing) {
        if (
          existing.staffIdempotencyPayload &&
          existing.staffIdempotencyPayload !== payloadFingerprint
        ) {
          throw new DomainError(
            "CONFLICT",
            "This idempotency key was already used with different order items.",
            409,
          );
        }
        return existing;
      }
    }
    const seating = await db.collection<DiningTableSessionDoc>(COLLECTIONS.diningTableSessions).findOne(
      { _id: new ObjectId(input.tableSessionId), status: "ACTIVE" },
      { session },
    );
    if (!seating) throw new DomainError("CONFLICT", "Seating session is not active.", 409);
    const now = new Date();
    const claimed = await db.collection<DiningTableSessionDoc>(COLLECTIONS.diningTableSessions).findOneAndUpdate(
      { _id: seating._id, status: "ACTIVE", version: seating.version },
      { $inc: { version: 1 }, $set: { updatedAt: now } },
      { returnDocument: "after", session },
    );
    if (!claimed) throw new DomainError("CONFLICT", "Seating session is closing or was updated.", 409);
    const { lines, currency, total } = await priceOrderItems(input.items, { staffMenu: true });
    const table = await db.collection<DiningTableDoc>(COLLECTIONS.diningTables).findOne(
      { _id: new ObjectId(claimed.tableId) },
      { session },
    );
    const guestName = claimed.guestDisplayName?.trim() || "Table guest";
    let reservationCode: string | undefined;
    let guestEmail = "staff-order@peacock.local";
    let guestPhone = "0000000000";
    let linkedReservation: ReservationDoc | null = null;
    if (claimed.reservationId && ObjectId.isValid(claimed.reservationId)) {
      linkedReservation = await db.collection<ReservationDoc>(COLLECTIONS.tableReservations).findOne(
        { _id: new ObjectId(claimed.reservationId) },
        { session },
      );
      reservationCode = linkedReservation?.code;
      if (linkedReservation) {
        guestEmail = linkedReservation.email;
        guestPhone = linkedReservation.phone;
      }
    }
    const doc: OrderDoc = {
      _id: new ObjectId(),
      code: Math.random().toString(36).slice(2, 10).toUpperCase(),
      guestName: linkedReservation?.guestName || guestName,
      email: guestEmail,
      phone: guestPhone,
      notes: input.notes?.trim() ?? "",
      locale: linkedReservation?.locale ?? "en",
      reservationCode,
      reservationId: claimed.reservationId,
      source: "STAFF",
      tableId: claimed.tableId,
      tableName: linkedReservation?.tableName ?? table?.name,
      tableSessionId: String(claimed._id),
      createdBy: input.actorId,
      staffIdempotencyKey: input.idempotencyKey?.trim() || undefined,
      staffIdempotencyPayload: input.idempotencyKey?.trim() ? payloadFingerprint : undefined,
      items: lines,
      total,
      currency,
      status: "RECEIVED",
      statusAt: { receivedAt: now },
      version: 1,
      createdAt: now,
      updatedAt: now,
    };
    await db.collection(COLLECTIONS.diningOrders).insertOne(doc, { session });
    if (linkedReservation && !linkedReservation.orderId) {
      await db.collection<ReservationDoc>(COLLECTIONS.tableReservations).updateOne(
        { _id: linkedReservation._id, orderId: { $exists: false } },
        {
          $set: { orderCode: doc.code, orderId: String(doc._id), updatedAt: now },
          $inc: { version: 1 },
        },
        { session },
      );
    }
    await recordDiningActivity(
      {
        entityType: "order",
        entityId: String(doc._id),
        action: "order.created",
        newState: "RECEIVED",
        actorId: input.actorId,
        metadata: { source: "STAFF", tableId: claimed.tableId, tableName: table?.name ?? null },
      },
      session,
    );
    if (input.requestId) {
      await writeAuditLog(
        {
          actorId: input.actorId,
          action: "dining.order.create",
          targetType: "order",
          targetId: String(doc._id),
          requestId: input.requestId,
          summary: doc.code,
        },
        { session },
      );
    }
    await emitNotificationEvent(
      {
        eventType: "dining.order.received",
        entityType: "dining_order",
        entityId: String(doc._id),
        actorId: input.actorId,
        payload: { code: doc.code },
      },
      { session },
    );
    scheduleNotificationProcessing();
    return doc;
  });
}

export async function acknowledgeWebsiteOrder(input: { id: string; actorId: string; requestId?: string }) {
  return runDiningTransaction(async ({ session }) => {
    const db = await getDb();
    const existing = await db.collection<OrderDoc>(COLLECTIONS.diningOrders).findOne(
      { _id: new ObjectId(input.id) },
      { session },
    );
    if (!existing) throw new DomainError("NOT_FOUND", "Order not found.", 404);
    if (existing.source !== "PUBLIC") {
      throw new DomainError("CONFLICT", "Only website orders can be confirmed this way.", 409);
    }
    if (existing.acknowledgedAt) {
      throw new DomainError("CONFLICT", "This order was already confirmed.", 409);
    }
    const now = new Date();
    const updated = await db.collection<OrderDoc>(COLLECTIONS.diningOrders).findOneAndUpdate(
      { _id: existing._id, version: existing.version, acknowledgedAt: { $exists: false } },
      { $set: { acknowledgedAt: now, updatedAt: now }, $inc: { version: 1 } },
      { returnDocument: "after", session },
    );
    if (!updated) throw new DomainError("CONFLICT", "Order was updated by someone else.", 409);
    await recordDiningActivity(
      {
        entityType: "order",
        entityId: input.id,
        action: "order.acknowledged",
        newState: "acknowledged",
        actorId: input.actorId,
        metadata: { source: "PUBLIC" },
      },
      session,
    );
    if (input.requestId) {
      await writeAuditLog(
        {
          actorId: input.actorId,
          action: "dining.order.acknowledge",
          targetType: "order",
          targetId: input.id,
          requestId: input.requestId,
          summary: updated.code,
        },
        { session },
      );
    }
    return updated;
  });
}

export async function transitionKitchenOrderStatus(input: {
  id: string;
  status: OrderStatus;
  version: number;
  actorId: string;
  requestId?: string;
}) {
  return runDiningTransaction(async ({ session }) => {
    const db = await getDb();
    const existing = await db.collection<OrderDoc>(COLLECTIONS.diningOrders).findOne(
      { _id: new ObjectId(input.id), version: input.version },
      { session },
    );
    if (!existing) throw new DomainError("CONFLICT", "Order was updated by someone else.", 409);
    if (existing.source === "PUBLIC" && (input.status === "PREPARING" || input.status === "READY")) {
      throw new DomainError("CONFLICT", "Website orders are confirmed from the order drawer, not the kitchen queue.", 409);
    }
    const allowed = ORDER_TRANSITIONS[existing.status];
    if (!allowed.includes(input.status)) {
      throw new DomainError("CONFLICT", `Cannot move order from ${existing.status} to ${input.status}.`, 409);
    }
    const now = new Date();
    const atField = statusTimestampField(input.status);
    const statusAt = { ...(existing.statusAt ?? {}), ...(atField ? { [atField]: now } : {}) };
    const updated = await db.collection<OrderDoc>(COLLECTIONS.diningOrders).findOneAndUpdate(
      { _id: existing._id, version: input.version },
      { $set: { status: input.status, statusAt, updatedAt: now }, $inc: { version: 1 } },
      { returnDocument: "after", session },
    );
    if (!updated) throw new DomainError("CONFLICT", "Order was updated by someone else.", 409);
    await recordDiningActivity(
      {
        entityType: "order",
        entityId: input.id,
        action: "order.status",
        previousState: existing.status,
        newState: input.status,
        actorId: input.actorId,
      },
      session,
    );
    if (input.requestId) {
      await writeAuditLog(
        {
          actorId: input.actorId,
          action: "dining.order.status",
          targetType: "order",
          targetId: input.id,
          requestId: input.requestId,
          summary: input.status,
        },
        { session },
      );
    }
    if (input.status === "PREPARING") {
      await emitNotificationEvent(
        {
          eventType: "dining.order.preparing",
          entityType: "dining_order",
          entityId: input.id,
          actorId: input.actorId,
          payload: { code: updated.code },
        },
        { session },
      );
    }
    if (input.status === "READY") {
      await emitNotificationEvent(
        {
          eventType: "dining.order.ready",
          entityType: "dining_order",
          entityId: input.id,
          actorId: input.actorId,
          payload: { code: updated.code },
        },
        { session },
      );
    }
    if (input.status === "COMPLETED") {
      await emitNotificationEvent(
        {
          eventType: "dining.order.completed",
          entityType: "dining_order",
          entityId: input.id,
          actorId: input.actorId,
          payload: { code: updated.code },
        },
        { session },
      );
    }
    if (input.status === "PREPARING" || input.status === "READY" || input.status === "COMPLETED") {
      scheduleNotificationProcessing();
    }
    return updated;
  });
}

export async function getRestaurantReports(from: string, to: string) {
  const db = await getDb();
  const reservations = await db
    .collection(COLLECTIONS.tableReservations)
    .aggregate<{ _id: string; count: number }>([
      { $match: { date: { $gte: from, $lte: to } } },
      { $group: { _id: "$status", count: { $sum: 1 } } },
    ])
    .toArray();
  const walkIns = await db.collection(COLLECTIONS.diningTableSessions).countDocuments({
    source: "WALK_IN",
    openedAt: { $gte: new Date(`${from}T00:00:00.000Z`), $lte: new Date(`${to}T23:59:59.999Z`) },
  });
  const orderVolume = await db.collection(COLLECTIONS.diningOrders).countDocuments({
    createdAt: { $gte: new Date(`${from}T00:00:00.000Z`), $lte: new Date(`${to}T23:59:59.999Z`) },
  });
  const gross = await db
    .collection(COLLECTIONS.diningOrders)
    .aggregate<{ total: number }>([
      {
        $match: {
          status: { $ne: "CANCELLED" },
          createdAt: { $gte: new Date(`${from}T00:00:00.000Z`), $lte: new Date(`${to}T23:59:59.999Z`) },
        },
      },
      { $group: { _id: null, total: { $sum: "$total" } } },
    ])
    .toArray();
  const arrivals = reservations.find((r) => r._id === "SEATED")?.count ?? 0;
  const noShows = reservations.find((r) => r._id === "NO_SHOW")?.count ?? 0;
  const cancelled = reservations.find((r) => r._id === "CANCELLED")?.count ?? 0;
  const confirmed = reservations.reduce((sum, row) => sum + row.count, 0);
  const waitlistVolume = await db.collection(COLLECTIONS.diningWaitlist).countDocuments({
    arrivedAt: { $gte: new Date(`${from}T00:00:00.000Z`), $lte: new Date(`${to}T23:59:59.999Z`) },
  });
  const sessions = await db
    .collection(COLLECTIONS.diningTableSessions)
    .find({
      openedAt: { $gte: new Date(`${from}T00:00:00.000Z`), $lte: new Date(`${to}T23:59:59.999Z`) },
      closedAt: { $exists: true },
    })
    .project({ openedAt: 1, closedAt: 1 })
    .limit(5000)
    .toArray();
  const seatingDurations = sessions
    .map((row) => (row.closedAt && row.openedAt ? row.closedAt.getTime() - row.openedAt.getTime() : 0))
    .filter((ms) => ms > 0);
  const avgSeatingMinutes =
    seatingDurations.length > 0
      ? Math.round(seatingDurations.reduce((sum, ms) => sum + ms, 0) / seatingDurations.length / 60_000)
      : null;

  const popularItems = await db
    .collection(COLLECTIONS.diningOrders)
    .aggregate<{ _id: string; quantity: number }>([
      {
        $match: {
          status: { $ne: "CANCELLED" },
          createdAt: { $gte: new Date(`${from}T00:00:00.000Z`), $lte: new Date(`${to}T23:59:59.999Z`) },
        },
      },
      { $unwind: "$items" },
      {
        $group: {
          _id: "$items.name.en",
          quantity: { $sum: "$items.quantity" },
        },
      },
      { $sort: { quantity: -1 } },
      { $limit: 10 },
    ])
    .toArray();

  return {
    range: { from, to },
    reservationsByStatus: reservations,
    reservationTotal: confirmed,
    guestArrivals: arrivals,
    noShowRate: confirmed > 0 ? Number((noShows / confirmed).toFixed(4)) : 0,
    cancellationRate: confirmed > 0 ? Number((cancelled / confirmed).toFixed(4)) : 0,
    walkInSessionCount: walkIns,
    waitlistVolume,
    averageSeatingDurationMinutes: avgSeatingMinutes,
    ordersByStatus: await db
      .collection(COLLECTIONS.diningOrders)
      .aggregate<{ _id: string; count: number }>([
        {
          $match: { createdAt: { $gte: new Date(`${from}T00:00:00.000Z`), $lte: new Date(`${to}T23:59:59.999Z`) } },
        },
        { $group: { _id: "$status", count: { $sum: 1 } } },
      ])
      .toArray(),
    popularMenuItems: popularItems,
    orderVolume,
    grossRecordedOrderValue: gross[0]?.total ?? 0,
    metricsNote:
      "Rates use reservation rows in range as denominator. Gross recorded order value is not verified paid revenue. Seating duration uses closed sessions only.",
  };
}

export function reservationsOverlap(
  aStart: number,
  aEnd: number,
  bStart: number,
  bEnd: number,
) {
  return rangesOverlap(aStart, aEnd, bStart, bEnd);
}