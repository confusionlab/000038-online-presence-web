import {getCliClient} from 'sanity/cli'

type KeySegment = {_key: string}
type PathSegment = string | KeySegment

type RefAsset = {
  _id?: string
  originalFilename?: string
}

type MediaImageItem = {
  _key: string
  _type: 'mediaImage'
  alt?: string
  asset?: RefAsset
}

type MediaVideoItem = {
  _key: string
  _type: 'mediaVideo'
  accessibilityText?: string
  caption?: string
  needsAccessibilityReview?: boolean
  asset?: RefAsset
  poster?: {
    asset?: RefAsset
  }
}

type MediaItem = MediaImageItem | MediaVideoItem

type MultimediaBlock = {
  _key: string
  _type: 'multimediaComponent'
  items?: MediaItem[]
}

type ProjectDoc = {
  _id: string
  body?: MultimediaBlock[]
}

type ImageAssetDoc = {
  _id: string
  originalFilename?: string
}

type ReportRow = {
  docId: string
  blockKey: string
  itemKey: string
  reason: string
  expectedPoster?: string
  videoFilename?: string
}

type Counters = {
  docsScanned: number
  mediaImagesSeen: number
  mediaVideosSeen: number
  posterPatched: number
  posterMissing: number
  posterConflicts: number
  posterNoVideoFilename: number
  altGenerated: number
  videoTextGenerated: number
  reviewFlagSet: number
  skippedExistingAlt: number
  skippedExistingVideoText: number
  errors: number
}

const IMAGE_ALT_INSTRUCTION =
  'Write concise, factual alt text in one sentence. No leading phrases like image of.'
const VIDEO_A11Y_INSTRUCTION =
  'Write concise accessibility text for the video based on the poster image in one sentence.'

const isWriteMode = process.argv.includes('--write')
const isDryRunFlag = process.argv.includes('--dry-run')
const dryRun = !isWriteMode || isDryRunFlag

const client = getCliClient({
  apiVersion: '2025-02-19',
  token: process.env.SANITY_API_TOKEN,
  useCdn: false,
})

const counters: Counters = {
  docsScanned: 0,
  mediaImagesSeen: 0,
  mediaVideosSeen: 0,
  posterPatched: 0,
  posterMissing: 0,
  posterConflicts: 0,
  posterNoVideoFilename: 0,
  altGenerated: 0,
  videoTextGenerated: 0,
  reviewFlagSet: 0,
  skippedExistingAlt: 0,
  skippedExistingVideoText: 0,
  errors: 0,
}

const missingPosterRows: ReportRow[] = []
const conflictRows: ReportRow[] = []
const noVideoFilenameRows: ReportRow[] = []

const projectQuery = `*[_type == "project" && count(body[_type == "multimediaComponent"]) > 0]{
  _id,
  body[_type == "multimediaComponent"]{
    _key,
    _type,
    items[]{
      _key,
      _type,
      alt,
      accessibilityText,
      caption,
      needsAccessibilityReview,
      asset->{_id, originalFilename},
      poster{asset->{_id, originalFilename}}
    }
  }
}`

const posterAssetsQuery = `*[_type == "sanity.imageAsset" && defined(originalFilename)]{_id, originalFilename}`

function asLower(value: string): string {
  return value.trim().toLowerCase()
}

function hasText(value: string | undefined): boolean {
  return typeof value === 'string' && value.trim().length > 0
}

