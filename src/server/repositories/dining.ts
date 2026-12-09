import "server-only";
import { randomBytes } from "node:crypto";
import { ObjectId } from "mongodb";
import { getDb } from "@/lib/db/client";
import { COLLECTIONS } from "@/lib/db/collections";
import { escapeRegexLiteral } from "@/lib/admin/list-params";
import { buildSlots, isReservationStartAllowed, minutesOf, partyFits, rangesOverlap } from "@/lib/dining/slots";
import { DomainError } from "@/lib/errors/api";
import { runDiningTransaction } from "@/lib/dining/dining-transaction";
import { compareMenuItemsByCatalog } from "@/lib/dining/menu-catalog";
import { emitNotificationEvent } from "@/server/services/notifications/emit";
import { scheduleNotificationProcessing } from "@/server/services/notifications/schedule";

export type DiningConfigDoc = {
  _id: "default";
  timezone: "Asia/Colombo";
  openTime: string;
  closeTime: string;
  slotMinutes: number;
  durationMinutes: number;
  maxPartySize: number;
  updatedAt: Date;
};

export type DiningTableDoc = {
  _id: ObjectId;
  name: string;
  seats: number;
  active: boolean;
  sortOrder: number;
  operationalStatus?: "AVAILABLE" | "OCCUPIED" | "CLEANING" | "UNAVAILABLE";
  version: number;
  createdAt: Date;
  updatedAt: Date;
};

export type ReservationStatus = "CONFIRMED" | "SEATED" | "COMPLETED" | "NO_SHOW" | "CANCELLED";

export type ReservationDoc = {
  _id: ObjectId;
  code: string;
  guestName: string;
  email: string;
  phone: string;
  date: string;
  startMinutes: number;
  endMinutes: number;
  durationMinutes: number;
  guests: number;
  tableId: string;
  tableName: string;
  status: ReservationStatus;
  notes: string;
  locale: "en" | "ru";
  orderCode?: string;
  orderId?: string;
  version: number;
  operational?: {
    checkedInAt?: Date;
    checkedInBy?: string;
  };
  createdAt: Date;
  updatedAt: Date;
};

export type MenuChoice = { id: string; name: { en: string; ru: string }; priceDelta: number };
export type MenuGroup = { id: string; name: { en: string; ru: string }; required: boolean; choices: MenuChoice[] };

export type MenuItemDoc = {
  _id: ObjectId;
  name: { en: string; ru: string };
  description: { en: string; ru: string };
  price: number;
  currency: string;
  category: string;
  published: boolean;
  /** When false, staff may not add item to new orders (public menu list unchanged). */
  orderable?: boolean;
  sortOrder: number;
  image?: string | null;
  optionGroups: MenuGroup[];
  version: number;
  createdAt: Date;
  updatedAt: Date;
};

export type OrderStatus = "RECEIVED" | "PREPARING" | "READY" | "COMPLETED" | "CANCELLED";

export type OrderLine = {
  menuItemId: string;
  name: { en: string; ru: string };
  quantity: number;
  unitPrice: number;
  lineTotal: number;
  selections: Array<{ groupId: string; choiceId: string; label: { en: string; ru: string } }>;
};

export type OrderSource = "PUBLIC" | "STAFF";

export type OrderStatusTimestamps = {
  receivedAt?: Date;
  preparingAt?: Date;
  readyAt?: Date;
  completedAt?: Date;
  cancelledAt?: Date;
};

export type OrderDoc = {
  _id: ObjectId;
  code: string;
  guestName: string;
  email: string;
  phone: string;
  notes: string;
  locale: "en" | "ru";
  reservationCode?: string;
  reservationId?: string;
  source?: OrderSource;
  tableId?: string;
  tableName?: string;
  tableSessionId?: string;
  createdBy?: string;
  staffIdempotencyKey?: string;
  staffIdempotencyPayload?: string;
  items: OrderLine[];
  total: number;
  currency: string;
  status: OrderStatus;
  statusAt?: OrderStatusTimestamps;
  version: number;
  acknowledgedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
};

