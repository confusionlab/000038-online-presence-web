import path from 'node:path'
import {createReadStream} from 'node:fs'
import {promises as fs} from 'node:fs'
import {existsSync, readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import Mux from '@mux/mux-node'
import {getCliClient} from 'sanity/cli'

type EntityType = 'project' | 'experiment'
type EntityCode = 'pr' | 'ex'
type PathSegment = string | number | {_key: string}

type Args = {
  root: string
  dryRun: boolean
  force: boolean
  verifyRemote: boolean
  healthCheck: boolean
  projectSlug: string | null
  experimentSlug: string | null
}

type MediaFile = {
  absPath: string
  relPath: string
  ext: string
  kind: 'image' | 'video'
  canonicalKey: string
  canonicalFilename: string
  muxDocId: string
}

type LocalEntity = {
  type: EntityType
  code: EntityCode
  slug: string
  slugToken: string
  folderAbsPath: string
  mediaFiles: MediaFile[]
  skippedArchiveFiles: number
}

type SyncEntity = LocalEntity & {
  docIds: string[]
}

type RefObject = {
  _type?: string
  _ref?: string
}

type SanityMutationError = Error & {
  details?: {
    type?: string
    items?: Array<{
      error?: {
        type?: string
        referencingIDs?: string[]
      }
    }>
  }
}

type Stats = {
  added: number
  replaced: number
  unchanged: number
  deleted: number
  skippedArchive: number
  manifestUpdated: boolean
}

type MuxDoc = {
  _id: string
  assetId?: string
  filename?: string
}

type ImageAssetDoc = {
  _id: string
  originalFilename?: string
  _updatedAt?: string
}

type ManifestEntry = {
  hash: string
  kind: 'image' | 'video'
  relPath: string
  entityType: EntityType
  entitySlug: string
  size: number
  mtimeMs: number
  updatedAt: string
}

type ManifestData = {
  version: 1
  generatedAt: string
  entries: Record<string, ManifestEntry>
}

const IMAGE_EXTS = new Set(['.jpg', '.jpeg', '.png', '.webp', '.avif', '.gif', '.tif', '.tiff'])
const VIDEO_EXTS = new Set(['.mp4', '.mov', '.m4v', '.webm', '.avi', '.mkv'])

const IMAGE_MIME_BY_EXT: Record<string, string> = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.gif': 'image/gif',
  '.tif': 'image/tiff',
  '.tiff': 'image/tiff',
}

const VIDEO_MIME_BY_EXT: Record<string, string> = {
  '.mp4': 'video/mp4',
  '.mov': 'video/quicktime',
  '.m4v': 'video/mp4',
  '.webm': 'video/webm',
  '.avi': 'video/x-msvideo',
  '.mkv': 'video/x-matroska',
}

function parseDotenv(content: string): Record<string, string> {
  const env: Record<string, string> = {}
  const lines = content.split(/\r?\n/)
  for (const rawLine of lines) {
    const line = rawLine.trim()
    if (!line || line.startsWith('#')) continue
    const match = line.match(/^(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/)
    if (!match) continue
    const key = match[1]
    let value = match[2] ?? ''
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1)
    }
    const current = env[key]
    if (current && current.trim().length > 0 && value.trim().length === 0) {
      continue
    }
    env[key] = value
  }
  return env
}

function loadEnvFile(filePath: string) {
  if (!existsSync(filePath)) return
  const parsed = parseDotenv(readFileSync(filePath, 'utf8'))
  for (const [key, value] of Object.entries(parsed)) {
    const current = process.env[key]
    if (current === undefined || current.trim().length === 0) {
      process.env[key] = value
    }
  }
}

function bootstrapEnv() {
  const cwd = process.cwd()
  const candidates = [
    path.resolve(cwd, '.env.local'),
    path.resolve(cwd, '.env'),
    path.resolve(cwd, '../../.env.local'),
    path.resolve(cwd, '../../.env'),
  ]
  for (const filePath of candidates) {
    loadEnvFile(filePath)
  }
}

bootstrapEnv()
if (process.env.SANITY_API_TOKEN) {
  process.env.SANITY_API_TOKEN = process.env.SANITY_API_TOKEN.trim()
}
if (process.env.MUX_TOKEN_ID) {
  process.env.MUX_TOKEN_ID = process.env.MUX_TOKEN_ID.trim()
}
if (process.env.MUX_TOKEN_SECRET) {
  process.env.MUX_TOKEN_SECRET = process.env.MUX_TOKEN_SECRET.trim()
}
if (process.env.MEDIA_INGEST_ROOT) {
  process.env.MEDIA_INGEST_ROOT = process.env.MEDIA_INGEST_ROOT.trim()
}

const client = getCliClient({
  apiVersion: '2025-02-19',
  token: process.env.SANITY_API_TOKEN,
  useCdn: false,
})
const rawClient = client.withConfig({perspective: 'raw'})

const MANIFEST_FILENAME = 'hash-manifest.json'
const DEFAULT_MEDIA_ROOT = process.env.MEDIA_INGEST_ROOT || './media'

