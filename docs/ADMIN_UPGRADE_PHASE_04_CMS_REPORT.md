# Admin Upgrade — Phase 04: Website CMS & Original Media Import

**Updated:** 2026-12-02 (Phase 04.1 completion — see `docs/ADMIN_UPGRADE_PHASE_04_1_COMPLETION_REPORT.md`)  
**Public site:** Rendering unchanged (`src/lib/content/*`, `public/**`, cinematic components untouched)

## 1. Executive summary

| Area | Status |
| --- | --- |
| Original media inventory | **51** repo files, **45** images, **0** videos |
| Hardcoded updates preserved | `correct.jpeg` in `home-photos` + `site-images` (live paths unchanged in code) |
| Staging import | **Executed** — 40 reuse + 1 new upload (`correct`) |
| Import idempotency | **Verified** (second apply: 0 uploads, 41 reuse) |
| Website Content Studio | `/admin/content` + **All repository media** tab |
| Content permissions | `content:read/write/approve/publish` on OWNER; EDITOR read/write |
| Dynamic DB audit | `pnpm media:audit-dynamic` → `data/dynamic-website-media-audit.json` |
| Production import | **Not executed** — command documented below |

## 2. Video verification (evidence)

| Check | Result |
| --- | --- |
| `public/**` video extensions | None |
| `<video>` in `src/components` | None (hero uses `HeroMedia` + `next/image` still) |
| Cloudinary `resourceType: video` on site | Not used on public pages |
| Env-configured hero video | Not present |

**Conclusion:** Zero videos is correct; nothing fabricated.

## 3. Website Content Studio

**Route:** `/admin/content`

**Sections (permission-scoped):** Homepage, About, Rooms, Restaurant, Events, Reviews, Contact, Footer, Settings, **All repository media**

Each entity shows:

- Local **previewPath** (same URL the public site would request)
- Cloudinary **publicId** / `secureUrl` when registered on staging
- Rendering source (`hardcoded` vs `database`)
- Protected + import status
- **Create draft from live** (does not change published content)

**APIs:** `/api/admin/content/*`, `/api/admin/website-media/slots`

## 4. Staging media import (executed evidence)

See `data/existing-website-media-import-execution.json` (2026-12-02).

- Namespace: `peacock-test/website/{general|restaurant|rooms}/…`
- Protected flags on `media_assets`
- 49 `website_media_slot_mappings` rows

Policy update: `matchesWebsiteImportPublicId` allows admin display of `peacock-test/website/*` assets.

## 5. Dynamic media (staging DB)

Staging database currently has **no published rooms/events/menu**; audit documents effective public fallbacks (`HOME_PHOTOS`, `FOOD_PHOTOS`, `resolveMenuImage`). Demo seed data is not mixed into this audit when collections are empty.

## 6. Tests & gates (this session)

| Gate | Result |
| --- | --- |
| `pnpm lint` | Pass |
| `pnpm test` | 36 passed, 5 skipped |
| `pnpm build` | Pass |
| CMS drafts / publishing / translations / revisions | Implemented (`/admin/content/*`) |
| OpenAPI CMS paths | Merged (`content-admin-paths.ts`) |
| `pnpm media:reconcile` / `media:verify-slots` | 40 assets / 49 slots, 0 issues (dev DB snapshot) |
| Full EN/RU viewport screenshot matrix | Not run (Playwright browsers not installed) |

## 7. Production import (owner only)

```bash
PEACOCK_MEDIA_IMPORT_APPLY=1 \
PEACOCK_MEDIA_IMPORT_ALLOW_PRODUCTION=1 \
PEACOCK_ENV_FILE=.env.production.local \
PEACOCK_MEDIA_IMPORT_TARGET=production \
pnpm media:import-existing:apply
```

## 8. Public protection

No intentional changes to public page components for CMS previews. Hardcoded slots remain authoritative until an approved cutover.