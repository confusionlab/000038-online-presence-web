# Sanity Studio (`apps/studio`)

Sanity Content Studio for managing project content used by the web app.

## Prerequisites

- Node.js `>=20.19.0` (recommended by current Sanity packages)
- pnpm `>=10`

## Setup

From the workspace root:

```bash
pnpm install
cp .env.example .env
```

The Studio expects these values from the root `.env`:
- `SANITY_STUDIO_PROJECT_ID`
- `SANITY_STUDIO_DATASET`
- `SANITY_STUDIO_PREVIEW_URL` (web app preview origin, default `http://localhost:3000`)
- `SANITY_API_READ_TOKEN` (Viewer token for Presentation Tool Draft Mode)
- `SANITY_API_TOKEN` (required for bulk write backfill script)

## Run

From the workspace root:

```bash
pnpm dev:studio
```

Studio runs at `http://localhost:3333` by default.

## Build

From the workspace root:

```bash
pnpm --filter studio build
```

## Notes

- Studio config: `sanity.config.ts`
- CLI/deployment config: `sanity.cli.ts`
- Schemas: `schemaTypes/`

## AI Alt Text + Poster Auto-Match Setup

The Studio is configured to use Sanity AI Assist for image alt text on `mediaImage.alt`.

### Behavior

- `mediaImage.alt`: AI-generated in Studio and via bulk script when missing.
- `mediaVideo.poster`: auto-matched in Studio on upload and in bulk backfill from uploaded assets by filename.
- `mediaVideo.accessibilityText`: AI-generated from `poster` when missing.
- `mediaVideo.needsAccessibilityReview`: set to `true` when no poster can be resolved.
- In the `items` field AI menu (sparkle), use `Backfill Missing Media Accessibility` to run a custom bulk backfill instruction for that multimedia block.
- If a matching `*_poster.webp` is dropped into `items` as its own `mediaImage`, Studio auto-links it to the matching `mediaVideo.poster` and removes that duplicate poster item when it has no `alt`/`caption`.

### Poster Naming Convention

Use exact stem matching (case-insensitive):

- `intro.webm` -> `intro_poster.webp`
- `MyClip.webm` -> `myclip_poster.webp` (case-insensitive compare)

If multiple poster assets share the same expected filename, the script skips that item and reports a conflict.

Studio auto-match also requires a unique match. If there are zero or multiple matches, `poster` is left unchanged.

### Bulk Commands

Run from workspace root:

```bash
pnpm --filter studio backfill:media:a11y:dry
pnpm --filter studio backfill:media:a11y:write
```

- `dry` mode is non-mutating and prints a summary/report.
- `write` mode patches missing posters, missing image alt text, and missing video accessibility text.

### Safety Rules

- Existing `poster` values are not overwritten.
- Existing `alt` values are not overwritten.
- Existing `accessibilityText` values are not overwritten.
- Only missing fields are backfilled.
