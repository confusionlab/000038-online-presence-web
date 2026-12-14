import path from 'node:path'
import {promises as fs} from 'node:fs'
import {existsSync, readFileSync} from 'node:fs'
import {getCliClient} from 'sanity/cli'

type ContentType = 'project' | 'experiment'
type JsonValue = null | boolean | number | string | JsonValue[] | {[key: string]: JsonValue}

type Args = {
  root: string
  dryRun: boolean
}

type EditableDoc = {
  _id: string
  _type: ContentType
  _rev?: string
  [key: string]: unknown
}

type ManifestEntry = {
  _id: string
  _type: ContentType
  _rev: string
  file: string
}

type WorkspaceManifest = {
  pulledAt: string
  includeDrafts: boolean
  documents: ManifestEntry[]
}

type PatchResult = {
  changed: boolean
  set: Record<string, JsonValue>
  unset: string[]
}

type PushStats = {
  examined: number
  unchanged: number
  patched: number
  conflicts: number
  missingRemote: number
  failures: number
}

const SNAPSHOT_DIR = 'sanity-content'
const CURRENT_DIR = 'current'
const BASE_DIR = 'base'
const MANIFEST_FILE = 'sync-manifest.json'
const IMMUTABLE_TOP_LEVEL_FIELDS = new Set(['_id', '_type', '_rev', '_createdAt', '_updatedAt'])

function findWorkspaceRoot(startDir: string): string {
  let current = path.resolve(startDir)
  while (true) {
    if (existsSync(path.join(current, 'pnpm-workspace.yaml'))) {
      return current
    }
    const parent = path.dirname(current)
    if (parent === current) return path.resolve(startDir)
    current = parent
  }
}

function resolveEditRoot(rawRoot: string | undefined, workspaceRoot: string): string {
  if (!rawRoot || rawRoot.trim().length === 0) {
    return path.join(workspaceRoot, 'sanity-edit-workspace')
  }
  const value = rawRoot.trim()
  return path.isAbsolute(value) ? value : path.resolve(workspaceRoot, value)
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
      (value.startsWith('"') && value.endsWith('"'))
      || (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1)
    }
    const current = env[key]
    if (current && current.trim().length > 0 && value.trim().length === 0) continue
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

function printUsage(defaultRoot: string) {
  console.log(`\nUsage:\n  pnpm content:push [-- [options]]\n\nOptions:\n  --root <path>        Local edit workspace root (default: ${defaultRoot})\n  --dry-run            Analyze only; print what would be patched\n`)
}

function parseArgs(argv: string[], defaultRoot: string): Args {
  let root = defaultRoot
  let dryRun = false

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i]
    const next = argv[i + 1]
    if (arg === '--') continue
    if (arg === '--help' || arg === '-h') {
      printUsage(defaultRoot)
      process.exit(0)
    }
    if (arg === '--dry-run') {
      dryRun = true
      continue
    }
    if (arg === '--root') {
      if (!next || next.startsWith('-')) throw new Error('Missing value for --root')
      root = next
      i += 1
      continue
    }
    throw new Error(`Unknown option: ${arg}`)
  }

  return {root, dryRun}
}

function isPlainObject(value: unknown): value is {[key: string]: unknown} {
  return Boolean(value && typeof value === 'object' && !Array.isArray(value))
}

function deepEqual(a: unknown, b: unknown): boolean {
  if (a === b) return true
  if (Array.isArray(a) && Array.isArray(b)) {
    if (a.length !== b.length) return false
    for (let i = 0; i < a.length; i += 1) {
      if (!deepEqual(a[i], b[i])) return false
    }
    return true
  }
  if (isPlainObject(a) && isPlainObject(b)) {
    const aKeys = Object.keys(a).sort()
    const bKeys = Object.keys(b).sort()
    if (aKeys.length !== bKeys.length) return false
    for (let i = 0; i < aKeys.length; i += 1) {
      if (aKeys[i] !== bKeys[i]) return false
    }
    for (const key of aKeys) {
      if (!deepEqual(a[key], b[key])) return false
    }
    return true
  }
  return false
}