function pathToJsonMatch(path: PathSegment[]): string {
  return path
    .map((segment) => {
      if (typeof segment === 'string') return segment
      const escapedKey = segment._key.replace(/\\/g, '\\\\').replace(/"/g, '\\"')
      return `[_key==\"${escapedKey}\"]`
    })
    .join('.')
    .replace(/\.\[/g, '[')
}

function normalizePosterNameFromVideo(videoFilename?: string): string | null {
  if (!videoFilename) return null
  const normalized = asLower(videoFilename)
  if (!normalized.endsWith('.webm')) return null
  const stem = normalized.slice(0, -'.webm'.length)
  if (!stem) return null
  return `${stem}_poster.webp`
}

function truncateRows(rows: ReportRow[], maxRows = 25): ReportRow[] {
  return rows.slice(0, maxRows)
}

async function maybePatchValue(
  docId: string,
  path: PathSegment[],
  value: unknown,
  countersKey: keyof Counters,
): Promise<void> {
  counters[countersKey] += 1
  if (dryRun) return

  const jsonMatchPath = pathToJsonMatch(path)
  await client.patch(docId).set({[jsonMatchPath]: value}).commit({autoGenerateArrayKeys: false})
}

async function maybeRunImageDescriptionTransform(
  docId: string,
  targetPath: PathSegment[],
  sourcePath: PathSegment[],
  instruction: string,
  countersKey: keyof Counters,
): Promise<void> {
  counters[countersKey] += 1
  if (dryRun) return

  await client.agent.action.transform({
    schemaId: 'project',
    documentId: docId,
    instruction,
    target: [
      {
        path: targetPath,
        operation: {
          type: 'image-description',
          sourcePath,
        },
      },
    ],
  })
}

async function main() {
  if (!dryRun && !process.env.SANITY_API_TOKEN) {
    throw new Error('SANITY_API_TOKEN is required for --write mode')
  }

  console.log(`[start] backfill-media-accessibility mode=${dryRun ? 'dry-run' : 'write'}`)

  const [projects, imageAssets] = await Promise.all([
    client.fetch<ProjectDoc[]>(projectQuery),
    client.fetch<ImageAssetDoc[]>(posterAssetsQuery),
  ])

  const posterIndex = new Map<string, ImageAssetDoc[]>()
  for (const asset of imageAssets) {
    if (!asset.originalFilename) continue
    const key = asLower(asset.originalFilename)
    const entry = posterIndex.get(key) || []
    entry.push(asset)
    posterIndex.set(key, entry)
  }

  for (const project of projects) {
    counters.docsScanned += 1

    const blocks = Array.isArray(project.body) ? project.body : []

    for (const block of blocks) {
      const items = Array.isArray(block.items) ? block.items : []

      for (const item of items) {
        try {
          if (item._type === 'mediaImage') {
            counters.mediaImagesSeen += 1
            if (hasText(item.alt)) {
              counters.skippedExistingAlt += 1
              continue
            }

            const itemPath: PathSegment[] = ['body', {_key: block._key}, 'items', {_key: item._key}]
            const targetPath: PathSegment[] = [...itemPath, 'alt']
            await maybeRunImageDescriptionTransform(
              project._id,
              targetPath,
              itemPath,
              IMAGE_ALT_INSTRUCTION,
              'altGenerated',
            )
            continue
          }

          if (item._type !== 'mediaVideo') continue

          counters.mediaVideosSeen += 1

          const itemPath: PathSegment[] = ['body', {_key: block._key}, 'items', {_key: item._key}]
          const posterPath: PathSegment[] = [...itemPath, 'poster']
          const hasPoster = Boolean(item.poster?.asset?._id)
          let resolvedPosterExists = hasPoster

          if (!hasPoster) {
            const videoFilename = item.asset?.originalFilename
            const expectedPoster = normalizePosterNameFromVideo(videoFilename)

            if (!expectedPoster) {
              counters.posterNoVideoFilename += 1
              noVideoFilenameRows.push({
                docId: project._id,
                blockKey: block._key,
                itemKey: item._key,
                reason: 'missing or non-webm video filename',
                videoFilename,
              })
            } else {
              const matches = posterIndex.get(expectedPoster) || []

              if (matches.length === 1 && matches[0]?._id) {
                await maybePatchValue(
                  project._id,
                  posterPath,
                  {
                    _type: 'image',
                    asset: {
                      _type: 'reference',
                      _ref: matches[0]._id,
                    },
                  },
                  'posterPatched',
                )
                resolvedPosterExists = true
              } else if (matches.length > 1) {
                counters.posterConflicts += 1
                conflictRows.push({
                  docId: project._id,
                  blockKey: block._key,
                  itemKey: item._key,
                  reason: 'multiple matching poster assets',
                  expectedPoster,
                  videoFilename,
                })
              } else {
                counters.posterMissing += 1
                missingPosterRows.push({
                  docId: project._id,
                  blockKey: block._key,
                  itemKey: item._key,
                  reason: 'no matching poster asset found',
                  expectedPoster,
                  videoFilename,
                })
              }
            }
          }

          if (hasText(item.accessibilityText)) {
            counters.skippedExistingVideoText += 1
            continue
          }

          if (resolvedPosterExists) {
            const targetPath: PathSegment[] = [...itemPath, 'accessibilityText']
            await maybeRunImageDescriptionTransform(
              project._id,
              targetPath,
              posterPath,
              VIDEO_A11Y_INSTRUCTION,
              'videoTextGenerated',
            )
          } else if (!item.needsAccessibilityReview) {
            await maybePatchValue(
              project._id,
              [...itemPath, 'needsAccessibilityReview'],
              true,
              'reviewFlagSet',
            )
          }
        } catch (error) {
          counters.errors += 1
          console.error(
            `[error] doc=${project._id} block=${block._key} item=${item._key}`,
            error,
          )
        }
      }
    }
  }

  console.log('[summary]', counters)

  if (missingPosterRows.length > 0) {
    console.log('[missing-posters]', truncateRows(missingPosterRows))
  }
  if (conflictRows.length > 0) {
    console.log('[conflict-posters]', truncateRows(conflictRows))
  }
  if (noVideoFilenameRows.length > 0) {
    console.log('[missing-video-filename]', truncateRows(noVideoFilenameRows))
  }
}

main().catch((error) => {
  console.error('[fatal]', error)
  process.exitCode = 1
})