/** Mongo filter: staff / in-house kitchen tickets only (excludes website checkout). */
export const KITCHEN_ORDER_SOURCE_FILTER = { source: { $ne: "PUBLIC" as const } };

export function normalizeStaffOrderPayload(items: OrderItemInput[]): string {
  const normalized = items.map((item) => ({
    menuItemId: item.menuItemId,
    quantity: item.quantity,
    selections: [...item.selections].sort(
      (a, b) => a.groupId.localeCompare(b.groupId) || a.choiceId.localeCompare(b.choiceId),
    ),
  }));
  normalized.sort((a, b) => a.menuItemId.localeCompare(b.menuItemId));
  return JSON.stringify(normalized);
}

export type OrderItemInput = {
  menuItemId: string;
  quantity: number;
  selections: Array<{ groupId: string; choiceId: string }>;
};

const DEFAULT_CONFIG: Omit<DiningConfigDoc, "updatedAt"> = {
  _id: "default",
  timezone: "Asia/Colombo",
  openTime: "12:00",
  closeTime: "22:00",
  slotMinutes: 30,
  durationMinutes: 90,
  maxPartySize: 12,
};

function idOrThrow(id: string, label: string) {
  if (!ObjectId.isValid(id)) throw new DomainError("VALIDATION_ERROR", `Invalid ${label}.`, 400);
  return new ObjectId(id);
}

export function normalizeEmail(email: string) {
  return email.trim().toLowerCase();
}

export function normalizePhone(phone: string) {
  return phone.replace(/\D/g, "");
}

function newCode() {
  return randomBytes(5).toString("hex").slice(0, 8).toUpperCase();
}

function contactMatches(doc: { email: string; phone: string }, email?: string, phone?: string) {
  const emailOk = email ? doc.email === normalizeEmail(email) : false;
  const phoneOk = phone ? doc.phone === normalizePhone(phone) : false;
  return emailOk || phoneOk;
}

export async function getDiningConfig(): Promise<DiningConfigDoc> {
  const db = await getDb();
  const existing = await db.collection<DiningConfigDoc>(COLLECTIONS.diningConfig).findOne({ _id: "default" });
  if (existing) return existing;
  const doc = { ...DEFAULT_CONFIG, updatedAt: new Date() };
  await db.collection<DiningConfigDoc>(COLLECTIONS.diningConfig).insertOne(doc);
  return doc;
}

export async function saveDiningConfig(input: Omit<DiningConfigDoc, "_id" | "timezone" | "updatedAt">) {
  const db = await getDb();
  const doc: DiningConfigDoc = { _id: "default", timezone: "Asia/Colombo", ...input, updatedAt: new Date() };
  await db.collection<DiningConfigDoc>(COLLECTIONS.diningConfig).replaceOne({ _id: "default" }, doc, { upsert: true });
  return doc;
}

export type TableListQuery = { q?: string; active?: "true" | "false" | "ALL" };

export async function listTables(activeOnly = false) {
  return listTablesQuery({ active: activeOnly ? "true" : "ALL" });
}

export async function listTablesQuery(query: TableListQuery = {}) {
  const db = await getDb();
  const filter: Record<string, unknown> = {};
  if (query.active === "true") filter.active = true;
  if (query.active === "false") filter.active = false;
  const q = query.q?.trim();
  if (q) {
    const pattern = escapeRegexLiteral(q);
    filter.name = { $regex: pattern, $options: "i" };
  }
  return db
    .collection<DiningTableDoc>(COLLECTIONS.diningTables)
    .find(filter)
    .sort({ sortOrder: 1, name: 1 })
    .limit(100)
    .toArray();
}

export async function createTable(input: Pick<DiningTableDoc, "name" | "seats" | "active" | "sortOrder">) {
  const db = await getDb();
  const now = new Date();
  const result = await db.collection<DiningTableDoc>(COLLECTIONS.diningTables).insertOne({
    _id: new ObjectId(),
    ...input,
    version: 1,
    createdAt: now,
    updatedAt: now,
  });
  return result.insertedId;
}