function escapeJsonPathKey(key: string): string {
  if (/^[A-Za-z_][A-Za-z0-9_]*$/.test(key)) return key
  const escaped = key.replace(/\\/g, '\\\\').replace(/"/g, '\\"')
  return `["${escaped}"]`
}

function toJsonPath(segments: string[]): string {
  let out = ''
  for (const segment of segments) {
    const encoded = escapeJsonPathKey(segment)
    if (out.length === 0) {
      out = encoded
      continue
    }
    if (encoded.startsWith('[')) out += encoded
    else out += `.${encoded}`
  }
  return out
}

function normalizePatchValue(value: unknown): JsonValue {
  if (value === null || typeof value === 'boolean' || typeof value === 'number' || typeof value === 'string') {
    return value
  }
  if (Array.isArray(value)) {
    return value.map((entry) => normalizePatchValue(entry))
  }
  if (isPlainObject(value)) {
    const out: {[key: string]: JsonValue} = {}
    for (const [key, entry] of Object.entries(value)) {
      if (entry === undefined) continue
      out[key] = normalizePatchValue(entry)
    }
    return out
  }
  throw new Error(`Unsupported JSON value type in patch: ${String(value)}`)
}

function diffAtPath(
  baseValue: unknown,
  nextValue: unknown,
  pathSegments: string[],
  setAccumulator: Record<string, JsonValue>,
  unsetAccumulator: string[],
) {
  if (deepEqual(baseValue, nextValue)) return

  if (isPlainObject(baseValue) && isPlainObject(nextValue)) {
    const keys = new Set([...Object.keys(baseValue), ...Object.keys(nextValue)])
    for (const key of Array.from(keys).sort()) {
      diffAtPath(baseValue[key], nextValue[key], [...pathSegments, key], setAccumulator, unsetAccumulator)
    }
    return
  }

  const path = toJsonPath(pathSegments)
  if (!path) return

  if (nextValue === undefined) {
    unsetAccumulator.push(path)
    return
  }
  setAccumulator[path] = normalizePatchValue(nextValue)
}

function buildPatch(baseDoc: EditableDoc, nextDoc: EditableDoc): PatchResult {
  const set: Record<string, JsonValue> = {}
  const unset: string[] = []

  const keys = new Set([...Object.keys(baseDoc), ...Object.keys(nextDoc)])
  for (const key of Array.from(keys).sort()) {
    if (IMMUTABLE_TOP_LEVEL_FIELDS.has(key)) continue
    diffAtPath(baseDoc[key], nextDoc[key], [key], set, unset)
  }

  return {
    changed: Object.keys(set).length > 0 || unset.length > 0,
    set,
    unset: Array.from(new Set(unset)).sort(),
  }
}

async function parseJsonFile<T>(filePath: string): Promise<T> {
  const raw = await fs.readFile(filePath, 'utf8')
  return JSON.parse(raw) as T
}

function ensureSnapshotLayout(paths: {
  snapshotAbs: string
  currentAbs: string
  baseAbs: string
  manifestAbs: string
}) {
  if (!existsSync(paths.snapshotAbs)) throw new Error(`Missing snapshot directory: ${paths.snapshotAbs}`)
  if (!existsSync(paths.currentAbs)) throw new Error(`Missing current directory: ${paths.currentAbs}`)
  if (!existsSync(paths.baseAbs)) throw new Error(`Missing base directory: ${paths.baseAbs}`)
  if (!existsSync(paths.manifestAbs)) throw new Error(`Missing manifest: ${paths.manifestAbs}`)
}

async function main() {
  bootstrapEnv()
  if (process.env.SANITY_API_TOKEN) {
    process.env.SANITY_API_TOKEN = process.env.SANITY_API_TOKEN.trim()
  }
  if (process.env.SANITY_EDIT_WORKSPACE_ROOT) {
    process.env.SANITY_EDIT_WORKSPACE_ROOT = process.env.SANITY_EDIT_WORKSPACE_ROOT.trim()
  }

  const workspaceRoot = findWorkspaceRoot(process.cwd())
  const defaultRoot = resolveEditRoot(process.env.SANITY_EDIT_WORKSPACE_ROOT, workspaceRoot)
  const args = parseArgs(process.argv.slice(2), defaultRoot)
  const rootAbs = path.isAbsolute(args.root) ? args.root : path.resolve(workspaceRoot, args.root)
  const snapshotAbs = path.join(rootAbs, SNAPSHOT_DIR)
  const currentAbs = path.join(snapshotAbs, CURRENT_DIR)
  const baseAbs = path.join(snapshotAbs, BASE_DIR)
  const manifestAbs = path.join(snapshotAbs, MANIFEST_FILE)

  ensureSnapshotLayout({snapshotAbs, currentAbs, baseAbs, manifestAbs})

  if (!process.env.SANITY_API_TOKEN) {
    throw new Error('SANITY_API_TOKEN is required for content push')
  }

  const manifest = await parseJsonFile<WorkspaceManifest>(manifestAbs)
  if (!Array.isArray(manifest.documents) || manifest.documents.length === 0) {
    throw new Error(`No documents found in manifest: ${manifestAbs}`)
  }

  const client = getCliClient({
    apiVersion: '2025-02-19',
    token: process.env.SANITY_API_TOKEN,
    useCdn: false,
  })
  const rawClient = client.withConfig({perspective: 'raw'})

  const stats: PushStats = {
    examined: 0,
    unchanged: 0,
    patched: 0,
    conflicts: 0,
    missingRemote: 0,
    failures: 0,
  }

  for (const entry of manifest.documents) {
    stats.examined += 1
    const currentFile = path.join(currentAbs, entry.file)
    const baseFile = path.join(baseAbs, entry.file)
    if (!existsSync(currentFile) || !existsSync(baseFile)) {
      stats.failures += 1
      console.error(`[error][missing-file] id=${entry._id} file=${entry.file}`)
      continue
    }

    const [currentDoc, baseDoc] = await Promise.all([
      parseJsonFile<EditableDoc>(currentFile),
      parseJsonFile<EditableDoc>(baseFile),
    ])

    if (currentDoc._id !== entry._id || baseDoc._id !== entry._id) {
      stats.failures += 1
      console.error(`[error][id-mismatch] expected=${entry._id} file=${entry.file}`)
      continue
    }
    if (currentDoc._type !== entry._type || baseDoc._type !== entry._type) {
      stats.failures += 1
      console.error(`[error][type-mismatch] id=${entry._id} expectedType=${entry._type}`)
      continue
    }

    const patch = buildPatch(baseDoc, currentDoc)
    if (!patch.changed) {
      stats.unchanged += 1
      continue
    }

    const remoteDoc = await rawClient.fetch<{_id: string; _rev: string} | null>(
      '*[_id == $id][0]{_id, _rev}',
      {id: entry._id},
    )

    if (!remoteDoc) {
      stats.missingRemote += 1
      console.error(`[error][missing-remote] id=${entry._id}`)
      continue
    }

    if (remoteDoc._rev !== entry._rev) {
      stats.conflicts += 1
      console.error(
        `[conflict] id=${entry._id} baseRev=${entry._rev} remoteRev=${remoteDoc._rev} action=skipped`,
      )
      continue
    }

    if (args.dryRun) {
      console.log(
        `[dry-run][patch] id=${entry._id} set=${Object.keys(patch.set).length} unset=${patch.unset.length}`,
      )
      continue
    }

    try {
      let builder = client.patch(entry._id)
      if (Object.keys(patch.set).length > 0) {
        builder = builder.set(patch.set)
      }
      if (patch.unset.length > 0) {
        builder = builder.unset(patch.unset)
      }
      await builder.commit({ifRevisionId: entry._rev, autoGenerateArrayKeys: false})
      stats.patched += 1
      console.log(
        `[patched] id=${entry._id} set=${Object.keys(patch.set).length} unset=${patch.unset.length}`,
      )
    } catch (error) {
      stats.failures += 1
      console.error(`[error][patch-failed] id=${entry._id}`, error)
    }
  }

  console.log(
    `[summary] examined=${stats.examined} unchanged=${stats.unchanged} patched=${stats.patched} conflicts=${stats.conflicts} missingRemote=${stats.missingRemote} failures=${stats.failures} dryRun=${args.dryRun}`,
  )
  if (stats.conflicts > 0) {
    console.log('[action] Re-run content pull, reapply edits, then push again for conflicted docs.')
  }
}

main().catch((error) => {
  console.error('[fatal]', error)
  process.exitCode = 1
})
