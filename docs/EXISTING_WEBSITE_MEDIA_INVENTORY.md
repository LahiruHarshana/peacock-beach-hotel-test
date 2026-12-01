# Existing website media inventory

**Generated:** 2026-12-01 (dry-run)  
**Machine-readable manifest:** [`data/existing-website-media-manifest.json`](../data/existing-website-media-manifest.json)  
**Registry (content slots):** [`src/lib/media/existing-website-media-registry.ts`](../src/lib/media/existing-website-media-registry.ts)

## Executive summary

| Metric | Count |
| --- | ---: |
| Files under `public/**` (media extensions) | 50 |
| Raster images inventoried | 44 |
| Videos | 0 (verified: no `public/**` video files, no `<video>` in `src/`) |
| Content slot mappings (hardcoded modules + room stills) | 49 |
| Unique paths referenced on the live public site | 43 |
| Unresolved slot paths (file missing on disk) | 0 |
| Mapping conflicts (multiple proposed public IDs per path) | 0 |

The live public site **does not** read MongoDB or Cloudinary for page photography. It serves originals from `src/lib/content/*` and `public/**` (see preservation rules in the Phase 04 media extension). This inventory and import tooling exist so the admin CMS can reference the **same** assets without replacing them.

## Sources audited

| Source | Role |
| --- | --- |
| `src/lib/content/home-photos.ts` | Homepage hero, plates, motion layers |
| `src/lib/content/site-images.ts` | Cross-page architectural / lifestyle stills |
| `src/lib/content/girl-photos.ts` | Lifestyle model photography |
| `src/lib/content/food-photos.ts` | Restaurant + menu fallbacks |
| `src/lib/content/room-highlight-photos.ts` | Home + rooms listing reel order |
| `public/rooms/*.webp` | Room card stills (also mapped to stable Cloudinary IDs) |
| `public/**` walk | Every on-disk original (including JPG masters not wired in code) |
| `src/**/*.tsx` path scan | Extra `/foods/`, `/images/`, `/new-img/`, `/p-images/`, `/girl/`, `/rooms/` string references |
| MongoDB `media_assets` | Existing verified Cloudinary records (import reuses when IDs match) |

Locales **en** and **ru** share the same image paths; copy differs in `messages/*.json` only.

## Content module → page coverage

| Module | Primary pages |
| --- | --- |
| `home-photos` | Home (hero, statement pin, bleed plate, experience stage, reviews closer) |
| `site-images` | Home, About, Restaurant, Events, Contact |
| `girl-photos` | Home, About, Restaurant, Rooms, Reviews, Contact |
| `food-photos` | Restaurant (all scenes), menu image fallbacks via `resolve-menu-image.ts` |
| `room-highlight-photos` | Home rooms reel, rooms listing grid when room has no Cloudinary gallery |
| `public/rooms` | Admin-published rooms + demo seed stills (not rendered until publish) |

Dynamic sections:

- **Rooms detail** — published MongoDB `images[]` when present; else `HOME_PHOTOS` fallbacks on the slug page.
- **Events** — hero from published event `heroMedia` when set; otherwise static site photography.
- **Menu items** — DB image URL/path or cyclic `FOOD_PHOTOS` fallbacks.
- **Site settings** — Cloudinary public IDs for optional panels **only when configured**; static paths remain default on the public site today.

## Repository originals not referenced in content modules

These files remain in `public/**` as archival masters. **Do not delete**; they are not automatically shown on the site.

| Path | Notes |
| --- | --- |
| `public/p-images/*.JPG` | Camera RAW masters paired with `.webp` assets used on the site |
| `public/images/DSC08330-Edit.JPG` | Master; live site uses `.webp` variant |
| `public/images/DSC08330-Edit.webp` | On disk; not referenced in `src/lib/content/*` today |
| `public/next.svg`, `public/vercel.svg`, `public/file.svg`, `public/window.svg`, `public/globe.svg` | Framework / brand artifacts (not hotel photography) |
| `public/hero-placeholder.svg` | Documented fallback layer; live hero uses `homePhoto("hero")` photograph |

Full per-file metadata (checksum SHA-256, bytes, dimensions when readable, proposed Cloudinary public ID) is in the JSON manifest.

## Proposed Cloudinary identity (import)

- **Room stills** reuse stable IDs already used in demo seed data: `peacock/dev/rooms/room-*`.
- **All other locals** map to `peacock/dev/{general|restaurant}/{slug-from-filename}` without destructive transforms.
- **SVG hero placeholder** maps to `peacock/dev/general/hero-placeholder-svg` (optional future upload; public CSS may still reference the local SVG).

## CMS / admin integration

- Slot list API (previews use **local `previewPath`**): `GET /api/admin/website-media/slots` (`media:write`).
- Import script: `pnpm media:import-existing:dry-run` | `pnpm media:import-existing:apply` (see import report).
- Media library shows **Original website asset · protected** when `isProtected` / `isExistingWebsiteAsset` flags are set on `media_assets` documents.

## Verification status

| Check | Status |
| --- | --- |
| Inventory generated from repository | Done |
| Checksums computed for on-disk files | Done |
| Slot mappings defined | Done |
| Cloudinary upload (staging apply) | **39 uploaded** to `peacock-test/website/*` (2026-12-01) |
| MongoDB registration (staging) | **39** protected `media_assets` + **49** slot mappings |
| Cloudinary upload (production) | **Not executed** — owner command in import report |
| Before/after visual regression | **Not executed** in this pass (public rendering unchanged — no public code edits) |
| After/after visual regression | Pending owner QA on viewports 1440 / 1280 / 1024 / 768 / 393 px (EN + RU) |

Regenerate inventory after any `public/**` or `src/lib/content/*` change:

```bash
pnpm media:import-existing:dry-run
```