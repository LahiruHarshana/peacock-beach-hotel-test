export function contentAdminOpenApiPaths() {
  const draftId = "{draftId}";
  const revisionId = "{revisionId}";
  return {
    "/api/admin/content/sections": {
      get: {
        tags: ["Content CMS"],
        summary: "List Website Content Studio sections",
        responses: { "200": { description: "Sections filtered by role" } },
      },
    },
    "/api/admin/content/entities": {
      get: {
        tags: ["Content CMS"],
        summary: "List content entities with original media previews",
        parameters: [{ name: "section", in: "query", schema: { type: "string" } }],
      },
    },
    "/api/admin/content/drafts": {
      get: {
        tags: ["Content CMS"],
        summary: "List content drafts",
        parameters: [
          { name: "status", in: "query" },
          { name: "q", in: "query" },
          { name: "page", in: "query" },
        ],
      },
      post: {
        tags: ["Content CMS"],
        summary: "Create draft from live entity (does not change public site)",
        requestBody: { required: true, content: { "application/json": { schema: { type: "object", properties: { entityKey: { type: "string" } } } } } },
      },
    },
    [`/api/admin/content/drafts/${draftId}`]: {
      get: { tags: ["Content CMS"], summary: "Get draft" },
      patch: {
        tags: ["Content CMS"],
        summary: "Update draft media fields (versioned)",
        description: "409 when version stale; approved drafts reset to DRAFT on edit",
      },
    },
    [`/api/admin/content/drafts/${draftId}/submit`]: { post: { tags: ["Content CMS"], summary: "Submit for review" } },
    [`/api/admin/content/drafts/${draftId}/approve`]: { post: { tags: ["Content CMS"], summary: "Approve (content:approve)" } },
    [`/api/admin/content/drafts/${draftId}/request-changes`]: { post: { tags: ["Content CMS"], summary: "Request changes" } },
    [`/api/admin/content/drafts/${draftId}/publish`]: {
      post: {
        tags: ["Content CMS"],
        summary: "Publish approved draft (transactional)",
        description: "503 when MongoDB transactions unavailable; 409 on version conflicts",
      },
    },
    [`/api/admin/content/drafts/${draftId}/archive`]: { post: { tags: ["Content CMS"], summary: "Archive draft" } },
    [`/api/admin/content/preview/${draftId}`]: { get: { tags: ["Content CMS"], summary: "Authenticated draft vs live media preview" } },
    "/api/admin/content/revisions": {
      get: { tags: ["Content CMS"], summary: "List revisions by entityKey", parameters: [{ name: "entityKey", in: "query", required: true }] },
    },
    [`/api/admin/content/revisions/${revisionId}/restore`]: {
      post: { tags: ["Content CMS"], summary: "Restore revision as new draft" },
    },
    "/api/admin/content/translations": { get: { tags: ["Content CMS"], summary: "Database translation gaps (EN/RU)" } },
    "/api/admin/website-media/slots": {
      get: { tags: ["Content CMS"], summary: "Website media slots (section-scoped)", parameters: [{ name: "section", in: "query" }] },
    },
  };
}