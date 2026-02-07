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
