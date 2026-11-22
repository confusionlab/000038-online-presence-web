# Sanity Studio (`apps/studio`)

Sanity Content Studio for managing project content used by the web app.

## Prerequisites

- Node.js `>=20.19.0`
- pnpm `>=10`

## Setup

From the workspace root:

```bash
pnpm install
cp .env.example .env
```

The Studio expects these values from root `.env`:
- `SANITY_STUDIO_PROJECT_ID`
- `SANITY_STUDIO_DATASET`
- `SANITY_STUDIO_PREVIEW_URL` (default `http://localhost:3000`)
- `SANITY_API_READ_TOKEN` (Viewer token for Draft Mode Presentation Tool)
- `SANITY_API_TOKEN` (write token for ingest/backfill scripts)
- `MUX_TOKEN_ID` (for automated video ingest)
- `MUX_TOKEN_SECRET` (for automated video ingest)
- `MEDIA_INGEST_ROOT` (optional default root path for `pnpm media:ingest` and `pnpm populate-folders`)

## Run

From the workspace root:

```bash
pnpm dev:studio
```

Studio runs at `http://localhost:3333` by default.

## Media Model

- `mediaImage`: Sanity image asset with `alt` and `caption`.
- `mediaVideo`: Mux-backed video (`mux.video`) with:
  - `video` (required)
  - `poster` (optional manual override image)
  - `posterTime` (seconds, used by frontend poster extraction)
  - `caption`
  - `accessibilityText`
  - `needsAccessibilityReview`

Videos are uploaded/transcoded by Mux and served adaptively in the frontend.
On first use of the Studio uploader, the Mux plugin may prompt for Mux API credentials and store them in `secrets.mux`.

### Films (full-length video)

`filmVideo` ("Film" in the body insert menu) is a Mux-backed video with no duration cap, rendered with player controls. Use it for short films instead of external YouTube/Vimeo embeds.

Upload a local file to Mux and swap it into a document body (replaces the first `videoEmbed` block, or prepends if none):

```bash
pnpm --filter studio upload:film -- --slug <slug> --file "/path/to/film.mov" [--doc-type experiment] [--dry-run]
```

## Automated Folder Ingest (Sync Mode)

Sync media from local folders:

```bash
pnpm media:ingest
```

Optional override:

```bash
pnpm media:ingest -- --root ./media
```

Folder structure:

```text
media/
  projects/
    <project-slug>/
      poster.png|poster.jpeg|poster.jpg|poster.webp   # optional doc poster
      ...
  experiments/
    <experiment-slug>/
      poster.png|poster.jpeg|poster.jpg|poster.webp   # optional doc poster
      ...
```

Naming + sync rules:
- local file names are used only for alphabetical ordering
- optional root poster image is discovered as `poster.(png|jpeg|jpg|webp)` and is excluded from multimedia indexing
- root poster image is synced to top-level document `image` on both `project` and `experiment` docs
- index is generated from alphabetical order within each folder level
- nested folders are encoded into canonical filename tags
- any folder named `archive` is ignored (its media is treated as deleted remotely)
- media root manifest: `<root>/hash-manifest.json` tracks per-file SHA-256 for day-to-day incremental ingest
- slug normalization keeps lowercase letters, digits, and existing dashes
- subfolder segment normalization keeps only lowercase letters and digits
- canonical filename format:
  - `pr-<slug>-<subpath...>-<index>.<ext>` for projects
  - `ex-<slug>-<subpath...>-<index>.<ext>` for experiments

What sync ingest does:
- uploads images to Sanity image assets
- uploads videos to Mux and upserts stable `mux.videoAsset` docs
- syncs optional root poster image to top-level document `image` field for project/experiment docs
- trusts `hash-manifest.json` by default and skips unchanged files without per-file remote existence checks
- replaces matching canonical media when hash changed (or when forced)
- deletes remote Sanity/Mux media that are no longer present in local source folders
- does **not** auto-create or append multimedia blocks
- prints sync summary counts: `added`, `replaced`, `unchanged`, `deleted`, `skippedArchive`, `manifestUpdated`

Supported file extensions:
- Images: `.jpg`, `.jpeg`, `.png`, `.webp`, `.avif`, `.gif`, `.tif`, `.tiff`
- Videos: `.mp4`, `.mov`, `.m4v`, `.webm`, `.avi`, `.mkv`

Dry run:

```bash
pnpm media:ingest -- --dry-run
```

Force full reupload (ignores manifest skips):

```bash
pnpm media:ingest -- --force
```

Verify remote canonical media/doc existence before skipping unchanged files:

```bash
pnpm media:ingest -- --verify-remote
```

Ingest only one project slug:

```bash
pnpm media:ingest -- --project-slug chessmith
```

Ingest only one experiment slug:

```bash
pnpm media:ingest -- --experiment-slug my-experiment
```

Health check (read-only remote verification):

```bash
pnpm media:ingest:health
```

## Populate Missing Media Folders

Create missing local media folders from Sanity `project` and `experiment` docs (including drafts), without deleting anything:

```bash
pnpm populate-folders
```

Behavior:
- uses `MEDIA_INGEST_ROOT` (or `--root`) as the media root
- reads Sanity with `raw` perspective so draft docs are included
- deduplicates draft/published docs by `type + slug`
- creates missing `<root>/projects/<slug>` and `<root>/experiments/<slug>` folders
- ensures each target folder has an `archive/` subfolder
- never deletes folders

Dry run:

```bash
pnpm populate-folders -- --dry-run
```

## Content JSON Pull/Edit/Push Workflow

Use this when you want to edit `project` and `experiment` document JSON locally (for AI-assisted copy edits), while keeping Sanity as source of truth.

Set optional workspace root in `.env`:

```bash
SANITY_EDIT_WORKSPACE_ROOT=./sanity-edit-workspace
```

Pull current content into local editable files:

```bash
pnpm content:pull
```

This creates:

```text
<root>/sanity-content/
  current/   # edit here
  base/      # untouched baseline from last pull
  sync-manifest.json
```

Push your local edits back safely:

```bash
pnpm content:push
```

Safety behavior:
- only `project` and `experiment` docs are included
- only changed fields are patched (no full-document overwrite)
- every mutation is guarded by `ifRevisionId`
- if a remote doc changed since pull, that doc is skipped as a conflict
- conflicts require: pull again, re-apply edits, push again

Dry-run push:

```bash
pnpm content:push -- --dry-run
```

Exclude drafts at pull time (optional):

```bash
pnpm content:pull -- --no-drafts
```

## Accessibility Backfill

Run from workspace root:

```bash
pnpm --filter studio backfill:media:a11y:dry
pnpm --filter studio backfill:media:a11y:write
```

Behavior:
- fills missing `mediaImage.alt` via AI
- fills missing `mediaVideo.accessibilityText` from `mediaVideo.poster` when available
- sets `mediaVideo.needsAccessibilityReview = true` when no poster is available
- never overwrites existing values

## Notes

- Studio config: `apps/studio/sanity.config.ts`
- Schemas: `apps/studio/schemaTypes/`
- Scripts: `apps/studio/scripts/`
