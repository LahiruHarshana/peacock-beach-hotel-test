"use client";

import {
  AlarmClock,
  BarChart3,
  BedDouble,
  CalendarDays,
  ClipboardList,
  FileText,
  Images,
  Inbox,
  LayoutDashboard,
  MessageSquareQuote,
  Settings,
  ShoppingBag,
  Table2,
  Users,
  Shield,
  Bell,
  UtensilsCrossed,
  type LucideIcon,
} from "lucide-react";
import { ADMIN_NAV_ICON_NAMES, type AdminIconName } from "@/lib/admin/navigation";

const adminIconMap = {
  "layout-dashboard": LayoutDashboard,
  "bed-double": BedDouble,
  "calendar-days": CalendarDays,
  "message-square-quote": MessageSquareQuote,
  images: Images,
  "clipboard-list": ClipboardList,
  "shopping-bag": ShoppingBag,
  "utensils-crossed": UtensilsCrossed,
  "table-2": Table2,
  settings: Settings,
  "file-text": FileText,
  inbox: Inbox,
  "alarm-clock": AlarmClock,
  "bar-chart-3": BarChart3,
  users: Users,
  shield: Shield,
  bell: Bell,
} satisfies Record<AdminIconName, LucideIcon>;

export function resolveAdminIcon(name: AdminIconName): LucideIcon {
  return adminIconMap[name];
}

/** Registry keys for unit tests (must match `ADMIN_NAV_ICON_NAMES`). */
export const ADMIN_ICON_REGISTRY_KEYS: readonly AdminIconName[] = ADMIN_NAV_ICON_NAMES;