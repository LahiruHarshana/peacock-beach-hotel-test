import type { AdminPermission } from "@/lib/auth/roles";

export type MetricDefinition = {
  id: string;
  name: string;
  meaning: string;
  source: string;
  permission: AdminPermission;
  calculation: string;
  dateAttribution: string;
  denominator?: string;
  excludedRecords?: string;
  missingData: string;
  unit: string;
  limitations?: string;
};

export const METRIC_REGISTRY: MetricDefinition[] = [
  {
    id: "enquiry.conversion_rate",
    name: "Enquiry conversion rate",
    meaning: "Share of non-spam enquiries marked CONVERTED in the selected cohort.",
    source: "room_enquiries",
    permission: "analytics:enquiries",
    calculation: "converted / totalNonSpam",
    dateAttribution: "Enquiries created during the selected period (createdAt).",
    denominator: "Non-spam enquiries in period",
    excludedRecords: "crm.status = SPAM",
    missingData: "null when totalNonSpam is 0",
    unit: "ratio",
    limitations: "Reflects CRM status, not confirmed room bookings.",
  },
  {
    id: "restaurant.no_show_rate",
    name: "No-show rate",
    meaning: "Reservations marked NO_SHOW relative to reservations in the date window.",
    source: "table_reservations",
    permission: "analytics:restaurant",
    calculation: "no_show_count / reservation_total",
    dateAttribution: "Reservation service date (date field).",
    denominator: "All reservations with date in range",
    missingData: "null when denominator is 0",
    unit: "ratio",
  },
  {
    id: "restaurant.cancellation_rate",
    name: "Cancellation rate",
    meaning: "Reservations marked CANCELLED relative to reservations in the date window.",
    source: "table_reservations",
    permission: "analytics:restaurant",
    calculation: "cancelled_count / reservation_total",
    dateAttribution: "Reservation service date.",
    denominator: "All reservations with date in range",
    missingData: "null when denominator is 0",
    unit: "ratio",
  },
  {
    id: "restaurant.gross_recorded_order_value",
    name: "Gross recorded order value",
    meaning: "Sum of order totals for non-cancelled orders created in range.",
    source: "dining_orders",
    permission: "analytics:restaurant",
    calculation: "SUM(total) where status != CANCELLED",
    dateAttribution: "Order createdAt.",
    excludedRecords: "CANCELLED orders",
    missingData: "0 when no orders",
    unit: "LKR (recorded)",
    limitations: "Recorded totals are not verified paid revenue.",
  },
  {
    id: "enquiry.total_non_spam",
    name: "Enquiries (excl. spam)",
    meaning: "Count of room enquiries created in period excluding SPAM.",
    source: "room_enquiries",
    permission: "analytics:enquiries",
    calculation: "COUNT where crm.status != SPAM",
    dateAttribution: "createdAt in Colombo range.",
    excludedRecords: "SPAM",
    missingData: "0",
    unit: "count",
    limitations: "Not hotel bookings or paid revenue.",
  },
  {
    id: "restaurant.average_recorded_order_value",
    name: "Average recorded order value",
    meaning: "Gross recorded order value divided by non-cancelled orders in range.",
    source: "dining_orders",
    permission: "analytics:restaurant",
    calculation: "gross_recorded_order_value / order_volume",
    dateAttribution: "Order createdAt.",
    denominator: "Non-cancelled orders in period",
    missingData: "null when order volume is 0",
    unit: "LKR (recorded)",
    limitations: "Not verified payments.",
  },
  {
    id: "security.login.success",
    name: "Successful staff logins",
    meaning: "Count of login.success security events in period.",
    source: "staff_security_events",
    permission: "analytics:security",
    calculation: "COUNT eventType=login.success",
    dateAttribution: "Event at timestamp.",
    missingData: "0",
    unit: "count",
  },
  {
    id: "enquiry.converted",
    name: "Converted enquiries",
    meaning: "Enquiries marked CONVERTED in the selected cohort.",
    source: "room_enquiries",
    permission: "analytics:enquiries",
    calculation: "COUNT where crm.status = CONVERTED",
    dateAttribution: "createdAt in Colombo range.",
    missingData: "0",
    unit: "count",
  },
  {
    id: "enquiry.follow_up.due",
    name: "Due follow-ups",
    meaning: "Open follow-ups due within the enquiry CRM horizon at query time.",
    source: "enquiry_follow_ups",
    permission: "analytics:enquiries",
    calculation: "COUNT open follow-ups with dueAt <= horizon",
    dateAttribution: "Point-in-time relative to selected range end.",
    missingData: "0",
    unit: "count",
  },
  {
    id: "enquiry.follow_up.overdue",
    name: "Overdue follow-ups",
    meaning: "Open follow-ups past due at query time.",
    source: "enquiry_follow_ups",
    permission: "analytics:enquiries",
    calculation: "COUNT open follow-ups with dueAt < now",
    dateAttribution: "Point-in-time.",
    missingData: "0",
    unit: "count",
  },
  {
    id: "restaurant.reservation_total",
    name: "Reservations",
    meaning: "Reservations with service date in selected range.",
    source: "table_reservations",
    permission: "analytics:restaurant",
    calculation: "COUNT by reservation date field",
    dateAttribution: "Reservation service date.",
    missingData: "0",
    unit: "count",
  },
  {
    id: "restaurant.order_volume",
    name: "Orders",
    meaning: "Non-cancelled dining orders created in range.",
    source: "dining_orders",
    permission: "analytics:restaurant",
    calculation: "COUNT where status != CANCELLED",
    dateAttribution: "createdAt.",
    missingData: "0",
    unit: "count",
  },
  {
    id: "media.slot_mapping_integrity",
    name: "Slot mapping integrity",
    meaning: "Count of website media slot documents stored in Mongo versus expected registry size.",
    source: "website_media_slot_mappings",
    permission: "analytics:media",
    calculation: "databaseSlotMappings vs expectedSlotMappings (49)",
    dateAttribution: "Point-in-time inventory.",
    missingData: "N/A",
    unit: "count",
  },
  {
    id: "content.translation_incomplete",
    name: "Translation completeness gaps",
    meaning: "Published entities missing EN or RU name/description text.",
    source: "rooms, events, menu",
    permission: "analytics:content",
    calculation: "Count of records with empty localized fields",
    dateAttribution: "Point-in-time inventory",
    missingData: "0 when fully translated",
    unit: "count",
  },
];

export function getMetricDefinition(id: string): MetricDefinition | undefined {
  return METRIC_REGISTRY.find((m) => m.id === id);
}