function printUsage() {
  console.log(`
Usage:
  pnpm media:ingest [-- [options]]

Folder layout:
  <root>/projects/<project-slug>/*
  <root>/experiments/<experiment-slug>/*

Naming policy:
  - Local original filename is ignored for canonical naming, except for alphabetical ordering.
  - Index is derived from alphabetical file order inside each folder level.
  - Any folder named "archive" is excluded from ingest and treated as deleted remotely.
  - Root manifest "hash-manifest.json" tracks file hashes for incremental uploads.
  - Unchanged files are skipped by manifest hash by default (no per-file remote existence check).
  - Slug normalization keeps lowercase letters, digits, and existing dashes.
  - Subfolder segment normalization keeps only lowercase letters and digits.
  - Subpath segments are joined with dashes.

Canonical uploaded filename:
  pr-<slug>-<subpath...>-<index>.<ext>
  ex-<slug>-<subpath...>-<index>.<ext>

Options:
  --root <path>       Root media folder (default: ${DEFAULT_MEDIA_ROOT})
  --dry-run           Analyze only, no upload/mutation
  --force             Reupload all local media and refresh manifest entries
  --verify-remote     Verify remote canonical media/doc exists before skip (slower)
  --health-check      Read-only remote verification (equivalent to --dry-run --verify-remote)
  --project-slug <s>  Ingest only this project slug
  --experiment-slug <s> Ingest only this experiment slug
`)
}

function parseArgs(argv: string[]): Args {
  let root = DEFAULT_MEDIA_ROOT
  let dryRun = false
  let force = false
  let verifyRemote = false
  let healthCheck = false
  let projectSlug: string | null = null
  let experimentSlug: string | null = null

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i]
    const next = argv[i + 1]

    if (arg === '--') continue
    if (arg === '--help' || arg === '-h') {
      printUsage()
      process.exit(0)
    }
    if (arg === '--dry-run') {
      dryRun = true
      continue
    }
    if (arg === '--force') {
      force = true
      continue
    }
    if (arg === '--verify-remote') {
      verifyRemote = true
      continue
    }
    if (arg === '--health-check') {
      healthCheck = true
      dryRun = true
      verifyRemote = true
      continue
    }
    if (arg === '--root') {
      if (!next) throw new Error('Missing value for --root')
      root = next
      i += 1
      continue
    }
    if (arg === '--project-slug') {
      if (!next) throw new Error('Missing value for --project-slug')
      const slug = next.trim()
      if (!slug) throw new Error('Empty value for --project-slug')
      projectSlug = slug
      i += 1
      continue
    }
    if (arg === '--experiment-slug') {
      if (!next) throw new Error('Missing value for --experiment-slug')
      const slug = next.trim()
      if (!slug) throw new Error('Empty value for --experiment-slug')
      experimentSlug = slug
      i += 1
      continue
    }
    throw new Error(`Unknown argument: ${arg}`)
  }

  return {root, dryRun, force, verifyRemote, healthCheck, projectSlug, experimentSlug}
}

function codeForEntityType(type: EntityType): EntityCode {
  return type === 'project' ? 'pr' : 'ex'
}

function extOf(filePath: string): string {
  return path.extname(filePath).toLowerCase()
}

function kindForExt(ext: string): 'image' | 'video' | null {
  if (IMAGE_EXTS.has(ext)) return 'image'
  if (VIDEO_EXTS.has(ext)) return 'video'
  return null
}

function sanitizeToken(raw: string): string {
  return raw.trim().toLowerCase().replace(/[^a-z0-9]/g, '')
}

function sanitizeSlugToken(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, '')
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '')
}

function ensureToken(raw: string, context: string): string {
  const token = sanitizeToken(raw)
  if (!token) {
    throw new Error(`Cannot derive token from ${context}: "${raw}"`)
  }
  return token
}

function ensureSlugToken(raw: string, context: string): string {
  const token = sanitizeSlugToken(raw)
  if (!token) {
    throw new Error(`Cannot derive slug token from ${context}: "${raw}"`)
  }
  return token
}

function toEntityKey(type: EntityType, slug: string): string {
  return `${type}:${slug}`
}

function toMuxVideoDocId(canonicalKey: string): string {
  return `mux.videoAsset.${canonicalKey}`
}

async function sleep(ms: number) {
  await new Promise((resolve) => setTimeout(resolve, ms))
}

async function computeFileHash(filePath: string): Promise<string> {
  const hash = createHash('sha256')
  await new Promise<void>((resolve, reject) => {
    const stream = createReadStream(filePath)
    stream.on('data', (chunk) => hash.update(chunk))
    stream.on('end', () => resolve())
    stream.on('error', (error) => reject(error))
  })
  return hash.digest('hex')
}

function emptyManifest(): ManifestData {
  return {
    version: 1,
    generatedAt: new Date().toISOString(),
    entries: {},
  }
}

async function readManifest(manifestPath: string): Promise<ManifestData> {
  const raw = await fs.readFile(manifestPath, 'utf8').catch(() => null)
  if (!raw) return emptyManifest()

  try {
    const parsed = JSON.parse(raw) as Partial<ManifestData>
    if (
      parsed.version !== 1
      || !parsed.entries
      || typeof parsed.entries !== 'object'
      || Array.isArray(parsed.entries)
    ) {
      console.warn(`[warn] Invalid manifest schema at ${manifestPath}; starting with empty manifest`)
      return emptyManifest()
    }

    const entries: Record<string, ManifestEntry> = {}
    for (const [key, value] of Object.entries(parsed.entries)) {
      if (!value || typeof value !== 'object') continue
      const entry = value as Partial<ManifestEntry>
      if (entry.hash && (entry.kind === 'image' || entry.kind === 'video')) {
        entries[key] = {
          hash: entry.hash,
          kind: entry.kind,
          relPath: entry.relPath ?? '',
          entityType: entry.entityType === 'experiment' ? 'experiment' : 'project',
          entitySlug: entry.entitySlug ?? '',
          size: typeof entry.size === 'number' ? entry.size : 0,
          mtimeMs: typeof entry.mtimeMs === 'number' ? entry.mtimeMs : 0,
          updatedAt: entry.updatedAt ?? '',
        }
      }
    }

    return {
      version: 1,
      generatedAt: parsed.generatedAt ?? '',
      entries,
    }
  } catch {
    console.warn(`[warn] Failed to parse manifest JSON at ${manifestPath}; starting with empty manifest`)
    return emptyManifest()
  }
}

