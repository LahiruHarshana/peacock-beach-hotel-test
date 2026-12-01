import "server-only";
import { getDb } from "@/lib/db/client";
import { COLLECTIONS } from "@/lib/db/collections";
import { hotelTodayDateString } from "@/lib/admin/timezone";
import { formatMinutes } from "@/lib/dining/slots";
import { roleHasPermission, type UserRole } from "@/lib/auth/roles";

export type DashboardAuditRow = {
  id: string;
  action: string;
  targetType: string;
  targetId: string;
  actorId: string;
  at: string;
  summary: string;
};

export type DashboardReservationRow = {
  code: string;
  time: string;
  tableName: string;
  guests: number;
  guestName: string;
  status: string;
};

export type DashboardEnquiryRow = {
  code: string;
  createdAt: string;
  channel: string;
  id?: string;
};

export type DashboardEnquiryCrm = {
  newCount: number;
  active: number;
  unassigned: number;
  dueFollowUps: number;
  overdueFollowUps: number;
  latest: DashboardEnquiryRow[];
};

export type DashboardSnapshot = {
  rooms?: { total: number; published: number; drafts: number };
  events?: { total: number; upcomingPublished: number; drafts: number };
  reviews?: { pending: number };
  dining?: {
    reservationsToday: number;
    activeOrders: number;
    ordersByStatus: Record<string, number>;
    upcomingReservations: DashboardReservationRow[];
  };
  enquiries?: { recentCount: number; latest: DashboardEnquiryRow[] };
  enquiryCrm?: DashboardEnquiryCrm;
  translation?: { incompleteRecords: number };
  audit?: DashboardAuditRow[];
};

function localePairIncomplete(name: { en?: string; ru?: string }, description?: { en?: string; ru?: string }) {
  const fields = [name.en, name.ru, description?.en, description?.ru].map((v) => v?.trim() ?? "");
  return fields.some((v) => v.length === 0);
}

export async function loadDashboardSnapshot(role: UserRole): Promise<DashboardSnapshot> {
  const snapshot: DashboardSnapshot = {};
  const db = await getDb();
  const now = new Date();
  const today = hotelTodayDateString(now);

  if (roleHasPermission(role, "rooms:read")) {
    const total = await db.collection(COLLECTIONS.rooms).countDocuments();
    const published = await db.collection(COLLECTIONS.rooms).countDocuments({ status: "PUBLISHED" });
    snapshot.rooms = { total, published, drafts: total - published };
  }

  if (roleHasPermission(role, "events:read")) {
    const total = await db.collection(COLLECTIONS.events).countDocuments();
    const drafts = await db.collection(COLLECTIONS.events).countDocuments({ status: "DRAFT" });
    const upcomingPublished = await db.collection(COLLECTIONS.events).countDocuments({
      status: "PUBLISHED",
      endAt: { $gte: now },
    });
    snapshot.events = { total, upcomingPublished, drafts };
  }

  if (roleHasPermission(role, "reviews:read")) {
    const pending = await db.collection(COLLECTIONS.reviews).countDocuments({ moderationStatus: "PENDING" });
    snapshot.reviews = { pending };
  }

  if (roleHasPermission(role, "dining:read")) {
    const reservationsToday = await db.collection(COLLECTIONS.tableReservations).countDocuments({
      date: today,
      status: { $nin: ["CANCELLED"] },
    });
    const activeOrders = await db.collection(COLLECTIONS.diningOrders).countDocuments({
      status: { $in: ["RECEIVED", "PREPARING", "READY"] },
    });
    const statusGroups = await db
      .collection(COLLECTIONS.diningOrders)
      .aggregate<{ _id: string; count: number }>([{ $group: { _id: "$status", count: { $sum: 1 } } }])
      .toArray();
    const ordersByStatus = Object.fromEntries(statusGroups.map((row) => [row._id, row.count]));

    const upcoming = await db
      .collection(COLLECTIONS.tableReservations)
      .find({
        $or: [{ date: { $gt: today } }, { date: today }],
        status: { $nin: ["CANCELLED", "COMPLETED", "NO_SHOW"] },
      })
      .sort({ date: 1, startMinutes: 1 })
      .limit(5)
      .project({
        code: 1,
        startMinutes: 1,
        tableName: 1,
        guests: 1,
        guestName: 1,
        status: 1,
        date: 1,
      })
      .toArray();

    snapshot.dining = {
      reservationsToday,
      activeOrders,
      ordersByStatus,
      upcomingReservations: upcoming.map((row) => ({
        code: String(row.code),
        time: `${String(row.date)} ${formatMinutes(Number(row.startMinutes))}`,
        tableName: String(row.tableName),
        guests: Number(row.guests),
        guestName: String(row.guestName),
        status: String(row.status),
      })),
    };
  }

  if (roleHasPermission(role, "enquiries:read")) {
    const { enquiryCrmSummary, listRoomEnquiriesForAdmin } = await import("@/server/repositories/room-enquiries");
    const summary = await enquiryCrmSummary();
    const latest = await listRoomEnquiriesForAdmin({ page: 1, pageSize: 5, sort: "createdAt", dir: "desc" });
    snapshot.enquiryCrm = {
      newCount: summary.newCount,
      active: summary.active,
      unassigned: summary.unassigned,
      dueFollowUps: summary.dueFollowUps,
      overdueFollowUps: summary.overdueFollowUps,
      latest: latest.items.map((row) => ({
        id: String(row._id),
        code: String(row.code),
        createdAt: row.createdAt.toISOString(),
        channel: String(row.channel),
      })),
    };
  } else if (roleHasPermission(role, "rooms:read")) {
    const enquiryCount = await db.collection(COLLECTIONS.roomEnquiries).countDocuments();
    snapshot.enquiries = { recentCount: enquiryCount, latest: [] };
  }

  let incompleteRecords = 0;
  if (roleHasPermission(role, "rooms:read")) {
    const rooms = await db
      .collection(COLLECTIONS.rooms)
      .find({})
      .project({ name: 1, description: 1 })
      .toArray();
    incompleteRecords += rooms.filter((r) =>
      localePairIncomplete(r.name as { en: string; ru: string }, r.description as { en: string; ru: string }),
    ).length;
  }
  if (roleHasPermission(role, "events:read")) {
    const events = await db
      .collection(COLLECTIONS.events)
      .find({})
      .project({ title: 1, description: 1 })
      .toArray();
    incompleteRecords += events.filter((e) =>
      localePairIncomplete(e.title as { en: string; ru: string }, e.description as { en: string; ru: string }),
    ).length;
  }
  if (incompleteRecords > 0) snapshot.translation = { incompleteRecords };

  if (roleHasPermission(role, "audit:read")) {
    const logs = await db
      .collection(COLLECTIONS.auditLogs)
      .find({})
      .sort({ at: -1 })
      .limit(8)
      .toArray();
    snapshot.audit = logs.map((log) => ({
      id: String(log._id),
      action: String(log.action),
      targetType: String(log.targetType),
      targetId: String(log.targetId),
      actorId: String(log.actorId),
      at: (log.at as Date).toISOString(),
      summary: String(log.summary).slice(0, 200),
    }));
  }

  return snapshot;
}