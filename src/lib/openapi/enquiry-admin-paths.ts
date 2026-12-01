type JsonRequest = (schema: string, example: unknown) => object;

const crmResponses = {
  "200": { description: "Success", content: { "application/json": { schema: { $ref: "#/components/schemas/ApiSuccess" } } } },
  "401": { description: "Unauthenticated" },
  "403": { description: "Forbidden — missing CRM permission" },
  "409": { description: "Version conflict — refresh and retry" },
  "422": { description: "Validation error" },
};

const enquiryListParams = [
  { name: "page", in: "query", schema: { type: "integer", default: 1 } },
  { name: "pageSize", in: "query", schema: { type: "integer", default: 20, maximum: 50 } },
  { name: "q", in: "query", schema: { type: "string" }, description: "Search code/room; guest name requires enquiries:read-pii." },
  { name: "status", in: "query", schema: { type: "string" } },
  { name: "priority", in: "query", schema: { type: "string" } },
  { name: "channel", in: "query", schema: { type: "string", enum: ["whatsapp", "telegram", "ALL"] } },
  { name: "assigned", in: "query", schema: { type: "string", enum: ["ALL", "ASSIGNED", "UNASSIGNED", "ME"] } },
];

export function enquiryAdminOpenApiPaths(jsonRequest: JsonRequest): Record<string, unknown> {
  const versioned = { version: 1 };
  return {
    "/api/admin/enquiries": {
      get: {
        tags: ["Admin — Enquiries"],
        security: [{ sessionCookie: [] }],
        summary: "List and filter room enquiries (enquiries:read)",
        parameters: enquiryListParams,
        responses: crmResponses,
      },
    },
    "/api/admin/enquiries/pipeline": {
      get: {
        tags: ["Admin — Enquiries"],
        security: [{ sessionCookie: [] }],
        summary: "Pipeline columns or single-status page (enquiries:read)",
        parameters: [
          { name: "status", in: "query", schema: { type: "string" }, description: "Omit for all columns; set for paginated slice." },
          { name: "page", in: "query", schema: { type: "integer", default: 1 } },
          { name: "limit", in: "query", schema: { type: "integer", default: 15, maximum: 30 } },
          ...enquiryListParams,
        ],
        responses: crmResponses,
      },
    },
    "/api/admin/enquiries/staff": {
      get: {
        tags: ["Admin — Enquiries"],
        security: [{ sessionCookie: [] }],
        summary: "Assignable staff list (enquiries:assign)",
        responses: crmResponses,
      },
    },
    "/api/admin/enquiries/reports": {
      get: {
        tags: ["Admin — Enquiries"],
        security: [{ sessionCookie: [] }],
        summary: "CRM reports (enquiries:reports); CSV via format=csv requires enquiries:export",
        parameters: [
          { name: "from", in: "query", schema: { type: "string", format: "date" } },
          { name: "to", in: "query", schema: { type: "string", format: "date" } },
          { name: "format", in: "query", schema: { type: "string", enum: ["csv"] } },
        ],
        responses: crmResponses,
      },
    },
    "/api/admin/enquiries/follow-ups": {
      get: {
        tags: ["Admin — Enquiries"],
        security: [{ sessionCookie: [] }],
        summary: "Global follow-up list (enquiries:follow-ups)",
        responses: crmResponses,
      },
    },
    "/api/admin/enquiries/{id}": {
      get: {
        tags: ["Admin — Enquiries"],
        security: [{ sessionCookie: [] }],
        summary: "Enquiry detail (enquiries:read; PII gated)",
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }],
        responses: crmResponses,
      },
      patch: {
        tags: ["Admin — Enquiries"],
        security: [{ sessionCookie: [] }],
        summary: "Update priority or booking reference (enquiries:write)",
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }],
        requestBody: jsonRequest("EnquiryPatchRequest", { ...versioned, priority: "HIGH", externalBookingReference: "EXT-123" }),
        responses: crmResponses,
      },
    },
    "/api/admin/enquiries/{id}/status": {
      post: {
        tags: ["Admin — Enquiries"],
        security: [{ sessionCookie: [] }],
        summary: "Change CRM status (enquiries:write)",
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }],
        requestBody: jsonRequest("EnquiryStatusRequest", { ...versioned, status: "CONTACTED" }),
        responses: crmResponses,
      },
    },
    "/api/admin/enquiries/{id}/assignment": {
      put: {
        tags: ["Admin — Enquiries"],
        security: [{ sessionCookie: [] }],
        summary: "Assign or unassign staff (enquiries:assign)",
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }],
        requestBody: jsonRequest("EnquiryAssignmentRequest", { ...versioned, assignedStaffId: "507f1f77bcf86cd799439011" }),
        responses: crmResponses,
      },
    },
    "/api/admin/enquiries/{id}/notes": {
      get: {
        tags: ["Admin — Enquiries"],
        security: [{ sessionCookie: [] }],
        summary: "List internal notes (enquiries:notes)",
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }],
        responses: crmResponses,
      },
      post: {
        tags: ["Admin — Enquiries"],
        security: [{ sessionCookie: [] }],
        summary: "Add internal note (enquiries:notes)",
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }],
        requestBody: jsonRequest("EnquiryNoteRequest", { content: "Called guest — awaiting reply." }),
        responses: crmResponses,
      },
    },
    "/api/admin/enquiries/{id}/activities": {
      get: {
        tags: ["Admin — Enquiries"],
        security: [{ sessionCookie: [] }],
        summary: "Activity timeline (enquiries:read)",
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }],
        responses: crmResponses,
      },
    },
    "/api/admin/enquiries/{id}/communication": {
      post: {
        tags: ["Admin — Enquiries"],
        security: [{ sessionCookie: [] }],
        summary: "Log staff communication — does not auto-change status (enquiries:write + read-pii)",
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }],
        requestBody: jsonRequest("EnquiryCommunicationRequest", { ...versioned, channel: "phone", summary: "Spoke with guest" }),
        responses: crmResponses,
      },
    },
    "/api/admin/enquiries/{id}/follow-ups": {
      get: {
        tags: ["Admin — Enquiries"],
        security: [{ sessionCookie: [] }],
        summary: "Follow-ups for one enquiry",
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }],
        responses: crmResponses,
      },
      post: {
        tags: ["Admin — Enquiries"],
        security: [{ sessionCookie: [] }],
        summary: "Create follow-up (enquiries:follow-ups)",
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }],
        requestBody: jsonRequest("EnquiryFollowUpRequest", {
          title: "Availability check",
          dueAt: "2026-12-02T09:00:00.000Z",
        }),
        responses: crmResponses,
      },
    },
    "/api/admin/enquiries/follow-ups/{id}": {
      patch: {
        tags: ["Admin — Enquiries"],
        security: [{ sessionCookie: [] }],
        summary: "Update follow-up (enquiries:follow-ups)",
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }],
        requestBody: jsonRequest("EnquiryFollowUpPatchRequest", { ...versioned, status: "COMPLETED" }),
        responses: crmResponses,
      },
    },
  };
}