function manifestsDiffer(a: Record<string, ManifestEntry>, b: Record<string, ManifestEntry>): boolean {
  const aKeys = Object.keys(a).sort()
  const bKeys = Object.keys(b).sort()
  if (aKeys.length !== bKeys.length) return true
  for (let i = 0; i < aKeys.length; i += 1) {
    const key = aKeys[i]
    if (key !== bKeys[i]) return true
    const left = a[key]
    const right = b[key]
    if (
      left.hash !== right.hash
      || left.kind !== right.kind
      || left.relPath !== right.relPath
      || left.entityType !== right.entityType
      || left.entitySlug !== right.entitySlug
      || left.size !== right.size
      || left.mtimeMs !== right.mtimeMs
    ) {
      return true
    }
  }
  return false
}

async function writeManifest(manifestPath: string, entries: Record<string, ManifestEntry>) {
  const payload: ManifestData = {
    version: 1,
    generatedAt: new Date().toISOString(),
    entries,
  }
  await fs.writeFile(manifestPath, `${JSON.stringify(payload, null, 2)}\n`, 'utf8')
}

async function countMediaFilesRecursively(dir: string): Promise<number> {
  const entries = await fs.readdir(dir, {withFileTypes: true})
  let count = 0
  for (const entry of entries) {
    const abs = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      count += await countMediaFilesRecursively(abs)
      continue
    }
    if (!entry.isFile()) continue
    if (kindForExt(extOf(abs))) count += 1
  }
  return count
}

async function collectMediaFilesForEntity(entity: {
  code: EntityCode
  slugToken: string
  folderAbsPath: string
}): Promise<{mediaFiles: MediaFile[]; skippedArchiveFiles: number}> {
  const mediaFiles: MediaFile[] = []
  let skippedArchiveFiles = 0
  const seenCanonicalFilenames = new Set<string>()

  const walk = async (currentDir: string, subpathTokens: string[]) => {
    const entries = await fs.readdir(currentDir, {withFileTypes: true})
    const sorted = [...entries].sort((a, b) => a.name.localeCompare(b.name))

    const files = sorted.filter((entry) => entry.isFile())
    const mediaInCurrentDir = files
      .map((entry) => {
        const absPath = path.join(currentDir, entry.name)
        const ext = extOf(absPath)
        const kind = kindForExt(ext)
        return kind ? {entry, absPath, ext, kind} : null
      })
      .filter((item): item is {entry: typeof files[number]; absPath: string; ext: string; kind: 'image' | 'video'} => Boolean(item))

    mediaInCurrentDir.forEach((item, idx) => {
      const index = String(idx + 1).padStart(3, '0')
      const parts = [entity.code, entity.slugToken, ...subpathTokens, index]
      const canonicalKey = parts.join('-')
      const canonicalFilename = `${canonicalKey}${item.ext}`

      if (seenCanonicalFilenames.has(canonicalFilename)) {
        throw new Error(
          `Canonical filename collision in ${entity.folderAbsPath}: ${canonicalFilename}. Adjust folder names or local ordering.`,
        )
      }
      seenCanonicalFilenames.add(canonicalFilename)

      mediaFiles.push({
        absPath: item.absPath,
        relPath: path.relative(entity.folderAbsPath, item.absPath),
        ext: item.ext,
        kind: item.kind,
        canonicalKey,
        canonicalFilename,
        muxDocId: toMuxVideoDocId(canonicalKey),
      })
    })

    const dirs = sorted.filter((entry) => entry.isDirectory())
    for (const dir of dirs) {
      const abs = path.join(currentDir, dir.name)
      if (dir.name.toLowerCase() === 'archive') {
        skippedArchiveFiles += await countMediaFilesRecursively(abs)
        continue
      }

      const token = ensureToken(dir.name, `folder segment in ${abs}`)
      await walk(abs, [...subpathTokens, token])
    }
  }

  const folderStat = await fs.stat(entity.folderAbsPath).catch(() => null)
  if (folderStat?.isDirectory()) {
    await walk(entity.folderAbsPath, [])
  }

  return {mediaFiles, skippedArchiveFiles}
}

async function discoverLocalEntities(rootAbs: string): Promise<Map<string, LocalEntity>> {
  const result = new Map<string, LocalEntity>()

  const containers: Array<{dirname: 'projects' | 'experiments'; type: EntityType}> = [
    {dirname: 'projects', type: 'project'},
    {dirname: 'experiments', type: 'experiment'},
  ]

  for (const container of containers) {
    const containerAbs = path.join(rootAbs, container.dirname)
    const stat = await fs.stat(containerAbs).catch(() => null)
    if (!stat?.isDirectory()) continue

    const slugDirs = await fs.readdir(containerAbs, {withFileTypes: true})
    for (const slugDir of slugDirs) {
      if (!slugDir.isDirectory()) continue
      const slug = slugDir.name.trim()
      if (!slug) continue

      const code = codeForEntityType(container.type)
      const slugToken = ensureSlugToken(slug, `slug folder in ${containerAbs}`)
      const folderAbsPath = path.join(containerAbs, slug)
      const {mediaFiles, skippedArchiveFiles} = await collectMediaFilesForEntity({
        code,
        slugToken,
        folderAbsPath,
      })

      result.set(toEntityKey(container.type, slug), {
        type: container.type,
        code,
        slug,
        slugToken,
        folderAbsPath,
        mediaFiles,
        skippedArchiveFiles,
      })
    }
  }

  return result
}

