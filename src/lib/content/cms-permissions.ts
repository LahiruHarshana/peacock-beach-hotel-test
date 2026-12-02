import { roleHasPermission, type AdminPermission, type UserRole } from "@/lib/auth/roles";
import type { ContentEntityKind, ContentStudioSectionId } from "@/lib/content/cms-types";
import { sectionById } from "@/lib/content/cms-sections";
import { DomainError } from "@/lib/errors/api";

export function entityKindFromKey(entityKey: string): ContentEntityKind | null {
  if (entityKey.startsWith("static:")) return "static_slot";
  if (entityKey.startsWith("room:")) return "room";
  if (entityKey.startsWith("event:")) return "event";
  if (entityKey.startsWith("menu:")) return "menu_item";
  if (entityKey.startsWith("settings:")) return "site_settings";
  if (entityKey.startsWith("archive:")) return "repository_file";
  return null;
}

export function requiredPermissionsForEntity(entityKey: string): {
  read: AdminPermission;
  write: AdminPermission;
  sectionId: ContentStudioSectionId;
} | null {
  const kind = entityKindFromKey(entityKey);
  if (!kind) return null;
  if (kind === "static_slot") {
    const slotKey = entityKey.replace(/^static:/, "");
    let section: ContentStudioSectionId = "homepage";
    if (slotKey.startsWith("food-photos")) section = "restaurant";
    else if (slotKey.startsWith("public-rooms") || slotKey.startsWith("room-highlight")) section = "rooms";
    const def = sectionById(section);
    return {
      read: def?.readPermission ?? "content:read",
      write: def?.writePermission ?? "content:write",
      sectionId: section,
    };
  }
  if (kind === "room") return { read: "rooms:read", write: "rooms:write", sectionId: "rooms" };
  if (kind === "event") return { read: "events:read", write: "events:write", sectionId: "events" };
  if (kind === "menu_item") return { read: "dining:read", write: "dining:write", sectionId: "restaurant" };
  if (kind === "site_settings") return { read: "users:manage", write: "users:manage", sectionId: "settings" };
  if (kind === "repository_file") return { read: "content:read", write: "content:write", sectionId: "media_archive" };
  return null;
}

export function canAccessEntity(role: UserRole, entityKey: string, mode: "read" | "write"): boolean {
  const cms = roleHasPermission(role, mode === "read" ? "content:read" : "content:write");
  if (!cms) return false;
  const req = requiredPermissionsForEntity(entityKey);
  if (!req) return false;
  return roleHasPermission(role, mode === "read" ? req.read : req.write);
}

export function assertEntityAccess(role: UserRole, entityKey: string, mode: "read" | "write"): void {
  if (!canAccessEntity(role, entityKey, mode)) {
    throw new DomainError("FORBIDDEN", "Insufficient permissions for this content entity.", 403);
  }
}