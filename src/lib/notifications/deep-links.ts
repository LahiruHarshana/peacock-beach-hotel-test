export function buildNotificationDeepLink(entityType: string, entityId: string): string | undefined {
  switch (entityType) {
    case "room_enquiry":
      return `/admin/enquiries/${entityId}`;
    case "dining_reservation":
      return `/admin/restaurant/reservations?highlight=${encodeURIComponent(entityId)}`;
    case "dining_order":
      return `/admin/restaurant/orders?order=${encodeURIComponent(entityId)}`;
    case "content_draft":
      return `/admin/content/drafts/${entityId}`;
    case "media_asset":
      return `/admin/media/${entityId}`;
    case "staff_access_request":
      return `/admin/staff/access-requests`;
    case "staff_user":
      return `/admin/staff/${entityId}`;
    case "staff_security":
      return `/admin/account/security`;
    default:
      return undefined;
  }
}

export function isSafeAdminDeepLink(path: string | undefined): path is string {
  if (!path) return false;
  if (!path.startsWith("/admin")) return false;
  if (path.includes("://")) return false;
  return true;
}