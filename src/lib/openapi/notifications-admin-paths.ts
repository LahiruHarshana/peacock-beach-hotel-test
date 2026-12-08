export const notificationsAdminOpenApiPaths = {
  "/api/admin/notifications": {
    get: {
      tags: ["Notifications"],
      summary: "List in-app notifications for the authenticated recipient",
      security: [{ bearerAuth: [] }],
    },
  },
  "/api/admin/notifications/summary": {
    get: { tags: ["Notifications"], summary: "Unread count and preview list" },
  },
  "/api/admin/notifications/read-all": {
    post: { tags: ["Notifications"], summary: "Mark all in-app notifications as read" },
  },
  "/api/admin/notifications/preferences": {
    get: { tags: ["Notifications"], summary: "Read notification preferences" },
    patch: { tags: ["Notifications"], summary: "Update notification preferences" },
  },
  "/api/admin/notifications/rules": {
    get: { tags: ["Notifications"], summary: "List notification rules and registry" },
  },
  "/api/admin/notifications/delivery": {
    get: { tags: ["Notifications"], summary: "Delivery attempt history (admin)" },
  },
  "/api/admin/notifications/health": {
    get: { tags: ["Notifications"], summary: "Processing queue and channel diagnostics" },
  },
  "/api/admin/notifications/process": {
    post: { tags: ["Notifications"], summary: "Authorized batch processor (Bearer secret)" },
  },
} as const;