# Admin Upgrade — Phase 04: Website CMS & Original Media Import

**Date:** 2026-12-01  
**Public site:** Unchanged rendering (`src/lib/content/*`, `public/**`, site components not retargeted)

## 1. Executive summary

Phase 04 delivers **Website Content Studio** (`/admin/content`), **content draft / review / publish APIs**, **staging original-media import** to Cloudinary + MongoDB, and **protected asset policy** extensions. The live website continues to use existing hardcoded and database resolution paths.

| Area | Status |
| --- | --- |
| Original media inventory | Verified (50 files, 44 raster images, 0 videos) |
| Staging Cloudinary + Mongo import | **Executed** (see §4) |
| Idempotent re-import | **Verified** on staging |
| Website Content Studio UI | **Implemented** |
| Draft / approve / publish workflow | **Implemented** (API + audit; no auto live changes) |
| Translation Center (message JSON) | **Out of scope** — UI copy remains in `messages/*.json` by design |
| Public visual regression | Partial — Playwright path check added; full viewport matrix pending owner run |

## 2. Video verification (evidence)

Repository scan found **no public video playback**:

- No `<video>` or `.mp4` / `.webm` / `.mov` under `public/**`
- No `videoSrc` / hero video env wiring in `src/components/**`
- `HeroMedia` and homepage hero use **still photography** (`homePhoto("hero")` → `/p-images/DSC08350-HDR.webp`)

**Conclusion:** Zero videos is accurate; nothing was fabricated.

## 3. Website Content Studio

**Route:** `/admin/content` (`content:read`; section-scoped permissions via `CONTENT_STUDIO_SECTIONS`)

**Features:**

- Section tabs: Homepage, About, Rooms, Restaurant, Events, Reviews, Contact, Footer, Settings (filtered by role)
- Each entity shows **original preview** (`previewPath` and/or Cloudinary `secureUrl`), import status, protected flag, rendering source (`hardcoded` vs `database`)
- **Create draft from live** → `POST /api/admin/content/drafts` (snapshots current media; does not alter published content)
- Workflow APIs: submit → approve (`content:approve`) → publish (`content:publish`)
- Static slots: publish writes **revision record only** (public still code-managed)
- Dynamic: publish updates rooms / events / menu images with version checks (explicit action only)

**Supporting APIs:**

- `GET /api/admin/content/sections`
- `GET /api/admin/content/entities?section=`
- `GET /api/admin/content/drafts`, `PATCH /api/admin/content/drafts/[id]`
- `GET /api/admin/content/revisions?entityKey=`
- `GET /api/admin/website-media/slots?section=` (`content:read` + section permission)

**Collections:** `website_content_drafts`, `website_content_revisions`, `website_media_slot_mappings` (indexes in `ensureDatabaseIndexes`)

## 4. Staging media import (executed)

**Probe** (`PEACOCK_MEDIA_IMPORT_PROBE_CLOUDINARY=1`, `.env.staging.local`, target `staging`):

- Namespace: `peacock-test/website`
- Planned uploads: 44, reuse: 0, Mongo missing: 44

**First apply:**

- Cloudinary uploaded: **39**
- Mongo `media_assets` registered: **39**
- Slot mappings written: **49**
- Upload errors: **5** JPG archival masters colliding with `.webp` public IDs (same slug) — JPGs are **not** used on the public site; import script now **skips JPEG when a WebP twin exists**

**Second apply (idempotency):**

- Cloudinary reuse: **44**, uploads: **0**
- Mongo skipped existing: **39**; slot mappings skipped: **49**
- No duplicate uploads or slot overwrites

Evidence: `data/existing-website-media-import-execution.json`

## 5. Dynamic database media audit

`pnpm media:audit-dynamic` (staging) → `data/dynamic-website-media-audit.json`

Reports published rooms/events/menu effective images, including `resolveMenuImage` fallbacks and empty room galleries falling back to `HOME_PHOTOS`.

## 6. Protection policy

- `isExistingWebsiteAsset` / `isProtected` on imported assets
- `inspectMediaUsage` includes slot mappings, hardcoded registry, **content drafts**
- Protected assets cannot be deleted via admin media UI

## 7. Tests & gates

| Gate | Result |
| --- | --- |
| `pnpm typecheck` | Pass |
| `pnpm lint` | Pass |
| `pnpm test` | 36 passed, 5 skipped |
| `pnpm build` | Pass (with network for Mongo at build time) |
| `tests/e2e/public-media-paths.spec.ts` | Added (hero still references `DSC08350-HDR`) |
| Full Playwright matrix (EN/RU viewports) | Not run in this session |

## 8. Production import prerequisites (owner)

```bash
PEACOCK_MEDIA_IMPORT_APPLY=1 \
PEACOCK_MEDIA_IMPORT_ALLOW_PRODUCTION=1 \
PEACOCK_ENV_FILE=.env.production.local \
PEACOCK_MEDIA_IMPORT_TARGET=production \
pnpm media:import-existing:apply
```

Requirements:

- MongoDB `peacock_beach_prod` (or approved production DB name)
- Cloudinary namespace `peacock/prod/website/*`
- Owner review of manifest + dynamic audit
- Explicit approval before apply (additive only; no public URL cutover)

## 9. Remaining items

- OpenAPI paths for `/api/admin/content/*` (not yet merged into `document.ts`)
- Publishing Center UI (APIs complete; studio links to endpoints)
- Full before/after screenshot matrix per acceptance spec
- Resolve/re-import the 5 archival JPG duplicates only if business requires Cloudinary copies (optional; not used on site)

## 10. Public protection

No intentional edits to `src/app/[locale]/**` public pages or cinematic components for this phase. CMS previews use the same paths the site already serves.