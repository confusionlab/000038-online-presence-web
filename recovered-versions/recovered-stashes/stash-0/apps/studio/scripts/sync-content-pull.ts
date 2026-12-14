import path from 'node:path'
import {promises as fs} from 'node:fs'
import {existsSync, readFileSync} from 'node:fs'
import {getCliClient} from 'sanity/cli'

type ContentType = 'project' | 'experiment'

type Args = {
  root: string
  includeDrafts: boolean
}

type SanityDoc = {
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
  dataset: string | null
  projectId: string | null
  includeDrafts: boolean
  documentTypes: ContentType[]
  documents: ManifestEntry[]
}

const DOCUMENT_TYPES: ContentType[] = ['project', 'experiment']
const SNAPSHOT_DIR = 'sanity-content'
const CURRENT_DIR = 'current'
const BASE_DIR = 'base'
const MANIFEST_FILE = 'sync-manifest.json'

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
  console.log(`\nUsage:\n  pnpm content:pull [-- [options]]\n\nOptions:\n  --root <path>        Local edit workspace root (default: ${defaultRoot})\n  --no-drafts          Exclude draft documents (default includes drafts)\n`)
}

function parseArgs(argv: string[], defaultRoot: string): Args {
  let root = defaultRoot
  let includeDrafts = true

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i]
    const next = argv[i + 1]
    if (arg === '--') continue
    if (arg === '--help' || arg === '-h') {
      printUsage(defaultRoot)
      process.exit(0)
    }
    if (arg === '--no-drafts') {
      includeDrafts = false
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

  return {root, includeDrafts}
}

function encodeIdForFilename(input: string): string {
  return encodeURIComponent(input)
}

function stableSortDocs(docs: SanityDoc[]): SanityDoc[] {
  return [...docs].sort((a, b) => {
    if (a._type !== b._type) return a._type.localeCompare(b._type)
    return a._id.localeCompare(b._id)
  })
}

async function resetDir(dirPath: string) {
  await fs.rm(dirPath, {recursive: true, force: true})
  await fs.mkdir(dirPath, {recursive: true})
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

  const client = getCliClient({
    apiVersion: '2025-02-19',
    token: process.env.SANITY_API_TOKEN,
    useCdn: false,
  })
  const fetchClient = args.includeDrafts ? client.withConfig({perspective: 'raw'}) : client

  const docs = await fetchClient.fetch<SanityDoc[]>(
    '*[_type in $types] | order(_type asc, _id asc)',
    {types: DOCUMENT_TYPES},
  )

  const sortedDocs = stableSortDocs(docs)
  await fs.mkdir(snapshotAbs, {recursive: true})
  await resetDir(currentAbs)
  await resetDir(baseAbs)

  const manifestEntries: ManifestEntry[] = []
  for (const doc of sortedDocs) {
    const encodedId = encodeIdForFilename(doc._id)
    const relativeFile = path.join(doc._type, `${encodedId}.json`)
    const currentDocFile = path.join(currentAbs, relativeFile)
    const baseDocFile = path.join(baseAbs, relativeFile)
    await fs.mkdir(path.dirname(currentDocFile), {recursive: true})
    await fs.mkdir(path.dirname(baseDocFile), {recursive: true})

    const pretty = `${JSON.stringify(doc, null, 2)}\n`
    await fs.writeFile(currentDocFile, pretty, 'utf8')
    await fs.writeFile(baseDocFile, pretty, 'utf8')

    manifestEntries.push({
      _id: doc._id,
      _type: doc._type,
      _rev: doc._rev ?? '',
      file: relativeFile,
    })
  }

  const manifest: WorkspaceManifest = {
    pulledAt: new Date().toISOString(),
    dataset: process.env.SANITY_STUDIO_DATASET ?? process.env.NEXT_PUBLIC_SANITY_DATASET ?? null,
    projectId:
      process.env.SANITY_STUDIO_PROJECT_ID ?? process.env.NEXT_PUBLIC_SANITY_PROJECT_ID ?? null,
    includeDrafts: args.includeDrafts,
    documentTypes: DOCUMENT_TYPES,
    documents: manifestEntries,
  }
  await fs.writeFile(manifestAbs, `${JSON.stringify(manifest, null, 2)}\n`, 'utf8')

  console.log(
    `[done] content pull complete docs=${sortedDocs.length} root=${rootAbs} snapshot=${snapshotAbs} includeDrafts=${args.includeDrafts}`,
  )
}

main().catch((error) => {
  console.error('[fatal]', error)
  process.exitCode = 1
})
