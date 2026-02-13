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
- `NEXT_PUBLIC_SANITY_VISUAL_EDITING_ENABLED` (`false` hard-disables visual editing in the web app)

Draft Mode toggle URLs (development only):
- Enable: `/api/draft-mode/enable?sanity-preview-pathname=/`
- Disable: `/api/draft-mode/disable?sanity-preview-pathname=/`

How to use:
- Visit `http://localhost:3000/api/draft-mode/disable?sanity-preview-pathname=/` once to turn visual editing off.
- Visit `http://localhost:3000/api/draft-mode/enable?sanity-preview-pathname=/` to turn it back on.
- Each URL sets the Draft Mode cookie, then redirects you to `sanity-preview-pathname`.
- To hard-disable visual editing in development, set `NEXT_PUBLIC_SANITY_VISUAL_EDITING_ENABLED=false` and restart `pnpm dev:web`.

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

## Media Delivery

- Sanity images are requested with URL transforms (`auto=format`, `fit=max`, quality settings).
- Multimedia videos use Mux playback IDs (`mux.video`) and adaptive HLS delivery in the frontend.
- Video poster behavior:
  - Use `mediaVideo.poster` when explicitly set.
  - Otherwise generate poster URL from Mux (`image.mux.com`) using `posterTime`.
