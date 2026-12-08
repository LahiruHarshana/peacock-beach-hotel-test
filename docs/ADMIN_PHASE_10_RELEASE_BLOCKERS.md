# Phase 10 — Release Blocker Register

**Updated:** 2026-12-08 (Post-implementation pass)  
**Legend:** IMPLEMENTED / VERIFIED / OPEN / DEFERRED

| ID | Phase | Module | Sev | Description | Status | Evidence |
|----|-------|--------|-----|-------------|--------|----------|
| PB-10-001 | 09 | Notifications | **CRITICAL** | Stale `PROCESSING` events not reclaimable after lease expiry | **RESOLVED** | `process.ts` claim filter; `notifications.integration.test.ts` stale lease test |
| PB-10-002 | 09 | Dining | **HIGH** | Public `createOrder` notification outside transaction | **RESOLVED** | `dining.ts` `runDiningTransaction` + in-tx emit |
| PB-10-003 | 05 | Dining | **HIGH** | Check-in-and-seat forced rollback not integration-tested | **RESOLVED** | `dining-check-in-seat-rollback.integration.test.ts` |
| PB-10-004 | 09 | Notifications | **HIGH** | No parallel claim integration test | **RESOLVED** | `notifications.integration.test.ts` race test |
| PB-10-005 | 09 | CRM | **MEDIUM** | `crm.follow_up.assigned` missing | **RESOLVED** | Registry + `enquiry-crm.ts` emit |
| PB-10-006 | 09 | Security | **MEDIUM** | Lockout / password reset / session revoke in-app notifications | **RESOLVED** | `auth.ts`, `staff-admin.ts`, sessions revoke route |
| PB-10-007 | 06 | Media | **MEDIUM** | E2E media mutations skip (no assets) | **RESOLVED** | `global-setup.ts` synthetic asset seed |
| PB-10-008 | 05 | Dining | **MEDIUM** | Reservation E2E skip (no slots) | **PARTIAL** | Table seed added; availability still date-dependent (1 skip possible) |
| PB-10-009 | 06 | Media | **MEDIUM** | Historical checksum gate missing in CI | **PARTIAL** | `pnpm media:verify-original-checksums` — manifest 2026-12-08 is prospective; owner historical attestation still required |
| PB-10-010 | 09 | QA | Full 27-step notification Playwright matrix | **PARTIAL** | Core E2E flows + viewports; not every matrix row |
| PB-10-011 | 08 | Analytics | **LOW** | Metric registry incomplete for all KPI labels | **RESOLVED** | Executive KPI rows added to `metric-registry.ts` |
| PB-10-012 | 09 | QA | **LOW** | Dedicated notification responsive screenshot pack | **RESOLVED** | `admin-notifications-viewports.spec.ts` |
| PB-10-013 | N | OpenAPI | **LOW** | Full request/response schemas all routes | **OPEN** | `notifications-admin-paths.ts` summaries only |
| PB-10-014 | Ops | DR | **MEDIUM** | Verified backup/restore drill on production-like data | **PARTIAL** | Isolated `pnpm mongo:backup-drill` succeeded; Atlas production drill pending owner |
| PB-10-015 | Ops | Monitoring | **LOW** | Automated alert wiring (PagerDuty/etc.) | **DEFERRED** | Owner tooling |

## Production impact summary

- **No open CRITICAL** defects after this pass.
- **Staging release candidate:** CONDITIONAL GO (see `ADMIN_V2_FINAL_PRODUCT_SIGNOFF.md`).
- **Production GO:** Requires owner index migration approval, processor cron activation, MFA key verification, and backup drill sign-off.