function filterLocalEntities(localMap: Map<string, LocalEntity>, args: Args): Map<string, LocalEntity> {
  if (!args.projectSlug && !args.experimentSlug) return localMap

  const filtered = new Map<string, LocalEntity>()
  for (const entity of localMap.values()) {
    if (entity.type === 'project' && args.projectSlug && entity.slug !== args.projectSlug) continue
    if (entity.type === 'experiment' && args.experimentSlug && entity.slug !== args.experimentSlug) continue
    if (entity.type === 'project' && !args.projectSlug && args.experimentSlug) continue
    if (entity.type === 'experiment' && !args.experimentSlug && args.projectSlug) continue
    filtered.set(toEntityKey(entity.type, entity.slug), entity)
  }
  return filtered
}

function stripManifestEntriesForEntity(
  entries: Record<string, ManifestEntry>,
  entity: {type: EntityType; slug: string; code: EntityCode; slugToken: string},
) {
  const keyPrefix = `${entity.code}-${entity.slugToken}-`
  for (const [key, entry] of Object.entries(entries)) {
    if (entry.entityType === entity.type && entry.entitySlug === entity.slug) {
      delete entries[key]
      continue
    }
    if (key.startsWith(keyPrefix)) {
      delete entries[key]
    }
  }
}

async function fetchDocIdsByLocalSlugs(localSlugs: string[]): Promise<Map<string, Map<EntityType, string[]>>> {
  if (localSlugs.length === 0) return new Map()

  const docs = await rawClient.fetch<Array<{_id: string; _type: EntityType; slug: string}>>(
    '*[_type in ["project", "experiment"] && slug.current in $slugs]{_id, _type, "slug": slug.current}',
    {slugs: localSlugs},
  )

  const map = new Map<string, Map<EntityType, string[]>>()
  for (const doc of docs) {
    const slug = doc.slug.trim()
    if (!slug) continue
    const byType = map.get(slug) ?? new Map<EntityType, string[]>()
    const ids = byType.get(doc._type) ?? []
    if (!ids.includes(doc._id)) ids.push(doc._id)
    byType.set(doc._type, ids)
    map.set(slug, byType)
  }
  return map
}

