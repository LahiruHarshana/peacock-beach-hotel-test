# Existing website media import report

**Staging apply executed:** 2026-12-01  
**Evidence:** `data/existing-website-media-import-execution.json`, `data/dynamic-website-media-audit.json`

## Discovery totals

| Item | Count |
| --- | ---: |
| Original assets discovered (`public/**`) | 50 |
| Original images (raster) | 44 |
| Original videos | **0** (verified — no `<video>` / video files in repo) |
| Content slot mappings | 49 |
| Importable images (WebP-first; skips JPEG when WebP twin exists) | 39 |

## Staging probe (read-only)

Command:

```bash
PEACOCK_MEDIA_IMPORT_PROBE_CLOUDINARY=1 \
PEACOCK_ENV_FILE=.env.staging.local \
PEACOCK_MEDIA_IMPORT_TARGET=staging \
pnpm media:import-existing:dry-run
```

Results: `peacock-test/website` namespace — **44** assets would upload, **0** reuse, **44** Mongo records missing (pre-apply).

## Staging apply (executed)

```bash
PEACOCK_MEDIA_IMPORT_APPLY=1 \
PEACOCK_ENV_FILE=.env.staging.local \
PEACOCK_MEDIA_IMPORT_TARGET=staging \
pnpm media:import-existing:apply
```

| Item | First apply | Second apply (idempotency) |
| --- | ---: | ---: |
| Cloudinary uploaded | 39 | 0 |
| Cloudinary reused | — | 44 |
| Mongo registered | 39 | 0 |
| Mongo skipped (existing) | — | 39 |
| Slot mappings written | 49 | 0 |
| Slot mappings skipped | — | 49 |

**Note:** Five JPG camera masters share slug stems with on-site WebP assets. They are **not** displayed publicly. First apply attempted overlapping IDs; import now **excludes JPEG when a WebP twin exists** to prevent checksum conflicts.

## Protected assets

- `isExistingWebsiteAsset` / `isProtected` set on registered staging assets
- Deletion blocked in admin when protected or referenced (drafts, slots, DB entities)

## Public website

**No rendering changes.** Imports do not switch live `Image src` to Cloudinary URLs.

## Production (not executed)

```bash
PEACOCK_MEDIA_IMPORT_APPLY=1 \
PEACOCK_MEDIA_IMPORT_ALLOW_PRODUCTION=1 \
PEACOCK_ENV_FILE=.env.production.local \
PEACOCK_MEDIA_IMPORT_TARGET=production \
pnpm media:import-existing:apply
```

Owner must verify manifest, dynamic audit, and visual baselines before running.

## Related

- [`docs/ADMIN_UPGRADE_PHASE_04_CMS_REPORT.md`](ADMIN_UPGRADE_PHASE_04_CMS_REPORT.md) — Content Studio + workflow
- [`docs/EXISTING_WEBSITE_MEDIA_INVENTORY.md`](EXISTING_WEBSITE_MEDIA_INVENTORY.md) — inventory reference