export async function updateTable(id: string, input: Partial<Pick<DiningTableDoc, "name" | "seats" | "active" | "sortOrder">> & { version: number }) {
  const db = await getDb();
  const { version, ...rest } = input;
  const updated = await db.collection<DiningTableDoc>(COLLECTIONS.diningTables).findOneAndUpdate(
    { _id: idOrThrow(id, "table id"), version },
    { $set: { ...rest, updatedAt: new Date() }, $inc: { version: 1 } },
    { returnDocument: "after" },
  );
  if (!updated) throw new DomainError("CONFLICT", "Table was updated by someone else.", 409);
  return updated;
}

export async function availabilityFor(date: string, guests: number) {
  const config = await getDiningConfig();
  if (guests > config.maxPartySize) {
    throw new DomainError("VALIDATION_ERROR", "Party size is above the restaurant maximum.", 422);
  }
  const slots = buildSlots(config).filter((time) => isReservationStartAllowed(date, time));
  const tables = (await listTables(true)).filter((table) => partyFits(table.seats, guests));
  const db = await getDb();
  const reservations = await db
    .collection<ReservationDoc>(COLLECTIONS.tableReservations)
    .find({ date, status: "CONFIRMED", tableId: { $in: tables.map((table) => String(table._id)) } })
    .project({ tableId: 1, startMinutes: 1, endMinutes: 1 })
    .toArray();

  return {
    timezone: config.timezone,
    durationMinutes: config.durationMinutes,
    slots: slots.map((time) => {
      const start = minutesOf(time)!;
      const end = start + config.durationMinutes;
      const free = tables.filter(
        (table) =>
          !reservations.some(
            (reservation) =>
              reservation.tableId === String(table._id) &&
              rangesOverlap(start, end, reservation.startMinutes, reservation.endMinutes),
          ),
      );
      return {
        time,
        tables: free.map((table) => ({ id: String(table._id), name: table.name, seats: table.seats })),
      };
    }),
  };
}

export type CreateReservationResult = {
  reservation: ReservationDoc;
  order?: OrderDoc;
};

export async function createReservation(input: {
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
}): Promise<CreateReservationResult> {
  const { createReservationWithAllocation } = await import("@/server/services/dining-reservation-allocation");
  return createReservationWithAllocation({ ...input, source: "public" });
}

export type ReservationListQuery = {
  page?: number;
  pageSize?: number;
  q?: string;
  status?: ReservationStatus | "ALL";
  date?: string;
  from?: string;
  to?: string;
  tableId?: string;
  guests?: number;
};

export async function listReservations(page = 1) {
  return listReservationsQuery({ page });
}

export async function listReservationsQuery(query: ReservationListQuery) {
  const db = await getDb();
  const page = Math.max(query.page ?? 1, 1);
  const limit = Math.min(query.pageSize ?? 30, 50);
  const skip = (page - 1) * limit;
  const filter: Record<string, unknown> = {};
  if (query.status && query.status !== "ALL") filter.status = query.status;
  if (query.date?.trim()) filter.date = query.date.trim();
  if (query.tableId?.trim()) filter.tableId = query.tableId.trim();
  if (query.guests && query.guests > 0) filter.guests = query.guests;
  if (query.from?.trim() || query.to?.trim()) {
    const range: Record<string, string> = {};
    if (query.from?.trim()) range.$gte = query.from.trim();
    if (query.to?.trim()) range.$lte = query.to.trim();
    filter.date = range;
  }
  const q = query.q?.trim();
  if (q) {
    const pattern = escapeRegexLiteral(q);
    filter.$or = [
      { code: { $regex: pattern, $options: "i" } },
      { guestName: { $regex: pattern, $options: "i" } },
      { tableName: { $regex: pattern, $options: "i" } },
    ];
  }
  const items = await db
    .collection<ReservationDoc>(COLLECTIONS.tableReservations)
    .find(filter)
    .sort({ date: -1, startMinutes: 1 })
    .skip(skip)
    .limit(limit)
    .toArray();
  const total = await db.collection(COLLECTIONS.tableReservations).countDocuments(filter);
  return { items, page, pageSize: limit, total };
}

