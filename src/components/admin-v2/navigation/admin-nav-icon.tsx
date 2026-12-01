"use client";

import { createElement } from "react";
import type { AdminIconName } from "@/lib/admin/navigation";
import { resolveAdminIcon } from "@/components/admin-v2/navigation/admin-icon-registry";

export function AdminNavIcon({ name, className }: { name: AdminIconName; className?: string }) {
  return createElement(resolveAdminIcon(name), { className, "aria-hidden": true });
}