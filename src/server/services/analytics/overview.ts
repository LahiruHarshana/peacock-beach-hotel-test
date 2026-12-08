import "server-only";
import type { UserRole } from "@/lib/auth/roles";
import { roleHasAnalyticsModule } from "@/lib/auth/analytics-permissions";
import { utcBoundsForColomboRange, type NormalizedAnalyticsRange } from "@/lib/analytics/date-range";
import { loadEnquiryReports } from "@/server/queries/enquiry-reports";
import { getRestaurantReports } from "@/server/services/dining-operations";
import { getMediaOverviewMetrics } from "@/server/services/media-dam";
import { loadContentAnalytics } from "@/server/services/analytics/content";
import { getDb } from "@/lib/db/client";
import { COLLECTIONS } from "@/lib/db/collections";
import { enquiryCrmSummary } from "@/server/repositories/room-enquiries";
import { loadRestaurantOrderTrend } from "@/server/services/analytics/restaurant-series";

export type ChartSeriesPoint = { label: string; value: number };

export type ExecutiveOverview = {
  range: NormalizedAnalyticsRange;
  generatedAt: string;
  enquiries?: {
    totalNonSpam: number;
    converted: number;
    conversionRate: number | null;
    overdueFollowUps: number;
    dueFollowUps: number;
    pendingFollowUps: number;
    receivedByDay: ChartSeriesPoint[];
    statusMix: ChartSeriesPoint[];
    compare?: { totalNonSpam: number; converted: number; conversionRate: number | null };
  };
  restaurant?: {
    reservationTotal: number;
    guestArrivals: number;
    walkInSessionCount: number;
    orderVolume: number;
    grossRecordedOrderValue: number;
    averageRecordedOrderValue: number | null;
    reservationStatusMix: ChartSeriesPoint[];
    orderStatusMix: ChartSeriesPoint[];
    ordersByDay: ChartSeriesPoint[];
    compare?: {
      reservationTotal: number;
      orderVolume: number;
      grossRecordedOrderValue: number;
    };
  };
  content?: Awaited<ReturnType<typeof loadContentAnalytics>>;
  media?: {
    protectedOriginals: number;
    assets: number;
    missingChecksum: number;
    databaseSlotMappings: number;
    expectedSlotMappings: number;
  };
  staff?: { activeAccounts: number };
  dataSources: string[];
};

export async function loadExecutiveOverview(role: UserRole, range: NormalizedAnalyticsRange): Promise<ExecutiveOverview> {
  const overview: ExecutiveOverview = {
    range,
    generatedAt: new Date().toISOString(),
    dataSources: [],
  };

  utcBoundsForColomboRange(range.from, range.to);

  if (roleHasAnalyticsModule(role, "enquiries")) {
    const current = await loadEnquiryReports(range.from, range.to);
    const crm = await enquiryCrmSummary();
    overview.enquiries = {
      totalNonSpam: current.totalNonSpam,
      converted: current.converted,
      conversionRate: current.conversionRate,
      overdueFollowUps: crm.overdueFollowUps,
      dueFollowUps: crm.dueFollowUps,
      pendingFollowUps: current.followUpPending,
      receivedByDay: current.receivedByDay.map((r) => ({ label: r.day, value: r.count })),
      statusMix: current.byStatus.map((r) => ({ label: r.status, value: r.count })),
    };
    overview.dataSources.push("room_enquiries", "enquiry_follow_ups");
    if (range.compareFrom && range.compareTo) {
      const prev = await loadEnquiryReports(range.compareFrom, range.compareTo);
      overview.enquiries.compare = {
        totalNonSpam: prev.totalNonSpam,
        converted: prev.converted,
        conversionRate: prev.conversionRate,
      };
    }
  }

  if (roleHasAnalyticsModule(role, "restaurant")) {
    const [current, ordersByDay] = await Promise.all([
      getRestaurantReports(range.from, range.to),
      loadRestaurantOrderTrend(range.from, range.to),
    ]);
    overview.restaurant = {
      reservationTotal: current.reservationTotal,
      guestArrivals: current.guestArrivals,
      walkInSessionCount: current.walkInSessionCount,
      orderVolume: current.orderVolume,
      grossRecordedOrderValue: current.grossRecordedOrderValue,
      averageRecordedOrderValue:
        current.orderVolume > 0 ? Math.round(current.grossRecordedOrderValue / current.orderVolume) : null,
      reservationStatusMix: current.reservationsByStatus.map((r) => ({ label: String(r._id), value: r.count })),
      orderStatusMix: current.ordersByStatus.map((r) => ({ label: String(r._id), value: r.count })),
      ordersByDay,
    };
    overview.dataSources.push("table_reservations", "dining_orders", "dining_table_sessions");
    if (range.compareFrom && range.compareTo) {
      const prev = await getRestaurantReports(range.compareFrom, range.compareTo);
      overview.restaurant.compare = {
        reservationTotal: prev.reservationTotal,
        orderVolume: prev.orderVolume,
        grossRecordedOrderValue: prev.grossRecordedOrderValue,
      };
    }
  }

  if (roleHasAnalyticsModule(role, "content")) {
    overview.content = await loadContentAnalytics();
    overview.dataSources.push("rooms", "events", "dining_menu_items", "website_content_drafts");
  }

  if (roleHasAnalyticsModule(role, "media")) {
    const media = await getMediaOverviewMetrics();
    overview.media = {
      protectedOriginals: media.totals.protectedOriginals,
      assets: media.totals.assets,
      missingChecksum: media.totals.missingChecksum,
      databaseSlotMappings: media.totals.databaseSlotMappings,
      expectedSlotMappings: media.totals.contentSlotMappings,
    };
    overview.dataSources.push("media_assets", "website_media_slot_mappings");
  }

  if (roleHasAnalyticsModule(role, "executive")) {
    const db = await getDb();
    const activeAccounts = await db.collection(COLLECTIONS.users).countDocuments({ status: "ACTIVE" });
    overview.staff = { activeAccounts };
    overview.dataSources.push("users");
  }

  return overview;
}