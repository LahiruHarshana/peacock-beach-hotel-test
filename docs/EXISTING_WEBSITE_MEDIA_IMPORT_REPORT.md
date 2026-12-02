# Existing website media import report

**Last staging apply:** 2026-12-02 (`data/existing-website-media-import-execution.json`)  
**Production apply:** not executed (owner-only)

## Discovery totals (current repository)

| Item | Count |
| --- | ---: |
| Files under `public/**` | 51 |
| Raster images | 45 |
| Videos | **0** (verified — see Phase 04 report §2) |
| Content slot mappings | 49 |
| Hardcoded path change | `/images/correct.jpeg` → `home-photos.lounge` + `site-images.thatchedLounge` |

## Staging Cloudinary probe (executed)

```bash
PEACOCK_MEDIA_IMPORT_PROBE_CLOUDINARY=1 \
PEACOCK_ENV_FILE=.env.staging.local \
PEACOCK_MEDIA_IMPORT_TARGET=staging \
pnpm media:import-existing:dry-run
```

| Result | Value |
| --- | ---: |
| Namespace | `peacock-test/website` |
| Planned upload | 1 (`correct.jpeg`) |
| Planned reuse | 40 |
| JPEG archival twins skipped | 5 (post-04.1 twin logic) |

## Staging apply (executed)

```bash
PEACOCK_MEDIA_IMPORT_APPLY=1 \
PEACOCK_ENV_FILE=.env.staging.local \
PEACOCK_MEDIA_IMPORT_TARGET=staging \
pnpm media:import-existing:apply
```

| Result | First apply | Second apply (idempotency) |
| --- | ---: | ---: |
| Cloudinary uploaded | 1 | 0 |
| Cloudinary reused | 40 | 41 |
| Mongo registered (new) | 1 | 0 |
| Mongo skipped | 39 | 40 |
| Slot mappings written | 0 | 0 |
| Slot mappings skipped | 49 | 49 |

Slot mappings were already present; apply refreshed slot `publicPath` values for updated hardcoded modules (including `correct.jpeg`).

**Archival JPG / WebP:** `DSC08285-Edit (1).JPG` is skipped as an archival twin of live WebP `DSC08285-Edit-1.webp` (`isArchivalJpegTwin` compares proposed public IDs). Public site keeps WebP only.

**Reconciliation:** `pnpm media:reconcile` → `data/media-reconciliation-table.json`. Phase 04.1 report documents 41 reuse vs 40 unique IDs on staging.

**Production read-only audit (not run):**

```bash
PEACOCK_MEDIA_IMPORT_ALLOW_PRODUCTION=1 \
PEACOCK_ENV_FILE=.env.production.local \
pnpm media:audit-production-readonly
```

## Dynamic database audit (staging)

```bash
PEACOCK_ENV_FILE=.env.staging.local pnpm media:audit-dynamic
```

Output: `data/dynamic-website-media-audit.json` — **40** protected `media_assets` on staging; no published rooms/events/menu in staging DB (public site uses hardcoded photography + local paths).

## CMS integration

- **Website Content Studio:** `/admin/content` (nav: *Website content*)
- **All repository files:** tab **All repository media** (51 entries with local previews)
- **Slots API:** `GET /api/admin/website-media/slots?section=` with section-scoped `content:read` (or section permissions)

## Production prerequisites (owner)

```bash
PEACOCK_MEDIA_IMPORT_APPLY=1 \
PEACOCK_MEDIA_IMPORT_ALLOW_PRODUCTION=1 \
PEACOCK_ENV_FILE=.env.production.local \
PEACOCK_MEDIA_IMPORT_TARGET=production \
pnpm media:import-existing:apply
```

Additive only. Does not switch public rendering or overwrite published content.