export async function listReservationsForScheduleDate(date: string, limit = 200) {
  const db = await getDb();
  const items = await db
    .collection<ReservationDoc>(COLLECTIONS.tableReservations)
    .find({ date })
    .sort({ startMinutes: 1, tableName: 1 })
    .limit(Math.min(limit, 200))
    .toArray();
  return items;
}

export async function reservationCountsByDate(from: string, to: string) {
  const db = await getDb();
  const rows = await db
    .collection(COLLECTIONS.tableReservations)
    .aggregate<{ _id: string; count: number }>([
      { $match: { date: { $gte: from, $lte: to } } },
      { $group: { _id: "$date", count: { $sum: 1 } } },
      { $sort: { _id: 1 } },
    ])
    .toArray();
  return rows;
}

export async function findReservationForGuest(code: string, email?: string, phone?: string) {
  const db = await getDb();
  const doc = await db.collection<ReservationDoc>(COLLECTIONS.tableReservations).findOne({ code: code.trim().toUpperCase() });
  if (!doc || !contactMatches(doc, email, phone)) {
    throw new DomainError("NOT_FOUND", "Reservation not found.", 404);
  }
  return doc;
}

export async function cancelReservationForGuest(code: string, email?: string, phone?: string) {
  const doc = await findReservationForGuest(code, email, phone);
  if (doc.status !== "CONFIRMED") {
    throw new DomainError("CONFLICT", "This reservation can no longer be cancelled online.", 409);
  }
  return setReservationStatus(String(doc._id), "CANCELLED", doc.version, "public");
}

export async function setReservationStatus(
  id: string,
  status: ReservationStatus,
  version: number,
  actorId = "system",
) {
  if (status === "CANCELLED") {
    const { cancelReservationWithAllocation } = await import("@/server/services/dining-reservation-allocation");
    return cancelReservationWithAllocation(id, version, actorId);
  }
  if (status === "NO_SHOW") {
    const { markReservationNoShowWithAllocation } = await import("@/server/services/dining-reservation-allocation");
    return markReservationNoShowWithAllocation(id, version, actorId);
  }
  const db = await getDb();
  const updated = await db.collection<ReservationDoc>(COLLECTIONS.tableReservations).findOneAndUpdate(
    { _id: idOrThrow(id, "reservation id"), version },
    { $set: { status, updatedAt: new Date() }, $inc: { version: 1 } },
    { returnDocument: "after" },
  );
  if (!updated) throw new DomainError("CONFLICT", "Reservation was updated by someone else.", 409);
  return updated;
}

export async function listMenu(publishedOnly = false, options?: { search?: string }) {
  const db = await getDb();
  const filter: Record<string, unknown> = publishedOnly ? { published: true } : {};
  const search = options?.search?.trim().slice(0, 80);
  if (search) {
    const pattern = escapeRegexLiteral(search);
    filter.$or = [
      { "name.en": { $regex: pattern, $options: "i" } },
      { "name.ru": { $regex: pattern, $options: "i" } },
    ];
  }
  const items = await db
    .collection<MenuItemDoc>(COLLECTIONS.menuItems)
    .find(filter)
    .limit(120)
    .toArray();
  if (publishedOnly || search) {
    return items.sort(compareMenuItemsByCatalog);
  }
  return items.sort((a, b) => {
    const cat = a.category.localeCompare(b.category);
    if (cat !== 0) return cat;
    return a.sortOrder - b.sortOrder || a.name.en.localeCompare(b.name.en);
  });
}

export type MenuListQuery = {
  page?: number;
  pageSize?: number;
  q?: string;
  category?: string;
  published?: "true" | "false" | "ALL";
  sort?: "sortOrder" | "name" | "updatedAt";
  dir?: "asc" | "desc";
};

export async function listMenuForAdmin(query: MenuListQuery = {}) {
  return listMenuForAdminQuery(query);
}

