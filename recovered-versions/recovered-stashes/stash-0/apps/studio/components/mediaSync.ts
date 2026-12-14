import type {SanityClient} from 'sanity'

type EntityCode = 'pr' | 'ex'

type MediaKind = 'image' | 'video'

export type SyncCandidate = {
  kind: MediaKind
  id: string
  filename: string
  folderKey: string
  index: number
}

type ParsedManagedFilename = {
  folderKey: string
  index: number
}

type ImageDoc = {
  _id: string
  originalFilename?: string
}

type VideoDoc = {
  _id: string
  filename?: string
}

function stripExtension(filename: string): string {
  const dot = filename.lastIndexOf('.')
  if (dot <= 0) return filename
  return filename.slice(0, dot)
}

export function sanitizeSlugToken(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, '')
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '')
}

export function sanitizeFolderKey(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, '')
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '')
}

function parseManagedFilename(
  filename: string,
  code: EntityCode,
  slugToken: string,
): ParsedManagedFilename | null {
  const base = stripExtension(filename)
  const prefix = `${code}-${slugToken}-`
  if (!base.startsWith(prefix)) return null

  const remainder = base.slice(prefix.length)
  if (!remainder) return null

  const tokens = remainder.split('-').filter(Boolean)
  if (tokens.length === 0) return null

  const indexToken = tokens[tokens.length - 1]
  if (!indexToken || !/^\d+$/.test(indexToken)) return null

  const folderTokens = tokens.slice(0, -1)
  const folderKey = folderTokens.length > 0 ? folderTokens.join('-') : 'root'

  return {
    folderKey,
    index: Number.parseInt(indexToken, 10),
  }
}

export function toMediaItem(candidate: SyncCandidate) {
  if (candidate.kind === 'image') {
    return {
      _key: Math.random().toString(36).slice(2, 14),
      _type: 'mediaImage',
      asset: {
        _type: 'reference',
        _ref: candidate.id,
      },
    }
  }

  return {
    _key: Math.random().toString(36).slice(2, 14),
    _type: 'mediaVideo',
    video: {
      _type: 'mux.video',
      asset: {
        _type: 'reference',
        _ref: candidate.id,
      },
    },
  }
}

export function ensureTitleWithFolderKey(title: unknown, folderKey: string): string {
  const normalizedTitle = typeof title === 'string' ? title.trim() : ''
  if (!normalizedTitle) return folderKey

  const lowerTitle = normalizedTitle.toLowerCase()
  const lowerKey = folderKey.toLowerCase()
  if (lowerTitle === lowerKey || lowerTitle.startsWith(`${lowerKey} - `)) {
    return normalizedTitle
  }

  return `${folderKey} - ${normalizedTitle}`
}

export function collectExistingRefs(items: unknown[]): {imageRefs: Set<string>; videoRefs: Set<string>} {
  const imageRefs = new Set<string>()
  const videoRefs = new Set<string>()

  for (const item of items) {
    if (!item || typeof item !== 'object') continue
    const asRecord = item as Record<string, unknown>
    if (asRecord._type === 'mediaImage') {
      const asset = asRecord.asset as { _ref?: unknown } | undefined
      const ref = asset?._ref
      if (typeof ref === 'string' && ref.length > 0) imageRefs.add(ref)
      continue
    }

    if (asRecord._type === 'mediaVideo') {
      const video = asRecord.video as { asset?: {_ref?: unknown} } | undefined
      const ref = video?.asset?._ref
      if (typeof ref === 'string' && ref.length > 0) videoRefs.add(ref)
    }
  }

  return {imageRefs, videoRefs}
}

export function appendMissingItems(existingItems: unknown[], candidates: SyncCandidate[]) {
  const {imageRefs, videoRefs} = collectExistingRefs(existingItems)

  const missing = candidates.filter((candidate) => {
    if (candidate.kind === 'image') return !imageRefs.has(candidate.id)
    return !videoRefs.has(candidate.id)
  })

  if (missing.length === 0) return existingItems

  return [...existingItems, ...missing.map((candidate) => toMediaItem(candidate))]
}

function matchesCandidate(item: unknown, candidate: SyncCandidate): boolean {
  if (!item || typeof item !== 'object') return false
  const record = item as Record<string, unknown>

  if (candidate.kind === 'image') {
    if (record._type !== 'mediaImage') return false
    const asset = record.asset as {_ref?: unknown} | undefined
    return asset?._ref === candidate.id
  }

  if (record._type !== 'mediaVideo') return false
  const video = record.video as {asset?: {_ref?: unknown}} | undefined
  return video?.asset?._ref === candidate.id
}

export function forceSyncItems(existingItems: unknown[], candidates: SyncCandidate[]) {
  const remaining = [...existingItems]
  const nextItems = candidates.map((candidate) => {
    const existingIndex = remaining.findIndex((item) => matchesCandidate(item, candidate))
    if (existingIndex >= 0) {
      const [existing] = remaining.splice(existingIndex, 1)
      return existing
    }
    return toMediaItem(candidate)
  })

  return {
    items: nextItems,
    added: Math.max(nextItems.length - (existingItems.length - remaining.length), 0),
    removed: remaining.length,
  }
}

export async function fetchManagedCandidatesForEntity(
  client: SanityClient,
  code: EntityCode,
  slugToken: string,
): Promise<SyncCandidate[]> {
  const imagePattern = `${code}-${slugToken}-*`
  const videoPattern = `mux.videoAsset.${code}-${slugToken}-*`

  const [images, videos] = await Promise.all([
    client.fetch<ImageDoc[]>(
      '*[_type == "sanity.imageAsset" && defined(originalFilename) && originalFilename match $pattern]{_id, originalFilename}',
      {pattern: imagePattern},
    ),
    client.fetch<VideoDoc[]>(
      '*[_type == "mux.videoAsset" && _id match $pattern && defined(filename)]{_id, filename}',
      {pattern: videoPattern},
    ),
  ])

  const candidates: SyncCandidate[] = []

  for (const image of images) {
    const filename = image.originalFilename?.trim()
    if (!filename) continue
    const parsed = parseManagedFilename(filename, code, slugToken)
    if (!parsed) continue
    candidates.push({
      kind: 'image',
      id: image._id,
      filename,
      folderKey: parsed.folderKey,
      index: parsed.index,
    })
  }

  for (const video of videos) {
    const filename = video.filename?.trim()
    if (!filename) continue
    const parsed = parseManagedFilename(filename, code, slugToken)
    if (!parsed) continue
    candidates.push({
      kind: 'video',
      id: video._id,
      filename,
      folderKey: parsed.folderKey,
      index: parsed.index,
    })
  }

  return candidates.sort((a, b) => {
    if (a.folderKey !== b.folderKey) return a.folderKey.localeCompare(b.folderKey)
    if (a.index !== b.index) return a.index - b.index
    if (a.kind !== b.kind) return a.kind.localeCompare(b.kind)
    return a.filename.localeCompare(b.filename)
  })
}

export function groupCandidatesByFolderKey(candidates: SyncCandidate[]): Map<string, SyncCandidate[]> {
  const map = new Map<string, SyncCandidate[]>()
  for (const candidate of candidates) {
    const current = map.get(candidate.folderKey) ?? []
    current.push(candidate)
    map.set(candidate.folderKey, current)
  }
  return map
}
