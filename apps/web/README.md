# Web App (`apps/web`)

Next.js frontend for rendering projects stored in the Sanity Studio.

## Prerequisites

- Node.js `>=20.9.0`
- pnpm `>=10`

## Setup

From the workspace root:

```bash
pnpm install
cp .env.example .env
```

Required variables are defined in `.env.example` at the repo root.

For Visual Editing / Presentation Tool:
- `NEXT_PUBLIC_SANITY_STUDIO_URL` (Studio origin, default `http://localhost:3333`)
- `SANITY_API_READ_TOKEN` (Viewer token used by Draft Mode enable route)

## Run

From the workspace root:

```bash
pnpm dev:web
```

The app runs on `http://localhost:3000`.

## Quality Checks

From the workspace root:

```bash
pnpm lint
pnpm build
```

## Notes

- Project list page: `app/page.tsx`
- Project detail page: `app/[slug]/page.tsx`
- Sanity client: `sanity/client.ts`