export async function listMenuForAdminQuery(query: MenuListQuery = {}) {
  const db = await getDb();
  const page = Math.max(query.page ?? 1, 1);
  const limit = Math.min(query.pageSize ?? 100, 100);
  const skip = (page - 1) * limit;
  const filter: Record<string, unknown> = {};
  if (query.category && query.category !== "ALL") filter.category = query.category;
  if (query.published === "true") filter.published = true;
  if (query.published === "false") filter.published = false;
  const q = query.q?.trim();
  if (q) {
    const pattern = escapeRegexLiteral(q);
    filter.$or = [
      { "name.en": { $regex: pattern, $options: "i" } },
      { "name.ru": { $regex: pattern, $options: "i" } },
    ];
  }
  const sortField =
    query.sort === "updatedAt" ? "updatedAt" : query.sort === "name" ? "name.en" : "sortOrder";
  const sortDir = query.dir === "desc" ? -1 : 1;
  const items = await db
    .collection<MenuItemDoc>(COLLECTIONS.menuItems)
    .find(filter)
    .sort({ category: 1, [sortField]: sortDir, "name.en": 1 })
    .skip(skip)
    .limit(limit)
    .toArray();
  const total = await db.collection(COLLECTIONS.menuItems).countDocuments(filter);
  const published = await db.collection(COLLECTIONS.menuItems).countDocuments({ ...filter, published: true });
  const drafts = await db.collection(COLLECTIONS.menuItems).countDocuments({ ...filter, published: false });
  return { items, total, page, pageSize: limit, stats: { published, drafts } };
}

export async function listOrdersForBoard(limitPerStatus = 15, options?: { staffKitchenOnly?: boolean }) {
  const db = await getDb();
  const statuses: OrderStatus[] = ["RECEIVED", "PREPARING", "READY", "COMPLETED", "CANCELLED"];
  const buckets: Record<string, OrderDoc[]> = {};
  const sourceFilter = options?.staffKitchenOnly ? KITCHEN_ORDER_SOURCE_FILTER : {};
  let activeTotal = 0;
  for (const status of statuses) {
    const items = await db
      .collection<OrderDoc>(COLLECTIONS.diningOrders)
      .find({ status, ...sourceFilter })
      .sort({ createdAt: -1 })
      .limit(limitPerStatus)
      .toArray();
    buckets[status] = items;
    if (status === "RECEIVED" || status === "PREPARING" || status === "READY") {
      activeTotal += await db.collection(COLLECTIONS.diningOrders).countDocuments({ status, ...sourceFilter });
    }
  }
  return { buckets, activeTotal };
}

export async function createMenuItem(input: Omit<MenuItemDoc, "_id" | "version" | "createdAt" | "updatedAt">) {
  const db = await getDb();
  const now = new Date();
  const result = await db.collection<MenuItemDoc>(COLLECTIONS.menuItems).insertOne({
    _id: new ObjectId(),
    ...input,
    version: 1,
    createdAt: now,
    updatedAt: now,
  });
  return result.insertedId;
}

export async function updateMenuItem(
  id: string,
  input: Partial<Omit<MenuItemDoc, "_id" | "version" | "createdAt" | "updatedAt">> & { version: number },
  session?: import("mongodb").ClientSession,
) {
  const db = await getDb();
  const { version, ...rest } = input;
  const updated = await db.collection<MenuItemDoc>(COLLECTIONS.menuItems).findOneAndUpdate(
    { _id: idOrThrow(id, "menu item id"), version },
    { $set: { ...rest, updatedAt: new Date() }, $inc: { version: 1 } },
    { returnDocument: "after", ...(session ? { session } : {}) },
  );
  if (!updated) throw new DomainError("CONFLICT", "Menu item was updated by someone else.", 409);
  return updated;
}

