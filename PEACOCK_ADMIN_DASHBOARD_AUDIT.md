# PEACOCK ADMIN DASHBOARD AUDIT

**Project:** Peacock Beach Hotel (`peacock-beach-hotel` v0.1.0)  
**Audit date:** 2026-12-01  
**Mode:** Read-only repository inspection (no source changes, no credential exposure)  
**Audience:** AI software architect planning an enterprise-grade Admin Dashboard upgrade  

---

## 1. Executive Summary

Peacock Beach Hotel is a **single Next.js 16.4.6 monolith** (App Router, React 19.3, TypeScript strict) serving:

1. A **bilingual public marketing site** (`en`, `ru`) with cinematic UI (GSAP, Lenis), enquiry-led room sales (WhatsApp/Telegram handoff — **not live booking**), public reviews, events, restaurant pages, and a **light restaurant operations layer** (table reservations + pay-at-restaurant orders).
2. A **staff Admin Dashboard** at `/admin/*` using NextAuth v5 (Credentials + JWT sessions), MongoDB-backed CMS APIs, Cloudinary signed uploads, and role-based permissions.

**Maturity:** Core CMS paths (rooms, events, reviews, media, site settings, dining admin) are **implemented end-to-end** with Zod validation, optimistic concurrency (`version`), and audit logging on many mutations. The admin UI is **functional but minimal** (table-heavy, limited search/filter/pagination UX, mixed server/client patterns). Several **CMS-adjacent data paths exist without admin UI** (room enquiries). **UI copy and layout chrome** for the public site remain largely **code-owned** (`messages/*.json`, `src/lib/content/*`, `public/*`), not admin-managed.

**Safest upgrade vector:** Isolate admin presentation (layout, CSS, components) from `src/app/globals.css` and public fonts while **reusing** `src/server/repositories/*`, validation schemas, and `/api/admin/*` contracts unchanged where possible.

**Readiness for admin-only redesign:** **Moderate–Good** — backend contracts are relatively stable; primary risks are **shared global CSS**, **permission naming drift** (`settings:write` unused), and **missing admin modules** for enquiries/analytics/SEO/i18n strings.

---

## 2. Current Technology Stack

| Layer | Technology | Version / evidence | Actually used? |
|--------|------------|-------------------|----------------|
| Framework | Next.js App Router | `next@16.4.6` (`package.json`) | Yes |
| UI library | React | `19.3.0` | Yes |
| Language | TypeScript | `^5`, `strict: true` (`tsconfig.json`) | Yes |
| Package manager | pnpm | `pnpm@10.18.2` | Yes |
| Styling | Tailwind CSS v4 | `tailwindcss@^4`, `@import "tailwindcss"` in `globals.css` | Yes |
| Components | Radix UI primitives | dialog, dropdown, label, select, separator, slot, tabs | Admin + some site |
| Icons | lucide-react | `^0.575.0` | Yes |
| Variants | class-variance-authority, clsx, tailwind-merge | | Yes |
| i18n | next-intl | `^4.8.3`, `src/i18n/routing.ts`, `messages/en.json`, `messages/ru.json` | Public site only |
| Auth | Auth.js / NextAuth | `next-auth@5.0.0-beta.30`, Credentials provider | Admin only |
| Auth adapter | @auth/mongodb-adapter | Sessions/collections in MongoDB | Yes |
| Password hashing | @node-rs/argon2 | `src/lib/auth/password.ts` (referenced from auth) | Yes |
| Database | MongoDB Atlas (driver) | `mongodb@^6.21.0` | Yes |
| ORM | None | Raw `mongodb` driver + repositories | Yes |
| Validation | Zod | `^4.3.6`, `src/lib/validation/*` | Yes |
| Forms (admin) | react-hook-form + resolvers | Installed; admin often uses native forms + `fetch` | Partial |
| Toasts | sonner | Admin layout | Yes |
| Media CDN | Cloudinary | `cloudinary@^2.9.0`, signed upload routes | Yes |
| Animation (public) | GSAP, Lenis | Public site components | Not in admin |
| API docs | swagger-ui-react + OpenAPI | `/api-docs`, `src/lib/openapi/document.ts` | Yes |
| Tests | Vitest | 2 unit tests in `tests/unit/` | Minimal |
| E2E | Playwright | Config present; **`tests/e2e/` missing** | **BROKEN / NOT IMPLEMENTED** |
| Server Actions | — | Grep: no `"use server"` | **Not used** |
| Deployment | Vercel-oriented docs | `docs/DEPLOYMENT_GUIDE.md`; **Vercel CLI not verified installed** | Docs only |

**Scripts (from `package.json`):** `dev` (Turbopack), `build`, `start`, `lint`, `typecheck`, `test`, `test:e2e`, `db:indexes`, `db:seed-admin`, `db:seed-demo`, `db:seed-menu`, `verify-env`, staging helpers.

---

