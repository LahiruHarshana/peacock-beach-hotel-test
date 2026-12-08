const analyticsRangeParams = [
  { name: "preset", in: "query", schema: { type: "string" }, description: "today|yesterday|last_7_days|last_30_days|this_month|previous_month|this_year|custom" },
  { name: "from", in: "query", schema: { type: "string", format: "date" } },
  { name: "to", in: "query", schema: { type: "string", format: "date" } },
  { name: "compare", in: "query", schema: { type: "string", enum: ["0", "1"] }, description: "Previous equal-length period when 1" },
];

const responses = {
  "200": { description: "Success", content: { "application/json": { schema: { $ref: "#/components/schemas/ApiSuccess" } } } },
  "401": { description: "Unauthenticated" },
  "403": { description: "Forbidden — missing analytics/SEO permission" },
  "422": { description: "Invalid date range" },
};

export function analyticsAdminOpenApiPaths(): Record<string, unknown> {
  return {
    "/api/admin/analytics/overview": {
      get: {
        tags: ["Admin — Analytics"],
        security: [{ sessionCookie: [] }],
        summary: "Executive KPI overview (analytics:executive)",
        parameters: analyticsRangeParams,
        responses,
      },
    },
    "/api/admin/analytics/enquiries": {
      get: {
        tags: ["Admin — Analytics"],
        security: [{ sessionCookie: [] }],
        summary: "Enquiry analytics (analytics:enquiries + enquiries:reports)",
        parameters: analyticsRangeParams,
        responses,
      },
    },
    "/api/admin/analytics/restaurant": {
      get: {
        tags: ["Admin — Analytics"],
        security: [{ sessionCookie: [] }],
        summary: "Restaurant analytics (analytics:restaurant + dining:reports)",
        parameters: analyticsRangeParams,
        responses,
      },
    },
    "/api/admin/analytics/content": {
      get: {
        tags: ["Admin — Analytics"],
        security: [{ sessionCookie: [] }],
        summary: "CMS publishing analytics (analytics:content)",
        responses,
      },
    },
    "/api/admin/analytics/media": {
      get: {
        tags: ["Admin — Analytics"],
        security: [{ sessionCookie: [] }],
        summary: "Media DAM analytics (analytics:media + media:reports)",
        responses,
      },
    },
    "/api/admin/analytics/website": {
      get: {
        tags: ["Admin — Analytics"],
        security: [{ sessionCookie: [] }],
        summary: "Website analytics provider status (analytics:website) — unconfigured when no env",
        responses,
      },
    },
    "/api/admin/analytics/security": {
      get: {
        tags: ["Admin — Analytics"],
        security: [{ sessionCookie: [] }],
        summary: "Staff security event aggregates (analytics:security + staff:security:read)",
        parameters: analyticsRangeParams,
        responses,
      },
    },
    "/api/admin/reports": {
      get: {
        tags: ["Admin — Analytics"],
        security: [{ sessionCookie: [] }],
        summary: "Report catalog filtered by role (analytics:read)",
        responses,
      },
    },
    "/api/admin/reports/{type}/export": {
      get: {
        tags: ["Admin — Analytics"],
        security: [{ sessionCookie: [] }],
        summary: "Bounded CSV export (reports:export + report permission)",
        parameters: [
          { name: "type", in: "path", required: true, schema: { type: "string" } },
          ...analyticsRangeParams,
        ],
        responses: {
          "200": { description: "text/csv", content: { "text/csv": { schema: { type: "string" } } } },
          "403": { description: "Forbidden" },
        },
      },
    },
    "/api/admin/seo/overview": {
      get: {
        tags: ["Admin — SEO"],
        security: [{ sessionCookie: [] }],
        summary: "SEO configuration overview (seo:read)",
        responses,
      },
    },
    "/api/admin/seo/pages": {
      get: {
        tags: ["Admin — SEO"],
        security: [{ sessionCookie: [] }],
        summary: "Public route SEO inventory (seo:read)",
        parameters: [{ name: "locale", in: "query", schema: { type: "string", enum: ["en", "ru"] } }],
        responses,
      },
    },
    "/api/admin/seo/audit": {
      get: {
        tags: ["Admin — SEO"],
        security: [{ sessionCookie: [] }],
        summary: "Technical SEO audit findings (seo:audit)",
        responses,
      },
      post: {
        tags: ["Admin — SEO"],
        security: [{ sessionCookie: [] }],
        summary: "Run SEO audit and record audit log entry (seo:audit)",
        responses,
      },
    },
    "/api/admin/seo/search-performance": {
      get: {
        tags: ["Admin — SEO"],
        security: [{ sessionCookie: [] }],
        summary: "Search Console readiness — NOT_CONFIGURED without credentials",
        responses,
      },
    },
  };
}