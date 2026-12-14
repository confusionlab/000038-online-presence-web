import path from 'node:path'
import {promises as fs} from 'node:fs'
import {existsSync, readFileSync} from 'node:fs'
import {getCliClient} from 'sanity/cli'

type EntityType = 'project' | 'experiment'

type Args = {
  root: string
  dryRun: boolean
}

type SanityDoc = {
  _id: string
  _type: EntityType
  slug: string | null
  title?: string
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
  console.log(`\nUsage:\n  pnpm populate-folders [-- [options]]\n\nOptions:\n  --root <path>  Root media folder (default: ${defaultRoot})\n  --dry-run      Analyze only, do not create folders\n`)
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
      if (!next || next.startsWith('-')) {
        throw new Error('Missing value for --root')
      }
      root = next
      i += 1
      continue
    }

    throw new Error(`Unknown option: ${arg}`)
  }

  return {root, dryRun}
}

function isSlugToken(value: string): boolean {
  return /^[a-z0-9-]+$/.test(value)
}

async function main() {
  bootstrapEnv()

  if (process.env.SANITY_API_TOKEN) {
    process.env.SANITY_API_TOKEN = process.env.SANITY_API_TOKEN.trim()
  }
  if (process.env.MEDIA_INGEST_ROOT) {
    process.env.MEDIA_INGEST_ROOT = process.env.MEDIA_INGEST_ROOT.trim()
  }

  const defaultRoot = process.env.MEDIA_INGEST_ROOT || './media'
  const args = parseArgs(process.argv.slice(2), defaultRoot)

  if (!process.env.SANITY_API_TOKEN) {
    throw new Error('SANITY_API_TOKEN is required so drafts can be queried')
  }
  const rootAbs = path.resolve(args.root)
  const projectsAbs = path.join(rootAbs, 'projects')
  const experimentsAbs = path.join(rootAbs, 'experiments')

  const client = getCliClient({
    apiVersion: '2025-02-19',
    token: process.env.SANITY_API_TOKEN,
    useCdn: false,
  })
  const rawClient = client.withConfig({perspective: 'raw'})

  const docs = await rawClient.fetch<SanityDoc[]>(
    '*[_type in ["project", "experiment"]]{_id, _type, title, "slug": slug.current}',
  )

  const targets = new Set<string>()
  let duplicateDocs = 0
  let missingSlugDocs = 0
  let invalidSlugDocs = 0

  for (const doc of docs) {
    const slug = (doc.slug || '').trim()
    if (!slug) {
      missingSlugDocs += 1
      console.log(
        `[skip][missing-slug] id=${doc._id} type=${doc._type} title=${(doc.title || '-').trim() || '-'}`,
      )
      continue
    }
    if (!isSlugToken(slug)) {
      invalidSlugDocs += 1
      console.log(`[skip][invalid-slug] id=${doc._id} type=${doc._type} slug=${slug || '-'}`)
      continue
    }

    const key = `${doc._type}:${slug}`
    if (targets.has(key)) {
      duplicateDocs += 1
      continue
    }
    targets.add(key)
  }

  if (!args.dryRun) {
    await fs.mkdir(projectsAbs, {recursive: true})
    await fs.mkdir(experimentsAbs, {recursive: true})
  }

  let createdEntityFolders = 0
  let createdArchiveFolders = 0
  let existingEntityFolders = 0
  let existingArchiveFolders = 0

  for (const target of Array.from(targets).sort()) {
    const [type, slug] = target.split(':') as [EntityType, string]
    const containerAbs = type === 'project' ? projectsAbs : experimentsAbs
    const entityAbs = path.join(containerAbs, slug)
    const archiveAbs = path.join(entityAbs, 'archive')

    const hasEntity = existsSync(entityAbs)
    if (!hasEntity) {
      createdEntityFolders += 1
      if (!args.dryRun) {
        await fs.mkdir(entityAbs, {recursive: true})
      }
      console.log(`[add][entity] ${type}:${slug} -> ${entityAbs}`)
    } else {
      existingEntityFolders += 1
    }

    const hasArchive = existsSync(archiveAbs)
    if (!hasArchive) {
      createdArchiveFolders += 1
      if (!args.dryRun) {
        await fs.mkdir(archiveAbs, {recursive: true})
      }
      console.log(`[add][archive] ${type}:${slug} -> ${archiveAbs}`)
    } else {
      existingArchiveFolders += 1
    }
  }

  console.log(
    `[done] populate-folders root=${rootAbs} docs=${docs.length} targets=${targets.size} `
      + `createdEntity=${createdEntityFolders} createdArchive=${createdArchiveFolders} `
      + `existingEntity=${existingEntityFolders} existingArchive=${existingArchiveFolders} `
      + `duplicateDocs=${duplicateDocs} missingSlugDocs=${missingSlugDocs} `
      + `invalidSlugDocs=${invalidSlugDocs} dryRun=${args.dryRun}`,
  )
}

main().catch((error) => {
  console.error(`[error] ${(error as Error).message}`)
  process.exit(1)
})