## 3. Project Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                     Next.js 16 (single process)                    │
├──────────────────────────────┬──────────────────────────────────┤
│  Public: /[locale]/(site)/*  │  Admin: /admin/* + /api/admin/*   │
│  RSC + client motion islands │  RSC lists + client forms/fetch   │
├──────────────────────────────┴──────────────────────────────────┤
│  Route Handlers: /api/* (public + admin + auth + dining)        │
├─────────────────────────────────────────────────────────────────┤
│  server/repositories/*  +  server/services/*  +  lib/*          │
├─────────────────────────────────────────────────────────────────┤
│  MongoDB (collections in src/lib/db/collections.ts)             │
│  Cloudinary (signed upload, media_assets registry)                │
└─────────────────────────────────────────────────────────────────┘
```

- **No separate backend service** (per `README.md` and repo structure).
- **Data access:** `src/server/repositories/*` (server-only), called from RSC pages and API routes.
- **Middleware:** `src/middleware.ts` — next-intl only; **admin routes excluded** from locale matcher (`/(?!admin|api|...)`).
- **Auth boundary:** `getAdminSessionUser` / `requireAdminPermission` in `src/lib/auth/session.ts` on API routes; layout redirect on `/admin/(dashboard)/*`.
- **Secondary artifact:** `peacock-app/` — minimal Next scaffold; **excluded from deployment** (`docs/DEPLOYMENT_GUIDE.md`).

---

## 4. Repository Structure

Abbreviated tree (excludes `node_modules`, `.next`, secrets):

```
peacock_Beach_Hotel-test/
├── messages/                    # next-intl UI strings (en, ru) — not DB
├── public/                      # Static images (rooms, foods, hero, etc.)
├── scripts/                     # DB indexes, seeds, staging, export-live
├── docs/                        # Engineering guides & prior audits
├── tests/
│   └── unit/                    # Vitest (2 files)
├── peacock-app/                 # Leftover scaffold (ignore for prod)
├── src/
│   ├── app/
│   │   ├── [locale]/(site)/     # Public pages
│   │   ├── admin/               # Login + dashboard route group
│   │   ├── api/                 # Route handlers
│   │   ├── api-docs/            # Swagger UI
│   │   ├── globals.css          # SHARED: public + admin Tailwind/tokens
│   │   ├── layout.tsx           # Root (minimal)
│   │   ├── sitemap.ts, robots.ts
│   ├── components/
│   │   ├── admin/               # Admin-only UI (13 files)
│   │   ├── site/                # Public marketing UI (large)
│   │   ├── dining/              # Public restaurant cart/reserve
│   │   ├── hero/, ui/
│   ├── content/fixtures.ts      # Dev placeholders
│   ├── i18n/                    # next-intl routing + request config
│   ├── lib/                     # auth, db, validation, seo, media, dining, security
│   ├── server/
│   │   ├── repositories/        # Mongo DAL
│   │   ├── services/              # enquiry, rate-limit, whatsapp
│   │   └── audit/
│   ├── middleware.ts
│   └── types/
├── package.json
├── next.config.ts
├── playwright.config.ts         # Points to missing tests/e2e/
└── vitest.config.ts
```

| Directory | Responsibility |
|-----------|----------------|
| `src/app/[locale]/(site)` | Localized public routes |
| `src/app/admin` | Staff login + dashboard pages |
| `src/app/api/admin` | Authenticated CMS & dining staff APIs |
| `src/app/api/dining`, `enquiry`, `reviews` | Public write/read APIs |
| `src/server/repositories` | Typed Mongo access, projections for public reads |
| `src/lib/validation` | Zod contracts shared by API and docs |
| `src/components/admin` | Admin shell, editors, dining desk, media |
| `src/lib/content` | Hardcoded public image maps & photo helpers |
| `messages/` | Static translations for UI chrome (nav, section titles) |

---

## 5. Public Website Inventory

Locale prefix: **always** (`localePrefix: "always"` — `src/i18n/routing.ts`). Default: `en`.

| Route | Source file | Purpose | Dynamic (DB) | Admin-managed | Static / code |
|-------|-------------|---------|--------------|---------------|---------------|
| `/[locale]` | `src/app/[locale]/(site)/page.tsx` | Home, hero, experience layers, room reel, reviews teaser | Published rooms, approved reviews, `site_settings` (brand, meta, images, theme) | Settings images/copy fields, rooms, reviews | `messages/*`, `lib/content/*` gallery slots, GSAP motion |
| `/[locale]/about` | `about/page.tsx` | Story / about | `aboutBody`, images from settings | Settings (`aboutBody`, gallery images) | Section structure, motion, `messages/About` |
| `/[locale]/rooms` | `rooms/page.tsx` | Room listing + enquiry | `rooms` (PUBLISHED) | Rooms CMS | Copy in `messages/Rooms`, highlight images in `room-highlight-photos.ts` |
| `/[locale]/rooms/[slug]` | `rooms/[slug]/page.tsx` | Room detail + enquiry | Single published room | Rooms CMS | — |
| `/[locale]/restaurant` | `restaurant/page.tsx` | Restaurant marketing | `restaurantIntro`, menu via API | Settings intro; menu items (published) | Layout/motion components |
| `/[locale]/restaurant/menu` | `restaurant/menu/page.tsx` | Public menu grid | `menu_items` via `GET /api/dining/menu` | Dining menu admin | `lib/content/food-photos.ts` fallbacks |
| `/[locale]/restaurant/reserve` | `restaurant/reserve/page.tsx` | Table reservation flow | Tables, config, availability API | Dining tables/config | — |
| `/[locale]/restaurant/manage` | `restaurant/manage/page.tsx` | Lookup/cancel reservation/order | Dining APIs | Staff sees same data in admin | — |
| `/[locale]/events` | `events/page.tsx` | Events list | Published `events` | Events CMS | `messages/Events` |
| `/[locale]/events/[slug]` | `events/[slug]/page.tsx` | Event detail | Published event | Events CMS | — |
| `/[locale]/reviews` | `reviews/page.tsx` | Approved reviews + submit form | `reviews` (APPROVED); POST creates PENDING | Review moderation | FAQ copy in messages |
| `/[locale]/contact` | `contact/page.tsx` | Contact + enquiry | `site_settings` (address, WhatsApp, Telegram, map) | Settings | Girl photos `lib/content/girl-photos.ts` |
| `/sitemap.xml` | `src/app/sitemap.ts` | SEO sitemap | Room/event slugs when DB up | Indirect (publish content) | Static path list |
| `/robots.txt` | `src/app/robots.ts` | Crawl rules | — | — | Disallows `/admin`, `/api` |
| `/api-docs` | `src/app/api-docs/page.tsx` | OpenAPI browser | — | — | — |

**Not admin-managed today:**

- **UI strings** in `messages/en.json` and `messages/ru.json` (require deploy to change).
- **Curated static paths** in `src/lib/content/site-images.ts`, `home-photos.ts`, `girl-photos.ts`, `public/rooms/*.webp`, etc.
- **Page section structure, animations, layouts** (all `src/components/site/**`).
- **Room enquiry records** (`room_enquiries` collection) — stored on submit, **no admin list**.

---

## 6. Existing Admin Dashboard Inventory

**Entry:** `/admin/login` → Credentials → JWT session (8h, `src/lib/auth/auth.ts`).  
**Shell:** `AdminShell` + sidebar nav (`src/components/admin/admin-shell.tsx`).

| Module | Route | Source | Status | Functionality | Permissions (nav / API) |
|--------|-------|--------|--------|---------------|-------------------------|
| Overview | `/admin` | `(dashboard)/page.tsx` | **FULLY_IMPLEMENTED** | Counts rooms, events, pending reviews | Any authenticated staff |
| Rooms list | `/admin/rooms` | `rooms/page.tsx` | **FULLY_IMPLEMENTED** | List, link to edit | `rooms:read` |
| Room editor | `/admin/rooms/new`, `/admin/rooms/[id]` | + `room-editor.tsx` | **FULLY_IMPLEMENTED** | CRUD via API, publish/unpublish, images, bilingual fields | `rooms:write` |
| Events list | `/admin/events` | `events/page.tsx` | **FULLY_IMPLEMENTED** | List, delete | `events:read` |
| Event editor | `/admin/events/new`, `/admin/events/[id]` | + `event-editor.tsx` | **FULLY_IMPLEMENTED** | Create/edit, publish, hero media | `events:write` |
| Reviews queue | `/admin/reviews` | `reviews/page.tsx` (client) | **FULLY_IMPLEMENTED** | Fetch pending, approve/reject (no version in UI) | `reviews:read` / `reviews:moderate` |
| Dining tables | `/admin/dining/tables` | `dining/tables/page.tsx` | **FULLY_IMPLEMENTED** | Tables CRUD + hours config form | `dining:read` / `dining:write` |
| Reservations | `/admin/dining/reservations` | `dining/reservations/page.tsx` | **FULLY_IMPLEMENTED** | List, status patch | `dining:read` / `dining:write` |
| Menu | `/admin/dining/menu` | `dining/menu/page.tsx` | **FULLY_IMPLEMENTED** | Create/edit menu items, image picker | `dining:read` / `dining:write` |
| Orders | `/admin/dining/orders` | `dining/orders/page.tsx` | **FULLY_IMPLEMENTED** | List, status patch | `dining:read` / `dining:write` |
| Media | `/admin/media` | `media/page.tsx` | **FULLY_IMPLEMENTED** | List assets, upload (sign/complete), delete | `media:write` |
| Settings | `/admin/settings` | `settings/page.tsx` | **FULLY_IMPLEMENTED** | Site copy, contacts, Cloudinary hero/gallery IDs | **`users:manage`** (not `settings:write`) |
| Audit | `/admin/audit` | `audit/page.tsx` | **FULLY_IMPLEMENTED** | Last 100 logs read-only table | `audit:read` |
| Room enquiries | — | — | **NOT_IMPLEMENTED** (DB + `POST /api/enquiry` only) | — | — |
| Staff/users UI | — | — | **NOT_IMPLEMENTED** | Bootstrap via `pnpm db:seed-admin`; revoke script only | `users:manage` unused in UI |
| Analytics | — | — | **NOT_IMPLEMENTED** | — | — |
| SEO admin | — | — | **PARTIALLY_IMPLEMENTED** | Meta description in settings; no per-page SEO UI | — |

**Known UX / implementation notes:**

- **Settings permission:** `settings:write` exists in `roles.ts` but **is never checked**; settings use `users:manage` (`admin-shell.tsx`, `api/admin/settings/route.ts`, `settings/page.tsx`). Editors cannot open Settings.
- **Reviews moderation:** UI does not send optional `version` from `moderateReviewSchema` — concurrency guard unused in admin UI.
- **Pagination:** Repository layers support paging; most admin tables load first page only (e.g. `listRoomsForAdmin()` default).
- **Search / filters / bulk actions:** Not present on list pages.
- **Breadcrumbs:** None.
- **Dark mode:** None.

---

## 7. Admin UI/UX Assessment

**Strengths**

- Consistent **“Content studio”** aesthetic aligned with brand tokens (`ivory`, `greige`, `mocha`) via shared `globals.css`.
- Clear **page lede** copy explaining publish rules and enquiry disclaimer (`AdminPage`).
- **Sonner toasts** on client actions (reviews, settings).
- **Role-filtered sidebar** (`AdminShell`).
- Tables use readable typography and status badges.

**Gaps vs professional SaaS / hotel CMS**

| Area | Finding |
|------|---------|
| Information architecture | Dining mixed with content; no grouping (Content / Restaurant / System) |
| Dashboard | KPI cards only; no activity feed, enquiries, or dining alerts |
| Tables | No column sort, search, date filters, or cursor pagination |
| Forms | Long single-page settings form; limited inline validation feedback vs API field errors |
| Media | Library capped at 50 assets (`listMediaAssets`); no folders, usage tracking UI, alt workflow |
| Workflow | No draft preview links, scheduled publish, or content approval chain |
| Mobile admin | Sidebar layout; tables horizontally scroll — usable but not optimized |
| Accessibility | Partial; admin relies on buttons/links; **no documented admin a11y audit in repo** |
| Loading / empty | Basic empty table rows; dashboard has `loading.tsx`; client pages lack skeletons |
| Confirmations | Delete event uses dedicated button; many mutations have no confirm modal |
| Design tokens | Reuses public marketing tokens — admin redesign risks conflicting with public CSS |

---

## 8. Hotel CMS Feature Matrix

Legend: **Status** = implementation in repo evidence.

### Dashboard & analytics

| Feature | Status | Notes |
|---------|--------|-------|
| Dashboard overview | PARTIALLY_IMPLEMENTED | Counts only — `(dashboard)/page.tsx` |
| Visitor analytics | NOT_IMPLEMENTED | — |
| Recent activities | NOT_IMPLEMENTED | Audit exists but not on dashboard |
| Booking/room enquiries | BACKEND_ONLY | `room_enquiries` + no admin |
| Contact inquiries | NOT_IMPLEMENTED | No store |
| Quick actions | NOT_IMPLEMENTED | — |

### Rooms

| Feature | Status | Notes |
|---------|--------|-------|
| Room types CRUD | FULLY_IMPLEMENTED | Slug = sellable type, not PMS inventory |
| Images, amenities, pricing display, sort, draft/publish | FULLY_IMPLEMENTED | |
| Seasonal pricing / availability / PMS | NOT_IMPLEMENTED | By product scope |

### Reservations (rooms)

| Feature | Status | Notes |
|---------|--------|-------|
| Enquiry handoff | FULLY_IMPLEMENTED | Public only |
| Enquiry admin queue | NOT_IMPLEMENTED | |
| Live booking | NOT_IMPLEMENTED | Intentional |

### Restaurant (implemented beyond basic CMS)

| Feature | Status | Notes |
|---------|--------|-------|
| Menu items (bilingual) | FULLY_IMPLEMENTED | |
| Table plan + hours | FULLY_IMPLEMENTED | |
| Reservations + orders | FULLY_IMPLEMENTED | Admin status controls |
| Opening hours on marketing page | PARTIALLY_IMPLEMENTED | Intro from settings; hours from dining config for booking |

### Events, reviews, media, site content

| Feature | Status | Notes |
|---------|--------|-------|
| Events CMS | FULLY_IMPLEMENTED | |
| Review moderation | FULLY_IMPLEMENTED | |
| Media library + signed upload | FULLY_IMPLEMENTED | |
| Homepage/settings content | FULLY_IMPLEMENTED | Many image slots in `site_settings` |
| Per-page WYSIWYG for public sections | NOT_IMPLEMENTED | Structure in code |

### Guest communication, SEO, system admin

| Feature | Status | Notes |
|---------|--------|-------|
| Email notifications | NOT_IMPLEMENTED | |
| SEO per page | PARTIALLY_IMPLEMENTED | `buildPageMetadata`, settings meta, sitemap, robots, partial JSON-LD |
| Staff/user management UI | NOT_IMPLEMENTED | Script/bootstrap only |
| MFA | NOT_IMPLEMENTED | Documented gap |
| RBAC UI | NOT_IMPLEMENTED | Roles hardcoded in seed |

---

## 9. Multilingual Architecture

| Topic | Implementation |
|-------|----------------|
| Locales | `en`, `ru` (`localeSchema`, routing) |
| URL structure | `/en/...`, `/ru/...`; middleware redirects |
| Static UI copy | `messages/en.json`, `messages/ru.json` — loaded in `src/i18n/request.ts` |
| Dynamic CMS copy | Mongo fields `{ en, ru }` on rooms, events, menu items, `site_settings` |
| Admin translation UX | Side-by-side EN/RU fields in editors (rooms, events, menu, settings) |
| Fallback | `publicText()` / `isPlaceholderCopy()` hides `CONTENT REQUIRED` and empty strings on public site |
| SEO | `alternates.languages` in `buildPageMetadata`; sitemap duplicates per locale |
| Admin locale | Admin UI is **English-only** (hardcoded strings in components) |
| Language-specific media | Alt text bilingual on room images; event hero shared |
| Publishing workflow | Publish gates require both locales for rooms (`roomHasRequiredPublishFields`) |

**Upgrade implication:** Improving multilingual CMS should **extend Mongo-backed fields** and admin forms — avoid moving public `messages/*` into DB without a migration plan (would affect deploy cadence).

---

## 10. Database Schema and ER Diagram

**Database:** MongoDB (`MONGODB_DB`, e.g. `peacock_beach_dev`). **ORM:** none.

### Collections (`src/lib/db/collections.ts`)

| Collection | Purpose |
|------------|---------|
| `users` | Staff accounts (emailNormalized, passwordHash, role, status, tokenVersion) |
| `rooms` | Room types / sellable accommodation content |
| `events` | Hotel events |
| `reviews` | Guest submissions + moderation |
| `site_settings` | Singleton `_id: "main"` |
| `media_assets` | Cloudinary registry |
| `audit_logs` | Append-only staff actions |
| `rate_limits` | Mongo-backed rate limit buckets (TTL on `expiresAt`) |
| `dining_config` | Singleton `_id: "default"` |
| `dining_tables` | Physical tables |
| `table_reservations` | Restaurant reservations |
| `menu_items` | Menu |
| `dining_orders` | Pay-at-restaurant orders |
| `room_enquiries` | Room enquiry audit trail |

Auth.js adapter also uses Mongo collections for sessions (not enumerated in `COLLECTIONS` constant — **UNVERIFIED** collection names without DB inspection).

### ER diagram (logical)

```mermaid
erDiagram
  users ||--o{ audit_logs : "actorId"
  rooms ||--o{ room_enquiries : "roomSlug optional"
  dining_tables ||--o{ table_reservations : "tableId"
  table_reservations ||--o| dining_orders : "reservationCode optional"
  menu_items ||--o{ dining_orders : "items.menuItemId"
  media_assets }o--o{ rooms : "images.publicId"
  media_assets }o--o{ events : "heroMedia.publicId"
  site_settings }o--o{ media_assets : "heroImagePublicId etc"

  users {
    ObjectId _id
    string emailNormalized UK
    string role
    string status
    int tokenVersion
  }
  rooms {
    ObjectId _id
    string slug UK
    object name
    string status
    int version
  }
  events {
    ObjectId _id
    string slug UK
    datetime startAt
    string status
    int version
  }
  reviews {
    ObjectId _id
    string moderationStatus
    int version
  }
  site_settings {
    string _id PK "main"
  }
  room_enquiries {
    ObjectId _id
    string code UK
  }
  dining_tables {
    ObjectId _id
    int version
  }
  table_reservations {
    ObjectId _id
    string code UK
    string tableId
  }
  menu_items {
    ObjectId _id
    bool published
    int version
  }
  dining_orders {
    ObjectId _id
    string code UK
  }
  media_assets {
    ObjectId _id
    string publicId
    string resourceType UK composite
  }
  audit_logs {
    ObjectId _id
    datetime at
  }
```

### Integrity / design notes

- **Optimistic locking:** `version` on rooms, events, reviews, dining entities; API returns 409 on conflict (rooms/events pattern in repositories).
- **Indexes:** `src/lib/db/indexes.ts` — slugs unique, moderation index, dining codes unique, etc.
- **Missing relationships:** `media_assets.usage` not enforced FK-style; orphaned Cloudinary assets possible.
- **Duplicate concerns:** `site_settings` image publicIds overlap semantically with room/event images — no single “featured media” graph.
- **Hardcoded fallbacks:** `fallbackSiteSettings` merges with DB — risk of showing placeholders if DB partial.
- **Migration risk:** Adding required fields to `site_settings` must remain backward compatible (upsert pattern in repository).

---

## 11. Complete API Inventory

Standard envelope: `{ ok, requestId, data? | error? }` (`src/lib/errors/api`).

| Method | Path | Auth | Permission | Purpose | Consumers |
|--------|------|------|------------|---------|-----------|
| GET | `/api/health` | No | — | Liveness | Ops |
| GET | `/api/ready` | No | — | DB ping | Ops |
| GET | `/api/openapi` | No | — | OpenAPI JSON | `/api-docs` |
| * | `/api/auth/[...nextauth]` | — | — | NextAuth | Admin login |
| POST | `/api/enquiry` | No | Rate limit | Room enquiry + handoff | Public enquiry module |
| POST | `/api/reviews` | No | Rate limit | Submit review | Reviews page |
| GET | `/api/dining/menu` | No | — | Published menu | Restaurant menu |
| GET | `/api/dining/availability` | No | — | Slots | Reserve flow |
| POST | `/api/dining/reservations` | No | Rate limit | Create reservation | Public |
| POST | `/api/dining/reservations/lookup` | No | — | Guest lookup | Manage page |
| POST | `/api/dining/reservations/cancel` | No | — | Cancel | Manage page |
| POST | `/api/dining/orders` | No | Rate limit | Create order | Cart |
| POST | `/api/dining/orders/lookup` | No | — | Lookup | Manage |
| POST | `/api/dining/orders/cancel` | No | — | Cancel | Manage |
| GET | `/api/admin/rooms` | Session | `rooms:read` | List | Admin |
| POST | `/api/admin/rooms` | Session | `rooms:write` | Create | Room editor |
| GET/PATCH | `/api/admin/rooms/[id]` | Session | read/write | Get/update | Room editor |
| POST | `/api/admin/rooms/[id]/publish` | Session | `rooms:write` | Publish | Room editor |
| POST | `/api/admin/rooms/[id]/unpublish` | Session | `rooms:write` | Unpublish | Room editor |
| GET/POST | `/api/admin/events` | Session | read/write | List/create | Events admin |
| PATCH/DELETE | `/api/admin/events/[id]` | Session | `events:write` | Update/delete | Event editor |
| POST | `/api/admin/events/[id]/publish` | Session | `events:write` | Publish | Event editor |
| GET | `/api/admin/reviews` | Session | `reviews:read` | Pending list | Reviews page |
| POST | `/api/admin/reviews/[id]/moderate` | Session | `reviews:moderate` | Approve/reject | Reviews page |
| GET/DELETE | `/api/admin/media` | Session | `media:write` | List/delete | Media library |
| POST | `/api/admin/uploads/sign` | Session | `media:write` | Cloudinary signature | Uploader |
| POST | `/api/admin/uploads/complete` | Session | `media:write` | Register asset | Uploader |
| GET/PUT | `/api/admin/settings` | Session | `users:manage` | Read/update settings | Settings form |
| GET/POST/PUT | `/api/admin/dining/tables` | Session | dining perms | Tables + config | Tables admin |
| PATCH | `/api/admin/dining/tables/[id]` | Session | `dining:write` | Update table | |
| GET | `/api/admin/dining/reservations` | Session | `dining:read` | List | Reservations admin |
| PATCH | `/api/admin/dining/reservations/[id]` | Session | `dining:write` | Status | |
| GET/POST | `/api/admin/dining/menu` | Session | dining | List/create menu | Menu admin |
| PATCH | `/api/admin/dining/menu/[id]` | Session | `dining:write` | Update item | |
| GET | `/api/admin/dining/orders` | Session | `dining:read` | List | Orders admin |
| PATCH | `/api/admin/dining/orders/[id]` | Session | `dining:write` | Status | |

**Gaps:** No `/api/admin/enquiries`, no staff CRUD API, no analytics. **Duplication:** None significant. **Security:** Admin mutations on some routes pass `req` for origin check (`requireAdminPermission(..., req)` — not all routes).

---

## 12. Authentication and Security Audit

| Control | Status | Evidence |
|---------|--------|----------|
| Admin login | Implemented | Credentials, bcrypt/argon2 verify |
| Session | JWT 8h, httpOnly cookies | `auth.ts` |
| Logout | `AdminSignOutButton` | Client signOut |
| Password hashing | Argon2 | `@node-rs/argon2` |
| RBAC | 3 roles, permission map | `roles.ts` + API checks |
| Session revalidation | DB user status + tokenVersion | `getAdminSessionUser`, `resolveStaffAccess` |
| Login rate limit | 8 / 15 min per email | `consumeRateLimit` in authorize |
| API rate limits | Enquiry, reviews, dining | `rate_limits` collection |
| Origin check | Partial | `isAllowedOrigin` on some `requireAdminPermission(..., req)` |
| CSRF | Cookie SameSite=Lax + same-site fetch | Partial mitigations |
| XSS | React escaping; public text not raw HTML | |
| Injection | Zod + ObjectId checks | Repositories |
| File upload | Signed uploads; server verify | uploads routes + `media` policy |
| CSP | Report-only | `next.config.ts` |
| HSTS | When `APP_URL` https | `next.config.ts` |
| Secrets | Server-only env | `.env.example` pattern |
| Audit logging | Many admin mutations | `writeAuditLog` |
| MFA | Not implemented | Docs gap |
| Brute force beyond login | UNVERIFIED globally | |

### Risk register (selected)

| Risk | Severity | Notes |
|------|----------|-------|
| JWT role without per-request DB re-read on every API call | **Low** | `getAdminSessionUser` re-reads user for session user helper; API uses `requireAdminPermission` → `getAdminSessionUser` |
| `settings:write` defined but unused; OWNER-only settings via `users:manage` | **Low** | Confusing RBAC model |
| Shared `globals.css` between admin and public | **Medium** | Accidental public style regression |
| Playwright E2E dir missing | **Medium** | `test:e2e` likely fails |
| No staff UI; bootstrap password workflow | **Medium** | Operational risk |
| Room enquiry PII in Mongo without admin access controls UI | **Medium** | Data stored, no retention UI |
| CSP report-only only | **Low–Medium** | Per deployment guide |

---

## 13. Public Website Dependency Matrix

| Dependency | Admin usage | Public usage | Modification risk | Isolation strategy |
|------------|-------------|--------------|-------------------|-------------------|
| `src/app/globals.css` | Admin layout imports | Site layout imports | **High** | Split `admin.css` or CSS modules for admin route group |
| Google fonts in `admin/layout.tsx` | Yes | `[locale]/layout.tsx` (verify) | Medium | Admin-specific font subset |
| `src/server/repositories/*` | RSC + indirectly via APIs | RSC pages | **High if schema changes** | Version APIs; additive fields only |
| `src/lib/validation/schemas.ts` | API + forms | Public POST APIs | High | Shared package boundary; deprecate slowly |
| `src/lib/media/cloudinary.ts` | Upload + URLs | Image URLs | Medium | Keep URL builder shared |
| `next-intl` / `messages/*` | No | Yes | Low for admin-only UI | — |
| `src/lib/content/*` | Settings picks Cloudinary IDs only | Hardcoded image slots | Medium | Do not remove without CMS replacement |
| `src/components/ui/*` | Buttons, inputs | Some site usage | Medium | Duplicate admin kit if needed |
| MongoDB collections | All admin modules | Published projections | **Critical** | Never break publish filters |
| `/api/enquiry`, dining public APIs | — | Yes | Medium | Contract tests |
| Auth middleware | Excludes admin | Locale only | Low | Keep admin out of i18n middleware |

**Safest architecture for independent admin redesign:**

1. New route group stylesheet and component library under `src/components/admin-v2/` (or similar) **without** editing `src/components/site/**`.
2. Keep **all mutations** on existing `/api/admin/*` until v2 APIs are explicitly versioned.
3. Do **not** change `globals.css` public tokens; namespace admin tokens under `[data-admin]` or separate CSS entry imported only in `src/app/admin/layout.tsx`.

---

## 14. Performance and Code Quality

| Topic | Finding |
|-------|---------|
| Build | `next build` with next-intl plugin; Cloudinary remote patterns env-gated |
| Rendering | Public: RSC + heavy client motion; Admin: mostly RSC lists + client islands |
| Admin bundle | Moderate; no GSAP in admin shell — good separation |
| DB queries | Projections on public reads; admin lists unbounded first page |
| Caching | **UNVERIFIED** explicit `revalidate` tags; default Next caching |
| Images | `next/image` + Cloudinary; static `public/` assets |
| Tests | 2 Vitest files only |
| E2E | Config references `tests/e2e/` — **directory absent** |
| CI | `docs/PROGRESS.md` says workflow ready; **no `.github/workflows` in repo** |
| Typecheck | `pnpm typecheck` available — **not run in this audit** |
| Lint | ESLint 9 + eslint-config-next |
| Technical debt | Outdated `docs/MISSING_FEATURES.md` (claims no settings UI / event UI — **superseded by code**) |
| Duplicate app | `peacock-app/` scaffold |

---

## 15. Current Admin Navigation

Exact hierarchy from `admin-shell.tsx`:

```
Overview                    /admin
Rooms                       /admin/rooms
Events                      /admin/events
Reviews                     /admin/reviews
Tables                      /admin/dining/tables
Reservations                /admin/dining/reservations
Menu                        /admin/dining/menu
Orders                      /admin/dining/orders
Media                       /admin/media          [media:write]
Settings                    /admin/settings       [users:manage]
Audit                       /admin/audit          [audit:read]
```

Sign out in sidebar footer. No breadcrumbs.

---

## 16. Recommended Admin Navigation (hotel CMS scope, not full PMS)

```
Dashboard
├── Overview (KPIs + pending work queue)

Content
├── Rooms
├── Events
├── Reviews
├── Media library
└── Site settings (brand, contacts, homepage images, about/restaurant body)

Restaurant operations        [existing scope — optional grouping]
├── Tables & hours
├── Menu
├── Reservations
└── Orders

Inquiries                    [recommended new]
├── Room enquiries (from room_enquiries)
└── (Future) Contact form store if added

Localization                 [recommended new]
├── UI strings read-only view OR workflow to export/import messages
└── Translation health (missing RU/EN on published entities)

System                       [existing + future]
├── Audit log
├── Staff & roles            [new — wrap scripts/API]
└── Integrations (WhatsApp/Telegram/Cloudinary status)

Analytics                    [optional future]
└── Read-only hooks (no PMS)
```

- **Existing modules:** Keep routes; improve IA grouping.
- **Recommended improvements:** Enquiry inbox, settings permission fix, pagination/search.
- **Recommended new:** Staff management UI, enquiry admin, translation status dashboard.
- **Optional future:** Web analytics embed, email templates — out of current codebase.

---

## 17. Missing Features and Requirements

Priority for **admin upgrade** (not public redesign):

1. **Room enquiry inbox** — data already persisted (`room-enquiries.ts`).
2. **Consistent RBAC** — wire `settings:write`; separate `users:manage` for staff admin.
3. **List UX** — search, filter, pagination, bulk publish (rooms/events).
4. **Media at scale** — raise limits, usage linkage to rooms/events/settings.
5. **Admin i18n** — optional; at minimum bilingual field validation indicators.
6. **Dashboard signals** — pending reviews, today’s dining reservations, recent audit.
7. **Staff lifecycle UI** — invite, disable, tokenVersion revoke (scripts exist partially).
8. **Tests** — restore `tests/e2e/` or remove config; expand API contract tests.
9. **SEO module** — optional per-route overrides without editing code.

**Essential CMS vs PMS:** Seasonal room pricing engines, housekeeping, channel manager — **explicitly out of scope** per project README and enquiry-first model.

---

## 18. Recommended Upgrade Architecture

| Recommendation | Problem | Business value | Frontend | Backend | DB | Public risk | Complexity | Priority |
|----------------|---------|----------------|----------|---------|-----|-------------|------------|----------|
| Admin CSS isolation | Shared `globals.css` | Safe visual overhaul | New admin layout CSS entry | None | None | **Low** if scoped | M | P0 |
| Admin component kit v2 | Minimal tables/forms | Faster staff workflows | New components under admin only | None | None | Low | M | P0 |
| Enquiry module | Orphan data | Staff can follow up leads | New pages | `GET /api/admin/enquiries` | Indexes exist | None on public | M | P1 |
| Fix settings permission | Editors blocked; dead permission | Correct delegation | Nav visibility | Check `settings:write` | None | Low | S | P1 |
| Paginated APIs + UI | Large datasets | Performance | Table components | Query params on list routes | None | Low | M | P1 |
| Translation status | Incomplete RU blocks publish | Quality | Badges in editors | Validation helpers | None | Low | S | P2 |
| Staff admin | Script-only users | Security ops | CRUD UI | New admin users routes | users collection | Low | L | P2 |
| Media usage map | Orphan uploads | Cost control | Media UI | Join queries | usage field | Low | M | P2 |

---

## 19. Risk Assessment

| Risk | Mitigation |
|------|------------|
| Public regression from admin CSS changes | Separate stylesheet; visual regression on `/en` smoke |
| API contract breaks | OpenAPI + contract tests; version admin API if needed |
| Data loss on concurrent edit | Enforce `version` in all admin UIs (reviews today gap) |
| Enquiry PII exposure in new admin | Permission `enquiries:read`, redact logs |
| Localization drift | Translation lint in CI on published entities |
| Deployment without DB indexes | Keep `pnpm db:indexes` in runbook |
| Outdated internal docs mislead architects | Treat this audit + source as truth over `MISSING_FEATURES.md` |

---

## 20. Prioritized Implementation Roadmap

**Phase 0 — Foundations (1–2 weeks)**  
Admin CSS isolation, navigation grouping, fix settings/RBAC naming, dashboard widgets (counts + links).

**Phase 1 — Operations (2–3 weeks)**  
Room enquiry inbox, dining list filters, audit filters, media list pagination.

**Phase 2 — Enterprise CMS (3–6 weeks)**  
Staff UI, translation health, media usage, optional SEO fields, admin a11y pass.

**Phase 3 — Quality (ongoing)**  
E2E suite restoration, CI workflows, performance budgets for admin routes.

---

## 21. Important Source File References

| Area | Path |
|------|------|
| Collections | `src/lib/db/collections.ts` |
| Indexes | `src/lib/db/indexes.ts` |
| Auth | `src/lib/auth/auth.ts`, `session.ts`, `roles.ts` |
| Admin nav | `src/components/admin/admin-shell.tsx` |
| Validation | `src/lib/validation/schemas.ts`, `dining.ts` |
| OpenAPI | `src/lib/openapi/document.ts` |
| Site settings | `src/server/repositories/site-settings.ts` |
| Enquiry persistence | `src/server/repositories/room-enquiries.ts`, `src/app/api/enquiry/route.ts` |
| Public home data | `src/app/[locale]/(site)/page.tsx` |
| Shared styles | `src/app/globals.css`, `src/app/admin/layout.tsx` |
| i18n | `src/i18n/routing.ts`, `messages/en.json` |

---

## 22. Unverified Information and Open Questions

| Item | Status |
|------|--------|
| Live MongoDB document counts / production data | **UNVERIFIED** (read-only, no DB connection in audit) |
| Auth.js adapter collection names in Mongo | **UNVERIFIED** |
| `pnpm build` / `pnpm typecheck` pass on current tree | **UNVERIFIED** (not executed) |
| GitHub Actions workflow location | **UNVERIFIED** — not in repo root `.github/` |
| `tests/e2e/` tests | **Missing** — config only |
| Whether `[locale]/layout.tsx` imports same fonts as admin | **Partially verified** — admin has explicit fonts; site may inherit root |
| Exact Cloudinary folder policy in production | Documented in guides; **UNVERIFIED** in runtime env |
| Client-approved content completeness | **BLOCKED** per `docs/CLIENT_CONTENT_CHECKLIST.md` |

**Open questions for product owner:**

1. Should **Editors** manage site settings (contacts/copy) without OWNER?
2. Is **restaurant ops** in scope for the same admin redesign or a sub-product?
3. Retention policy for `room_enquiries` and dining guest PII?
4. Should UI strings (`messages/*`) ever move to CMS?

---

## 23. Final Readiness Assessment

| Dimension | Score | Comment |
|-----------|-------|---------|
| Backend CMS APIs | **8/10** | Mature patterns (Zod, version, audit) |
| Admin UI | **5/10** | Functional, not enterprise SaaS |
| Security baseline | **7/10** | Solid auth; gaps MFA, staff UI, CSP enforce |
| Multilingual content | **7/10** | DB bilingual good; UI strings in code |
| Test / CI confidence | **3/10** | Minimal unit tests; E2E missing |
| Isolation for admin rewrite | **6/10** | Achievable with CSS/component split |
| Overall admin upgrade readiness | **6.5/10** | **Proceed** with phased plan and strict public-site isolation |

---

## Appendix A — Comprehensive Feature Matrix (summary table)

| Module | Feature | Current Status | Frontend | Backend | Database | Public dependency | Missing | Priority |
|--------|---------|----------------|----------|---------|----------|-------------------|---------|----------|
| Dashboard | KPI counts | FULLY_IMPLEMENTED | Yes | Yes | Yes | Low | Activity feed | P1 |
| Rooms | CRUD + publish | FULLY_IMPLEMENTED | Yes | Yes | Yes | High | Bulk ops | P2 |
| Events | CRUD + publish | FULLY_IMPLEMENTED | Yes | Yes | Yes | High | Calendar view | P3 |
| Reviews | Moderation | FULLY_IMPLEMENTED | Yes | Yes | Yes | High | Version in UI | P2 |
| Media | Upload/library | FULLY_IMPLEMENTED | Yes | Yes | Yes | Medium | Usage tracking | P2 |
| Settings | Site copy/contacts | FULLY_IMPLEMENTED | Yes | Yes | Yes | High | RBAC fix | P1 |
| Dining | Full ops suite | FULLY_IMPLEMENTED | Yes | Yes | Yes | Medium | Filters | P2 |
| Enquiries | Storage | BACKEND_ONLY | No | Partial | Yes | Medium | Admin UI | P1 |
| Staff | Accounts | HARDCODED/script | No | Partial | Yes | None | Admin UI | P2 |
| SEO | Meta/sitemap | PARTIALLY_IMPLEMENTED | Public | Partial | Partial | High | Admin SEO | P3 |
| Analytics | Visitors | NOT_IMPLEMENTED | No | No | No | None | All | P4 |
| i18n admin | UI strings | NOT_IMPLEMENTED | No | No | No | High | CMS/workflow | P3 |

---

## Appendix B — Existing Feature Matrix (evidence-based status labels)

Implementation statuses used in Section 6 and Appendix A: `FULLY_IMPLEMENTED`, `PARTIALLY_IMPLEMENTED`, `UI_ONLY`, `BACKEND_ONLY`, `HARDCODED`, `NOT_IMPLEMENTED`, `BROKEN`, `UNVERIFIED`.

---

*End of audit. No application source files were modified. This document is the sole artifact created during the audit.*