export async function priceOrderItems(
  items: OrderItemInput[],
  options: { staffMenu?: boolean } = {},
) {
  const menu = options.staffMenu ? await listMenu(false) : await listMenu(true);
  const lines: OrderLine[] = [];
  let currency = "USD";
  if (items.length === 0) {
    throw new DomainError("VALIDATION_ERROR", "Add at least one menu item.", 422);
  }
  for (const item of items) {
    const dish = menu.find((entry) => String(entry._id) === item.menuItemId);
    if (!dish) throw new DomainError("NOT_FOUND", "A menu item is no longer available.", 404);
    if (!options.staffMenu && !dish.published) {
      throw new DomainError("NOT_FOUND", "A menu item is no longer available.", 404);
    }
    if (dish.orderable === false) {
      throw new DomainError("CONFLICT", "A menu item is temporarily unavailable.", 409);
    }
    currency = dish.currency;
    let unit = dish.price;
    const selections: OrderLine["selections"] = [];
    for (const group of dish.optionGroups) {
      const chosen = item.selections.find((selection) => selection.groupId === group.id);
      if (group.required && !chosen) {
        throw new DomainError("VALIDATION_ERROR", "Choose the required options.", 422);
      }
      if (!chosen) continue;
      const choice = group.choices.find((option) => option.id === chosen.choiceId);
      if (!choice) throw new DomainError("VALIDATION_ERROR", "Choose a listed option.", 422);
      unit += choice.priceDelta;
      selections.push({ groupId: group.id, choiceId: choice.id, label: choice.name });
    }
    lines.push({
      menuItemId: String(dish._id),
      name: dish.name,
      quantity: item.quantity,
      unitPrice: unit,
      lineTotal: unit * item.quantity,
      selections,
    });
  }
  const total = lines.reduce((sum, line) => sum + line.lineTotal, 0);
  return { lines, currency, total };
}

export async function createOrder(input: {
  guestName: string;
  email: string;
  phone: string;
  notes?: string;
  locale: "en" | "ru";
  reservationCode?: string;
  items: OrderItemInput[];
}) {
  const { lines, currency, total } = await priceOrderItems(input.items, { staffMenu: false });

  const db = await getDb();
  let linkedReservation: ReservationDoc | null = null;
  if (input.reservationCode) {
    const code = input.reservationCode.trim().toUpperCase();
    linkedReservation = await db.collection<ReservationDoc>(COLLECTIONS.tableReservations).findOne({ code });
    if (!linkedReservation) {
      throw new DomainError("NOT_FOUND", "Reservation not found.", 404);
    }
    if (linkedReservation.status === "CANCELLED") {
      throw new DomainError("CONFLICT", "That reservation is no longer active.", 409);
    }
    if (linkedReservation.orderId) {
      throw new DomainError("CONFLICT", "This reservation already has a food order.", 409);
    }
    if (!contactMatches(linkedReservation, input.email, input.phone)) {
      throw new DomainError("FORBIDDEN", "Order contact must match the reservation.", 403);
    }
  }

  const now = new Date();
  const orderId = new ObjectId();
  const code = newCode();

  const doc = await runDiningTransaction(async ({ session }) => {
    const orderDoc: OrderDoc = {
      _id: orderId,
      code,
      guestName: input.guestName.trim(),
      email: normalizeEmail(input.email),
      phone: normalizePhone(input.phone),
      notes: input.notes?.trim() ?? "",
      locale: input.locale,
      reservationCode: input.reservationCode?.trim().toUpperCase(),
      reservationId: linkedReservation ? String(linkedReservation._id) : undefined,
      source: "PUBLIC",
      tableId: linkedReservation?.tableId,
      tableName: linkedReservation?.tableName,
      items: lines,
      total,
      currency,
      status: "RECEIVED",
      statusAt: { receivedAt: now },
      version: 1,
      createdAt: now,
      updatedAt: now,
    };
    await db.collection<OrderDoc>(COLLECTIONS.diningOrders).insertOne(orderDoc, { session });

    if (linkedReservation) {
      const linked = await db.collection<ReservationDoc>(COLLECTIONS.tableReservations).findOneAndUpdate(
        {
          _id: linkedReservation._id,
          version: linkedReservation.version,
          orderId: { $exists: false },
        },
        {
          $set: { orderCode: orderDoc.code, orderId: String(orderDoc._id), updatedAt: now },
          $inc: { version: 1 },
        },
        { returnDocument: "after", session },
      );
      if (!linked) {
        throw new DomainError("CONFLICT", "Could not link the order to this reservation.", 409);
      }
    }

    await emitNotificationEvent(
      {
        eventType: "dining.website_order.received",
        entityType: "dining_order",
        entityId: String(orderDoc._id),
        payload: {
          code: orderDoc.code,
          guestName: orderDoc.guestName,
          total: orderDoc.total,
          currency: orderDoc.currency,
        },
        deduplicationKey: `dining.website_order.received:${orderDoc._id}`,
      },
      { session },
    );
    return orderDoc;
  });
  scheduleNotificationProcessing();
  return doc;
}