function pathToJsonMatch(pathSegments: PathSegment[]): string {
  return pathSegments
    .map((segment) => {
      if (typeof segment === 'string') return segment
      if (typeof segment === 'number') return `[${segment}]`
      const escapedKey = segment._key.replace(/\\/g, '\\\\').replace(/"/g, '\\"')
      return `[_key==\"${escapedKey}\"]`
    })
    .join('.')
    .replace(/\.\[/g, '[')
}

function isObject(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === 'object' && !Array.isArray(value))
}

function walkForReferencePaths(
  node: unknown,
  matcher: (ref: RefObject) => boolean,
  currentPath: PathSegment[],
  outPaths: PathSegment[][],
) {
  if (Array.isArray(node)) {
    node.forEach((item, index) => {
      const keyed =
        isObject(item) && typeof item._key === 'string' ? ({_key: item._key} as {_key: string}) : index
      walkForReferencePaths(item, matcher, [...currentPath, keyed], outPaths)
    })
    return
  }

  if (!isObject(node)) return

  const maybeRef = node as RefObject
  if (maybeRef._type === 'reference' && typeof maybeRef._ref === 'string' && matcher(maybeRef)) {
    outPaths.push(currentPath)
  }

  for (const [key, val] of Object.entries(node)) {
    walkForReferencePaths(val, matcher, [...currentPath, key], outPaths)
  }
}

async function replaceRefsInDocs(
  docIds: string[],
  oldRefIds: string[],
  newRefId: string,
  dryRun: boolean,
) {
  if (docIds.length === 0 || oldRefIds.length === 0) return
  const oldSet = new Set(oldRefIds)

  for (const docId of docIds) {
    const doc = await rawClient.fetch<Record<string, unknown> | null>('*[_id == $id][0]', {id: docId})
    if (!doc) continue

    const targetPaths: PathSegment[][] = []
    walkForReferencePaths(doc, (ref) => Boolean(ref._ref && oldSet.has(ref._ref)), [], targetPaths)
    if (targetPaths.length === 0) continue

    if (dryRun) {
      console.log(`[dry-run][replace-refs] doc=${docId} paths=${targetPaths.length}`)
      continue
    }

    const setOps: Record<string, {_type: 'reference'; _ref: string}> = {}
    for (const segments of targetPaths) {
      setOps[pathToJsonMatch(segments)] = {_type: 'reference', _ref: newRefId}
    }

    await client.patch(docId).set(setOps).commit({autoGenerateArrayKeys: false})
    console.log(`[replace-refs] doc=${docId} paths=${targetPaths.length}`)
  }
}

async function unsetRefsInDocs(docIds: string[], refIds: string[], dryRun: boolean) {
  if (docIds.length === 0 || refIds.length === 0) return
  const refSet = new Set(refIds)

  for (const docId of docIds) {
    const doc = await rawClient.fetch<Record<string, unknown> | null>('*[_id == $id][0]', {id: docId})
    if (!doc) continue

    const targetPaths: PathSegment[][] = []
    walkForReferencePaths(doc, (ref) => Boolean(ref._ref && refSet.has(ref._ref)), [], targetPaths)
    if (targetPaths.length === 0) continue

    if (dryRun) {
      console.log(`[dry-run][unset-refs] doc=${docId} paths=${targetPaths.length}`)
      continue
    }

    const unsetPaths = targetPaths.map((segments) => pathToJsonMatch(segments))
    await client.patch(docId).unset(unsetPaths).commit({autoGenerateArrayKeys: false})
    console.log(`[unset-refs] doc=${docId} paths=${targetPaths.length}`)
  }
}

async function getReferencingDocIds(refId: string): Promise<string[]> {
  return rawClient.fetch<string[]>('*[references($id)]._id', {id: refId})
}

async function uploadImageFile(file: MediaFile): Promise<string> {
  const contentType = IMAGE_MIME_BY_EXT[file.ext] ?? 'application/octet-stream'
  const uploaded = await client.assets.upload('image', createReadStream(file.absPath), {
    filename: file.canonicalFilename,
    contentType,
  })
  return uploaded._id
}

async function getImageAssetsByFilename(filename: string): Promise<ImageAssetDoc[]> {
  return client.fetch<ImageAssetDoc[]>(
    '*[_type == "sanity.imageAsset" && originalFilename == $filename]{_id, originalFilename}',
    {filename},
  )
}

async function getManagedImageAssets(entity: SyncEntity): Promise<ImageAssetDoc[]> {
  const pattern = `${entity.code}-${entity.slugToken}-*`
  return client.fetch<ImageAssetDoc[]>(
    '*[_type == "sanity.imageAsset" && defined(originalFilename) && originalFilename match $pattern] | order(_updatedAt desc){_id, originalFilename, _updatedAt}',
    {pattern},
  )
}

async function uploadVideoAndUpsertMuxDoc(mux: Mux, file: MediaFile) {
  const contentType = VIDEO_MIME_BY_EXT[file.ext] ?? 'application/octet-stream'

  const directUpload = await mux.video.uploads.create({
    cors_origin: '*',
    new_asset_settings: {
      playback_policies: ['public'],
      max_resolution_tier: '1080p',
      video_quality: 'plus',
      static_renditions: [{resolution: 'highest'}],
    },
  })

  const data = await fs.readFile(file.absPath)
  const uploadResponse = await fetch(directUpload.url, {
    method: 'PUT',
    headers: {
      'Content-Type': contentType,
      'Content-Length': String(data.byteLength),
    },
    body: data,
  })
  if (!uploadResponse.ok) {
    throw new Error(`Mux direct upload failed (${uploadResponse.status}) for ${file.relPath}`)
  }

  let uploadStatus = directUpload
  for (let i = 0; i < 60; i += 1) {
    if (uploadStatus.status === 'asset_created' && uploadStatus.asset_id) break
    if (
      uploadStatus.status === 'errored'
      || uploadStatus.status === 'cancelled'
      || uploadStatus.status === 'timed_out'
    ) {
      throw new Error(`Mux upload failed for ${file.relPath} with status ${uploadStatus.status}`)
    }
    await sleep(2500)
    uploadStatus = await mux.video.uploads.retrieve(directUpload.id)
  }

  if (!uploadStatus.asset_id) {
    throw new Error(`Mux upload timed out for ${file.relPath}`)
  }

  const muxAsset = await mux.video.assets.retrieve(uploadStatus.asset_id)
  let playbackId = muxAsset.playback_ids?.find((entry) => entry.policy === 'public')?.id

  if (!playbackId) {
    const createdPlayback = await mux.video.assets.createPlaybackId(muxAsset.id, {policy: 'public'})
    playbackId = createdPlayback.id
  }
  if (!playbackId) {
    throw new Error(`Missing playback ID after upload for ${file.relPath}`)
  }

  await client.createOrReplace({
    _id: file.muxDocId,
    _type: 'mux.videoAsset',
    status: muxAsset.status,
    assetId: muxAsset.id,
    playbackId,
    filename: file.canonicalFilename,
    thumbTime: 0,
    data: {
      id: muxAsset.id,
      status: muxAsset.status,
      created_at: muxAsset.created_at,
      upload_id: muxAsset.upload_id,
      resolution_tier: muxAsset.resolution_tier,
      max_resolution_tier: muxAsset.max_resolution_tier,
      max_stored_resolution: muxAsset.max_stored_resolution,
      max_stored_frame_rate: muxAsset.max_stored_frame_rate,
      aspect_ratio: muxAsset.aspect_ratio,
      duration: muxAsset.duration,
      playback_ids: muxAsset.playback_ids,
      static_renditions: muxAsset.static_renditions,
      tracks: muxAsset.tracks,
      video_quality: muxAsset.video_quality,
      master_access: muxAsset.master_access,
      mp4_support: muxAsset.mp4_support,
      encoding_tier: muxAsset.encoding_tier,
    },
  })

  return {playbackId, muxAssetId: muxAsset.id}
}

async function getMuxDocById(docId: string): Promise<MuxDoc | null> {
  return client.fetch<MuxDoc | null>(
    '*[_type == "mux.videoAsset" && _id == $id][0]{_id, assetId, filename}',
    {id: docId},
  )
}

async function getManagedMuxDocs(entity: SyncEntity): Promise<MuxDoc[]> {
  const pattern = `mux.videoAsset.${entity.code}-${entity.slugToken}-*`
  return client.fetch<MuxDoc[]>(
    '*[_type == "mux.videoAsset" && _id match $pattern]{_id, assetId, filename}',
    {pattern},
  )
}

async function deleteImageAsset(docId: string, dryRun: boolean) {
  if (dryRun) return
  try {
    await client.delete(docId)
  } catch (error) {
    const sanityError = error as SanityMutationError
    const isRefConflict =
      sanityError?.details?.type === 'mutationError'
      && sanityError?.details?.items?.some(
        (item) => item?.error?.type === 'documentHasExistingReferencesError',
      )
    if (!isRefConflict) throw error

    const referencingIds = Array.from(
      new Set(
        sanityError.details?.items?.flatMap((item) => item.error?.referencingIDs ?? []) ?? [],
      ),
    )
    console.warn(
      `[warn][delete][image][skipped] id=${docId} reason=existing-references refs=${referencingIds.join(',') || '-'}`,
    )
  }
}

async function deleteMuxDocAndAsset(mux: Mux | null, doc: MuxDoc, dryRun: boolean) {
  if (dryRun) return
  if (doc.assetId && mux) {
    try {
      await mux.video.assets.delete(doc.assetId)
    } catch {
      // Ignore if already removed in Mux.
    }
  }
  await client.delete(doc._id)
}

async function processEntity(
  entity: SyncEntity,
  args: Args,
  mux: Mux | null,
  stats: Stats,
  prevManifestEntries: Record<string, ManifestEntry>,
  nextManifestEntries: Record<string, ManifestEntry>,
) {
  const localImageNames = new Set<string>()
  const localMuxDocIds = new Set<string>()
  const managedImagesAtStart = await getManagedImageAssets(entity)
  const remoteImageNamesAtStart = new Set(
    managedImagesAtStart
      .map((image) => image.originalFilename?.trim())
      .filter((filename): filename is string => Boolean(filename)),
  )
  const managedMuxDocsAtStart = await getManagedMuxDocs(entity)
  const remoteMuxDocIdsAtStart = new Set(managedMuxDocsAtStart.map((doc) => doc._id))

  console.log(
    `[entity] ${entity.type}:${entity.slug} files=${entity.mediaFiles.length} docs=${entity.docIds.length}`,
  )

  for (const file of entity.mediaFiles) {
    const fileStat = await fs.stat(file.absPath)
    const fileHash = await computeFileHash(file.absPath)
    const previousManifestEntry = prevManifestEntries[file.canonicalFilename]
    const hashUnchanged = Boolean(
      previousManifestEntry
      && previousManifestEntry.hash === fileHash
      && previousManifestEntry.kind === file.kind,
    )

    const nextManifestEntry: ManifestEntry = {
      hash: fileHash,
      kind: file.kind,
      relPath: file.relPath,
      entityType: entity.type,
      entitySlug: entity.slug,
      size: fileStat.size,
      mtimeMs: fileStat.mtimeMs,
      updatedAt: new Date().toISOString(),
    }

    if (file.kind === 'image') {
      localImageNames.add(file.canonicalFilename)
      let existingIds: string[] = []
      if (args.verifyRemote || args.force || !hashUnchanged) {
        const existing = await getImageAssetsByFilename(file.canonicalFilename)
        existingIds = existing.map((doc) => doc._id)
      }
      const wasReplace = existingIds.length > 0
      const existsRemotely =
        args.verifyRemote || args.force || !hashUnchanged
          ? wasReplace
          : hashUnchanged && remoteImageNamesAtStart.has(file.canonicalFilename)
      const shouldUpload = args.force || !hashUnchanged || !existsRemotely

      if (!shouldUpload) {
        stats.unchanged += 1
        nextManifestEntries[file.canonicalFilename] = nextManifestEntry
        const reason = args.verifyRemote ? 'verified' : 'manifest'
        console.log(`[skip][image][unchanged][${reason}] ${file.relPath} -> ${file.canonicalFilename}`)
        continue
      }

      const replaceAfterLookup = wasReplace

      if (replaceAfterLookup) stats.replaced += 1
      else stats.added += 1

      if (args.dryRun) {
        console.log(
          `[dry-run][image][${replaceAfterLookup ? 'replace' : 'add'}] ${file.relPath} -> ${file.canonicalFilename}`,
        )
        nextManifestEntries[file.canonicalFilename] = nextManifestEntry
        continue
      }

      const newImageId = await uploadImageFile(file)
      console.log(
        `[upload][image][${replaceAfterLookup ? 'replace' : 'add'}] ${file.relPath} -> ${file.canonicalFilename} id=${newImageId}`,
      )

      if (existingIds.length > 0) {
        // Sanity may deduplicate identical binaries and return an existing asset ID.
        // Never delete the ID returned from this upload step.
        const staleIds = existingIds.filter((oldId) => oldId !== newImageId)
        if (staleIds.length > 0) {
          const allDocIds = new Set(entity.docIds)
          for (const staleId of staleIds) {
            const referencingDocIds = await getReferencingDocIds(staleId)
            for (const docId of referencingDocIds) allDocIds.add(docId)
          }
          await replaceRefsInDocs(Array.from(allDocIds), staleIds, newImageId, args.dryRun)
        }
        for (const oldId of staleIds) {
          await deleteImageAsset(oldId, args.dryRun)
        }
      }
      nextManifestEntries[file.canonicalFilename] = nextManifestEntry
      continue
    }

    localMuxDocIds.add(file.muxDocId)
    let existingMuxDoc: MuxDoc | null = null
    if (args.verifyRemote || args.force || !hashUnchanged) {
      existingMuxDoc = await getMuxDocById(file.muxDocId)
    }
    const wasReplace = Boolean(existingMuxDoc)
    const existsRemotely =
      args.verifyRemote || args.force || !hashUnchanged
        ? wasReplace
        : hashUnchanged && remoteMuxDocIdsAtStart.has(file.muxDocId)
    const shouldUpload = args.force || !hashUnchanged || !existsRemotely

    if (!shouldUpload) {
      stats.unchanged += 1
      nextManifestEntries[file.canonicalFilename] = nextManifestEntry
      const reason = args.verifyRemote ? 'verified' : 'manifest'
      console.log(`[skip][video][unchanged][${reason}] ${file.relPath} -> ${file.canonicalFilename}`)
      continue
    }

    const replaceAfterLookup = wasReplace

    if (replaceAfterLookup) stats.replaced += 1
    else stats.added += 1

    if (args.dryRun) {
      console.log(
        `[dry-run][video][${replaceAfterLookup ? 'replace' : 'add'}] ${file.relPath} -> ${file.canonicalFilename} doc=${file.muxDocId}`,
      )
      nextManifestEntries[file.canonicalFilename] = nextManifestEntry
      continue
    }

    if (!mux) {
      throw new Error('Mux client is required for video ingest')
    }

    const oldAssetId = existingMuxDoc?.assetId
    const {playbackId, muxAssetId} = await uploadVideoAndUpsertMuxDoc(mux, file)
    console.log(
      `[upload][video][${replaceAfterLookup ? 'replace' : 'add'}] ${file.relPath} -> ${file.canonicalFilename} doc=${file.muxDocId} playbackId=${playbackId}`,
    )

    if (oldAssetId && oldAssetId !== muxAssetId) {
      try {
        await mux.video.assets.delete(oldAssetId)
      } catch {
        // Ignore if already removed in Mux.
      }
    }
    nextManifestEntries[file.canonicalFilename] = nextManifestEntry
  }

  const remoteImages = await getManagedImageAssets(entity)
  const remoteImagesByFilename = new Map<string, ImageAssetDoc[]>()
  for (const image of remoteImages) {
    const filename = image.originalFilename?.trim()
    if (!filename) continue
    const current = remoteImagesByFilename.get(filename) ?? []
    current.push(image)
    remoteImagesByFilename.set(filename, current)
  }

  const duplicateKeepByFilename = new Map<string, string>()
  const duplicateDeleteByFilename = new Map<string, string[]>()
  for (const [filename, assets] of remoteImagesByFilename.entries()) {
    if (!localImageNames.has(filename)) continue
    if (assets.length <= 1) continue
    const [keep, ...stale] = assets
    duplicateKeepByFilename.set(filename, keep._id)
    duplicateDeleteByFilename.set(
      filename,
      stale.map((item) => item._id),
    )
  }

  for (const [filename, staleIds] of duplicateDeleteByFilename.entries()) {
    const keepId = duplicateKeepByFilename.get(filename)
    if (!keepId || staleIds.length === 0) continue
    stats.deleted += staleIds.length
    if (args.dryRun) {
      console.log(
        `[dry-run][dedupe][image] filename=${filename} keep=${keepId} delete=${staleIds.join(',')}`,
      )
      continue
    }
    const allDocIds = new Set(entity.docIds)
    for (const staleId of staleIds) {
      const referencingDocIds = await getReferencingDocIds(staleId)
      for (const docId of referencingDocIds) allDocIds.add(docId)
    }
    await replaceRefsInDocs(Array.from(allDocIds), staleIds, keepId, args.dryRun)
    for (const staleId of staleIds) {
      await deleteImageAsset(staleId, args.dryRun)
    }
    console.log(`[dedupe][image] filename=${filename} keep=${keepId} deleted=${staleIds.length}`)
  }

  for (const image of remoteImages) {
    const filename = image.originalFilename?.trim()
    if (!filename) continue
    if (localImageNames.has(filename)) continue
    stats.deleted += 1
    if (args.dryRun) {
      console.log(`[dry-run][delete][image] ${filename} id=${image._id}`)
      continue
    }
    const allDocIds = new Set(entity.docIds)
    const referencingDocIds = await getReferencingDocIds(image._id)
    for (const docId of referencingDocIds) allDocIds.add(docId)
    await unsetRefsInDocs(Array.from(allDocIds), [image._id], args.dryRun)
    await deleteImageAsset(image._id, args.dryRun)
    console.log(`[delete][image] ${filename} id=${image._id}`)
  }

  const remoteMuxDocs = await getManagedMuxDocs(entity)
  for (const doc of remoteMuxDocs) {
    if (localMuxDocIds.has(doc._id)) continue
    stats.deleted += 1
    if (args.dryRun) {
      console.log(`[dry-run][delete][video] doc=${doc._id} filename=${doc.filename ?? '-'}`)
      continue
    }
    await unsetRefsInDocs(entity.docIds, [doc._id], args.dryRun)
    await deleteMuxDocAndAsset(mux, doc, args.dryRun)
    console.log(`[delete][video] doc=${doc._id} filename=${doc.filename ?? '-'}`)
  }
}

async function main() {
  const args = parseArgs(process.argv.slice(2))
  const rootAbs = path.resolve(args.root)
  const manifestPath = path.join(rootAbs, MANIFEST_FILENAME)
  const rootStat = await fs.stat(rootAbs).catch(() => null)
  if (!rootStat?.isDirectory()) {
    throw new Error(`Media root does not exist: ${rootAbs}`)
  }

  if (!args.dryRun && !process.env.SANITY_API_TOKEN) {
    throw new Error('SANITY_API_TOKEN is required for write mode')
  }

  const discoveredLocalMap = await discoverLocalEntities(rootAbs)
  const localMap = filterLocalEntities(discoveredLocalMap, args)
  const localSlugs = Array.from(new Set(Array.from(localMap.values(), (entity) => entity.slug)))
  const docIdMapBySlug = await fetchDocIdsByLocalSlugs(localSlugs)
  const previousManifest = await readManifest(manifestPath)
  const nextManifestEntries: Record<string, ManifestEntry> = {...previousManifest.entries}

  if (localMap.size === 0) {
    console.log(`[done] No entities found under ${rootAbs}/projects or ${rootAbs}/experiments`)
    return
  }

  const syncEntities: SyncEntity[] = []
  const seenSyncTargets = new Set<string>()
  let totalSkippedArchive = 0

  for (const local of localMap.values()) {
    const docsByType = docIdMapBySlug.get(local.slug)
    if (!docsByType) {
      totalSkippedArchive += local.skippedArchiveFiles
      console.log(`[skip][entity] ${local.type}:${local.slug} reason=no-matching-sanity-doc`)
      continue
    }

    const localTypeDocs = docsByType.get(local.type)
    const targetType: EntityType =
      localTypeDocs && localTypeDocs.length > 0
        ? local.type
        : local.type === 'project'
          ? 'experiment'
          : 'project'
    const docIds = docsByType.get(targetType) ?? []

    if (docIds.length === 0) {
      totalSkippedArchive += local.skippedArchiveFiles
      console.log(`[skip][entity] ${local.type}:${local.slug} reason=no-matching-sanity-doc`)
      continue
    }

    const targetCode = codeForEntityType(targetType)
    let mediaFiles = local.mediaFiles
    if (targetType !== local.type) {
      const recollected = await collectMediaFilesForEntity({
        code: targetCode,
        slugToken: local.slugToken,
        folderAbsPath: local.folderAbsPath,
      })
      mediaFiles = recollected.mediaFiles
    }

    const entity: SyncEntity = {
      type: targetType,
      code: targetCode,
      slug: local.slug,
      slugToken: local.slugToken,
      folderAbsPath: local.folderAbsPath,
      mediaFiles,
      skippedArchiveFiles: local.skippedArchiveFiles,
      docIds,
    }

    const syncTargetKey = toEntityKey(entity.type, entity.slug)
    if (seenSyncTargets.has(syncTargetKey)) {
      totalSkippedArchive += entity.skippedArchiveFiles
      console.log(
        `[skip][entity] ${local.type}:${local.slug} reason=duplicate-target target=${syncTargetKey}`,
      )
      continue
    }
    seenSyncTargets.add(syncTargetKey)

    totalSkippedArchive += entity.skippedArchiveFiles
    syncEntities.push(entity)
  }

  const hasVideos = syncEntities.some((entity) =>
    entity.mediaFiles.some((file) => file.kind === 'video'),
  )
  const mux =
    args.dryRun || !hasVideos
      ? null
      : new Mux({
          tokenId: process.env.MUX_TOKEN_ID ?? '',
          tokenSecret: process.env.MUX_TOKEN_SECRET ?? '',
        })

  if (!args.dryRun && hasVideos) {
    if (!process.env.MUX_TOKEN_ID || !process.env.MUX_TOKEN_SECRET) {
      throw new Error('MUX_TOKEN_ID and MUX_TOKEN_SECRET are required for video ingest')
    }
  }

  const stats: Stats = {
    added: 0,
    replaced: 0,
    unchanged: 0,
    deleted: 0,
    skippedArchive: totalSkippedArchive,
    manifestUpdated: false,
  }

  console.log(
    `[start] root=${rootAbs} dryRun=${args.dryRun} force=${args.force} verifyRemote=${args.verifyRemote} healthCheck=${args.healthCheck} projectSlug=${args.projectSlug ?? '-'} experimentSlug=${args.experimentSlug ?? '-'} manifest=${manifestPath}`,
  )
  for (const entity of syncEntities.sort((a, b) => `${a.type}:${a.slug}`.localeCompare(`${b.type}:${b.slug}`))) {
    stripManifestEntriesForEntity(nextManifestEntries, entity)
    await processEntity(entity, args, mux, stats, previousManifest.entries, nextManifestEntries)
  }

  const manifestChanged = manifestsDiffer(previousManifest.entries, nextManifestEntries)
  if (!args.dryRun && manifestChanged) {
    await writeManifest(manifestPath, nextManifestEntries)
    stats.manifestUpdated = true
    console.log(`[manifest][write] ${manifestPath} entries=${Object.keys(nextManifestEntries).length}`)
  } else if (args.dryRun && manifestChanged) {
    console.log('[manifest][dry-run] would update manifest entries')
  }

  console.log(
    `[summary] added=${stats.added} replaced=${stats.replaced} unchanged=${stats.unchanged} deleted=${stats.deleted} skippedArchive=${stats.skippedArchive} manifestUpdated=${stats.manifestUpdated}`,
  )
  console.log('[done] Media ingest sync complete')
}

main().catch((error) => {
  console.error('[fatal]', error)
  process.exitCode = 1
})
