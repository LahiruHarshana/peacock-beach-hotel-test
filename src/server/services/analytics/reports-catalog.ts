import "server-only";
import type { AdminPermission } from "@/lib/auth/roles";
import { METRIC_REGISTRY } from "@/lib/analytics/metric-registry";

export type ReportCatalogEntry = {
  id: string;
  title: string;
  description: string;
  category: string;
  permission: AdminPermission;
  supportsCsv: boolean;
  moduleHref?: string;
  relatedMetrics?: string[];
};

export const REPORT_CATALOG: ReportCatalogEntry[] = [
  {
    id: "executive-summary",
    title: "Executive summary",
    description: "Cross-module KPIs for the selected Colombo business-day range.",
    category: "Executive",
    permission: "analytics:executive",
    supportsCsv: true,
    moduleHref: "/admin/analytics",
    relatedMetrics: ["enquiry.conversion_rate", "restaurant.gross_recorded_order_value"],
  },
  {
    id: "enquiry-performance",
    title: "Guest enquiry performance",
    description: "Volume, status mix, channels, and conversion for non-spam enquiries.",
    category: "Guest relations",
    permission: "analytics:enquiries",
    supportsCsv: true,
    moduleHref: "/admin/analytics/enquiries",
    relatedMetrics: ["enquiry.conversion_rate"],
  },
  {
    id: "restaurant-operations",
    title: "Restaurant reservations & orders",
    description: "Reservations, arrivals, orders, and recorded order values.",
    category: "Restaurant",
    permission: "analytics:restaurant",
    supportsCsv: true,
    moduleHref: "/admin/analytics/restaurant",
    relatedMetrics: ["restaurant.no_show_rate", "restaurant.cancellation_rate", "restaurant.gross_recorded_order_value"],
  },
  {
    id: "content-publishing",
    title: "Content publishing",
    description: "Published inventory and CMS draft workflow counts.",
    category: "Content",
    permission: "analytics:content",
    supportsCsv: false,
    moduleHref: "/admin/analytics/content",
    relatedMetrics: ["content.translation_incomplete"],
  },
  {
    id: "media-inventory",
    title: "Media inventory",
    description: "Registered assets, protected originals, and slot mapping integrity.",
    category: "Media",
    permission: "analytics:media",
    supportsCsv: false,
    moduleHref: "/admin/analytics/media",
  },
  {
    id: "staff-security-activity",
    title: "Staff security activity",
    description: "Authentication and administration events from security logs.",
    category: "Security",
    permission: "analytics:security",
    supportsCsv: true,
    moduleHref: "/admin/analytics/security",
  },
];

export function reportMetricDefinitions(ids: string[] | undefined) {
  if (!ids?.length) return [];
  return ids.map((id) => METRIC_REGISTRY.find((m) => m.id === id)).filter(Boolean);
}