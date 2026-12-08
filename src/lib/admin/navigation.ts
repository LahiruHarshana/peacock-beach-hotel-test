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
  | "users"
  | "shield"
  | "bell";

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
  "users",
  "shield",
  "bell",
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
      { href: "/admin/rooms", label: "Rooms", permission: "rooms:read", icon: "bed-double", keywords: ["accommodation"] },
      { href: "/admin/events", label: "Events", permission: "events:read", icon: "calendar-days" },
      { href: "/admin/reviews", label: "Guest reviews", permission: "reviews:read", icon: "message-square-quote" },
      // {
      //   href: "/admin/content",
      //   label: "Website content",
      //   permission: "content:read",
      //   icon: "clipboard-list",
      //   keywords: ["cms", "studio", "homepage", "media slots"],
      // },
      // {
      //   href: "/admin/media",
      //   label: "Media library",
      //   permission: "media:read",
      //   icon: "images",
      //   keywords: ["upload", "cloudinary"],
      // },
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
      // {
      //   href: "/admin/enquiries/follow-ups",
      //   label: "Follow-ups",
      //   permission: "enquiries:follow-ups",
      //   icon: "alarm-clock",
      // },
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
    label: "Restaurant",
    items: [
      { href: "/admin/dining", label: "Overview", permission: "dining:read", icon: "layout-dashboard", keywords: ["ops", "floor"] },
      { href: "/admin/dining/reservations", label: "Reservations", permission: "dining:read", icon: "clipboard-list" },
      { href: "/admin/dining/tables", label: "Tables", permission: "dining:read", icon: "table-2" },
      // { href: "/admin/dining/floor-plan", label: "Floor plan", permission: "dining:read", icon: "table-2", keywords: ["grid", "seating"] },
      // { href: "/admin/dining/walk-ins", label: "Walk-ins", permission: "dining:write", icon: "inbox" },
      // { href: "/admin/dining/waitlist", label: "Waiting list", permission: "dining:write", icon: "alarm-clock" },
      { href: "/admin/dining/orders", label: "Orders", permission: "dining:read", icon: "shopping-bag" },
      // { href: "/admin/dining/kitchen", label: "Kitchen display", permission: "dining:read", icon: "utensils-crossed" },
      { href: "/admin/dining/menu", label: "Menu", permission: "dining:read", icon: "utensils-crossed" },
      { href: "/admin/dining/reports", label: "Reports", permission: "dining:read", icon: "bar-chart-3" },
    ],
  },
  {
    id: "staff-security",
    label: "Staff & Security",
    items: [
      {
        href: "/admin/staff",
        label: "Staff directory",
        permission: "staff:read",
        icon: "users",
        keywords: ["team", "accounts", "roles"],
      },
      // {
      //   href: "/admin/staff/roles",
      //   label: "Roles & permissions",
      //   permission: "staff:roles:read",
      //   icon: "shield",
      //   keywords: ["rbac", "access"],
      // },
      {
        href: "/admin/staff/security",
        label: "Security activity",
        permission: "staff:security:read",
        icon: "shield",
      },
      {
        href: "/admin/staff/sessions",
        label: "Active sessions",
        permission: "staff:sessions:read",
        icon: "shield",
      },
      {
        href: "/admin/staff/access-requests",
        label: "Access requests",
        permission: "staff:access-requests:review",
        icon: "shield",
      },
    ],
  },
  {
    id: "analytics",
    label: "Analytics & SEO",
    items: [
      {
        href: "/admin/analytics",
        label: "Executive analytics",
        permission: "analytics:executive",
        icon: "bar-chart-3",
        keywords: ["kpi", "bi", "overview"],
      },
      {
        href: "/admin/analytics/enquiries",
        label: "Enquiry analytics",
        permission: "analytics:enquiries",
        icon: "bar-chart-3",
      },
      // {
      //   href: "/admin/analytics/restaurant",
      //   label: "Restaurant analytics",
      //   permission: "analytics:restaurant",
      //   icon: "bar-chart-3",
      // },
      // {
      //   href: "/admin/analytics/content",
      //   label: "Content analytics",
      //   permission: "analytics:content",
      //   icon: "bar-chart-3",
      // },
      // {
      //   href: "/admin/analytics/media",
      //   label: "Media analytics",
      //   permission: "analytics:media",
      //   icon: "bar-chart-3",
      // },
      // {
      //   href: "/admin/analytics/website",
      //   label: "Website analytics",
      //   permission: "analytics:website",
      //   icon: "bar-chart-3",
      // },
      {
        href: "/admin/analytics/security",
        label: "Security analytics",
        permission: "analytics:security",
        icon: "shield",
      },
      {
        href: "/admin/reports",
        label: "Report center",
        permission: "analytics:read",
        icon: "file-text",
      },
      // {
      //   href: "/admin/seo",
      //   label: "SEO management",
      //   permission: "seo:read",
      //   icon: "file-text",
      //   keywords: ["metadata", "sitemap", "audit"],
      // },
    ],
  },
  {
    id: "notifications",
    label: "Notifications",
    items: [
      {
        href: "/admin/notifications",
        label: "Inbox",
        permission: "notifications:read-own",
        icon: "bell",
        keywords: ["alerts", "messages"],
      },
      // {
      //   href: "/admin/notifications/preferences",
      //   label: "Preferences",
      //   permission: "notifications:preferences:write-own",
      //   icon: "settings",
      // },
      // {
      //   href: "/admin/notifications/rules",
      //   label: "Rules",
      //   permission: "notifications:rules:read",
      //   icon: "shield",
      // },
      // {
      //   href: "/admin/notifications/delivery",
      //   label: "Delivery history",
      //   permission: "notifications:delivery:read",
      //   icon: "file-text",
      // },
      // {
      //   href: "/admin/notifications/health",
      //   label: "System health",
      //   permission: "notifications:system:read",
      //   icon: "alarm-clock",
      // },
    ],
  },
  {
    id: "administration",
    label: "Administration",
    items: [
      {
        href: "/admin/account/security",
        label: "My account security",
        icon: "shield",
        keywords: ["password", "profile", "mfa"],
      },
      {
        href: "/admin/account/access-requests",
        label: "My access requests",
        permission: "staff:access-requests:submit",
        icon: "shield",
      },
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
  analytics: "Analytics",
  seo: "SEO",
  notifications: "Notifications",
  preferences: "Preferences",
  rules: "Rules",
  delivery: "Delivery history",
  health: "System health",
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