import type { AdminPermission } from "@/lib/auth/roles";

/** Serializable icon id (plain string) for server → client navigation props. */
export type AdminIconName =
  | "layout-dashboard"
  | "bed-double"
  | "calendar-days"
  | "message-square-quote"
  | "images"
  | "clipboard-list"
  | "shopping-bag"
  | "utensils-crossed"
  | "table-2"
  | "settings"
  | "file-text"
  | "inbox"
  | "alarm-clock"
  | "bar-chart-3"
  | "panels-top-left";

/** @deprecated Use AdminIconName — kept for incremental migration. */
export type AdminNavIconName = AdminIconName;

export const ADMIN_NAV_ICON_NAMES = [
  "layout-dashboard",
  "bed-double",
  "calendar-days",
  "message-square-quote",
  "images",
  "clipboard-list",
  "shopping-bag",
  "utensils-crossed",
  "table-2",
  "settings",
  "file-text",
  "inbox",
  "alarm-clock",
  "bar-chart-3",
  "panels-top-left",
] as const satisfies readonly AdminIconName[];

export type AdminNavItem = {
  href: string;
  label: string;
  permission?: AdminPermission;
  icon: AdminIconName;
  keywords?: string[];
};

export type AdminNavGroup = {
  id: string;
  label: string;
  items: AdminNavItem[];
};

export const ADMIN_NAV_GROUPS: AdminNavGroup[] = [
  {
    id: "workspace",
    label: "Workspace",
    items: [{ href: "/admin", label: "Overview", icon: "layout-dashboard", keywords: ["dashboard", "home"] }],
  },
  {
    id: "content",
    label: "Content management",
    items: [
      {
        href: "/admin/content",
        label: "Content studio",
        permission: "content:read",
        icon: "panels-top-left",
        keywords: ["cms", "website", "media", "publishing"],
      },
      { href: "/admin/rooms", label: "Rooms", permission: "rooms:read", icon: "bed-double", keywords: ["accommodation"] },
      { href: "/admin/events", label: "Events", permission: "events:read", icon: "calendar-days" },
      { href: "/admin/reviews", label: "Guest reviews", permission: "reviews:read", icon: "message-square-quote" },
      {
        href: "/admin/media",
        label: "Media library",
        permission: "media:write",
        icon: "images",
        keywords: ["upload", "cloudinary"],
      },
    ],
  },
  {
    id: "guest-relations",
    label: "Guest relations",
    items: [
      {
        href: "/admin/enquiries",
        label: "Room enquiries",
        permission: "enquiries:read",
        icon: "inbox",
        keywords: ["crm", "leads", "guest"],
      },
      {
        href: "/admin/enquiries/follow-ups",
        label: "Follow-ups",
        permission: "enquiries:follow-ups",
        icon: "alarm-clock",
      },
      {
        href: "/admin/enquiries/reports",
        label: "Enquiry reports",
        permission: "enquiries:reports",
        icon: "bar-chart-3",
      },
    ],
  },
  {
    id: "restaurant",
    label: "Restaurant management",
    items: [
      { href: "/admin/dining/reservations", label: "Reservations", permission: "dining:read", icon: "clipboard-list" },
      { href: "/admin/dining/orders", label: "Orders", permission: "dining:read", icon: "shopping-bag" },
      { href: "/admin/dining/menu", label: "Menu management", permission: "dining:read", icon: "utensils-crossed" },
      { href: "/admin/dining/tables", label: "Tables & hours", permission: "dining:read", icon: "table-2" },
    ],
  },
  {
    id: "administration",
    label: "Administration",
    items: [
      {
        href: "/admin/settings",
        label: "Website settings",
        permission: "users:manage",
        icon: "settings",
        keywords: ["contacts", "whatsapp"],
      },
      {
        href: "/admin/audit",
        label: "Activity & audit logs",
        permission: "audit:read",
        icon: "file-text",
        keywords: ["history"],
      },
    ],
  },
];

export function flattenNavItems(groups: AdminNavGroup[] = ADMIN_NAV_GROUPS): AdminNavItem[] {
  return groups.flatMap((group) => group.items);
}

export type BreadcrumbSegment = { label: string; href?: string };

const ROUTE_LABELS: Record<string, string> = {
  admin: "Overview",
  rooms: "Rooms",
  events: "Events",
  reviews: "Guest reviews",
  media: "Media library",
  dining: "Restaurant",
  reservations: "Reservations",
  orders: "Orders",
  menu: "Menu management",
  tables: "Tables & hours",
  settings: "Website settings",
  audit: "Activity & audit logs",
  enquiries: "Room enquiries",
  "follow-ups": "Follow-ups",
  reports: "Enquiry reports",
  new: "New",
};

export function breadcrumbsForPath(pathname: string): BreadcrumbSegment[] {
  const segments = pathname.split("/").filter(Boolean);
  if (segments[0] !== "admin") return [{ label: "Overview", href: "/admin" }];
  const crumbs: BreadcrumbSegment[] = [{ label: "Admin", href: "/admin" }];
  let path = "";
  for (let i = 1; i < segments.length; i += 1) {
    const segment = segments[i]!;
    path += `/${segment}`;
    const full = `/admin${path}`;
    const isMongoId = /^[a-f0-9]{24}$/i.test(segment);
    const label = isMongoId ? "Edit" : (ROUTE_LABELS[segment] ?? segment);
    crumbs.push({ label, href: i < segments.length - 1 && !isMongoId ? full : undefined });
  }
  if (crumbs.length === 1) crumbs.push({ label: "Overview" });
  return crumbs;
}