export type OrderListQuery = {
  page?: number;
  pageSize?: number;
  q?: string;
  status?: OrderStatus | "ALL";
};

export async function listOrders(page = 1) {
  return listOrdersQuery({ page });
}

export async function listOrdersQuery(query: OrderListQuery) {
  const db = await getDb();
  const page = Math.max(query.page ?? 1, 1);
  const limit = Math.min(query.pageSize ?? 30, 50);
  const skip = (page - 1) * limit;
  const filter: Record<string, unknown> = {};
  if (query.status && query.status !== "ALL") filter.status = query.status;
  const q = query.q?.trim();
  if (q) {
    const pattern = escapeRegexLiteral(q);
    filter.$or = [
      { code: { $regex: pattern, $options: "i" } },
      { guestName: { $regex: pattern, $options: "i" } },
      { reservationCode: { $regex: pattern, $options: "i" } },
    ];
  }
  const items = await db
    .collection<OrderDoc>(COLLECTIONS.diningOrders)
    .find(filter)
    .sort({ createdAt: -1 })
    .skip(skip)
    .limit(limit)
    .toArray();
  const total = await db.collection(COLLECTIONS.diningOrders).countDocuments(filter);
  const active = await db.collection(COLLECTIONS.diningOrders).countDocuments({
    status: { $in: ["RECEIVED", "PREPARING", "READY"] as OrderStatus[] },
  });
  return { items, page, pageSize: limit, total, stats: { active } };
}

export async function getReservationById(id: string) {
  if (!ObjectId.isValid(id)) return null;
  const db = await getDb();
  return db.collection<ReservationDoc>(COLLECTIONS.tableReservations).findOne({ _id: new ObjectId(id) });
}

export async function listOrdersForReservation(reservationId: string) {
  const db = await getDb();
  return db
    .collection<OrderDoc>(COLLECTIONS.diningOrders)
    .find({ reservationId })
    .sort({ createdAt: -1 })
    .limit(20)
    .toArray();
}

export async function getOrderById(id: string) {
  const db = await getDb();
  return db.collection<OrderDoc>(COLLECTIONS.diningOrders).findOne({ _id: idOrThrow(id, "order id") });
}

export async function findOrderForGuest(code: string, email?: string, phone?: string) {
  const db = await getDb();
  const doc = await db.collection<OrderDoc>(COLLECTIONS.diningOrders).findOne({ code: code.trim().toUpperCase() });
  if (!doc || !contactMatches(doc, email, phone)) throw new DomainError("NOT_FOUND", "Order not found.", 404);
  return doc;
}

export async function cancelOrderForGuest(code: string, email?: string, phone?: string) {
  const doc = await findOrderForGuest(code, email, phone);
  if (doc.status !== "RECEIVED") {
    throw new DomainError("CONFLICT", "This order can no longer be cancelled online.", 409);
  }
  return setOrderStatus(String(doc._id), "CANCELLED", doc.version);
}

export async function setOrderStatus(id: string, status: OrderStatus, version: number) {
  const db = await getDb();
  const updated = await db.collection<OrderDoc>(COLLECTIONS.diningOrders).findOneAndUpdate(
    { _id: idOrThrow(id, "order id"), version },
    { $set: { status, updatedAt: new Date() }, $inc: { version: 1 } },
    { returnDocument: "after" },
  );
  if (!updated) throw new DomainError("CONFLICT", "Order was updated by someone else.", 409);
  return updated;
}
