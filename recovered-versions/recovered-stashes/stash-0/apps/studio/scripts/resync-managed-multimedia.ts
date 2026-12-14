import {getCliClient} from 'sanity/cli'
import path from 'node:path'
import {existsSync, readFileSync} from 'node:fs'

import {
  appendMissingItems,
  ensureTitleWithFolderKey,
  fetchManagedCandidatesForEntity,
  groupCandidatesByFolderKey,
  sanitizeSlugToken,
} from '../components/mediaSync'

type SupportedDocType = 'project' | 'experiment'
type EntityCode = 'pr' | 'ex'

type PortableLike = Record<string, unknown>

type SyncDoc = {
  _id: string
  _type: SupportedDocType
  slug?: {
    current?: string
  }
  body?: PortableLike[]
}

type Target = {
  docType: SupportedDocType
  entityCode: EntityCode
}

const API_VERSION = '2025-02-19'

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

function createKey(): string {
  return Math.random().toString(36).slice(2, 14)
}

function parseDocTypeFlag(argv: string[]): 'project' | 'experiment' | 'all' {
  const explicitType = (() => {
    const index = argv.findIndex((arg) => arg === '--doc-type')
    if (index < 0) return null
    return argv[index + 1] ?? null
  })()

  if (!explicitType) return 'experiment'
  if (explicitType === 'project' || explicitType === 'experiment' || explicitType === 'all') {
    return explicitType
  }

  throw new Error(`Invalid --doc-type value: ${explicitType}`)
}

function getTargets(value: 'project' | 'experiment' | 'all'): Target[] {
  if (value === 'all') {
    return [
      {docType: 'project', entityCode: 'pr'},
      {docType: 'experiment', entityCode: 'ex'},
    ]
  }

  if (value === 'project') {
    return [{docType: 'project', entityCode: 'pr'}]
  }

  return [{docType: 'experiment', entityCode: 'ex'}]
}

function isDryRun(argv: string[]): boolean {
  return argv.includes('--dry-run')
}

function printUsage() {
  console.log(`
Usage:
  pnpm --filter studio resync:managed-media -- --doc-type experiment

Options:
  --doc-type <project|experiment|all>   Target documents to sync (default: experiment)
  --dry-run                             Print planned changes without writing
`)
}

async function main() {
  bootstrapEnv()
  if (process.env.SANITY_API_TOKEN) {
    process.env.SANITY_API_TOKEN = process.env.SANITY_API_TOKEN.trim()
  }

  const argv = process.argv.slice(2)
  if (argv.includes('--help') || argv.includes('-h')) {
    printUsage()
    process.exit(0)
  }

  const docType = parseDocTypeFlag(argv)
  const targets = getTargets(docType)
  const dryRun = isDryRun(argv)

  const client = getCliClient({
    apiVersion: API_VERSION,
    token: process.env.SANITY_API_TOKEN,
    useCdn: false,
  })
  const rawClient = client.withConfig({perspective: 'raw'})

  let docsScanned = 0
  let docsChanged = 0
  let componentsCreated = 0
  let componentsUpdated = 0
  let mediaItemsAdded = 0
  let docsWithNoManagedMedia = 0
  let docsWithoutSlug = 0

  for (const target of targets) {
    const docs = await rawClient.fetch<SyncDoc[]>(
      '*[_type == $docType]{_id, _type, slug, body}',
      {docType: target.docType},
    )

    for (const doc of docs) {
      docsScanned += 1

      const rawSlug = typeof doc.slug?.current === 'string' ? doc.slug.current : ''
      const slugToken = sanitizeSlugToken(rawSlug)
      if (!slugToken) {
        docsWithoutSlug += 1
        continue
      }

      const candidates = await fetchManagedCandidatesForEntity(
        client as Parameters<typeof fetchManagedCandidatesForEntity>[0],
        target.entityCode,
        slugToken,
      )
      const byFolder = groupCandidatesByFolderKey(candidates)
      if (byFolder.size === 0) {
        docsWithNoManagedMedia += 1
        continue
      }

      const body = Array.isArray(doc.body) ? ([...doc.body] as PortableLike[]) : []

      const indexByFolderKey = new Map<string, number>()
      body.forEach((entry, index) => {
        const key = typeof entry?.sourceFolderKey === 'string' ? entry.sourceFolderKey.trim() : ''
        if (!key) return
        if (entry._type !== 'multimediaComponent') return
        if (!indexByFolderKey.has(key)) indexByFolderKey.set(key, index)
      })

      let changed = false
      let perDocCreated = 0
      let perDocUpdated = 0
      let perDocAddedItems = 0

      const sortedFolderEntries = [...byFolder.entries()].sort((a, b) => a[0].localeCompare(b[0]))

      for (const [folderKey, folderCandidates] of sortedFolderEntries) {
        const existingIndex = indexByFolderKey.get(folderKey)

        if (existingIndex === undefined) {
          const newItems = appendMissingItems([], folderCandidates)
          body.push({
            _key: createKey(),
            _type: 'multimediaComponent',
            layout: 'grid',
            columns: 3,
            title: folderKey,
            sourceFolderKey: folderKey,
            items: newItems,
          })
          perDocCreated += 1
          perDocAddedItems += newItems.length
          changed = true
          continue
        }

        const current = body[existingIndex]
        if (!current || typeof current !== 'object') continue

        const existingItems = Array.isArray(current.items) ? current.items : []
        const nextItems = appendMissingItems(existingItems, folderCandidates)
        const nextTitle = ensureTitleWithFolderKey(current.title, folderKey)
        const added = nextItems.length - existingItems.length

        body[existingIndex] = {
          ...current,
          sourceFolderKey: folderKey,
          title: nextTitle,
          items: nextItems,
        }

        perDocUpdated += 1
        perDocAddedItems += Math.max(added, 0)
        if (added > 0 || current.sourceFolderKey !== folderKey || current.title !== nextTitle) {
          changed = true
        }
      }

      if (!changed) continue

      docsChanged += 1
      componentsCreated += perDocCreated
      componentsUpdated += perDocUpdated
      mediaItemsAdded += perDocAddedItems

      if (dryRun) {
        console.log(
          `[dry-run] id=${doc._id} type=${doc._type} created=${perDocCreated} updated=${perDocUpdated} addedItems=${perDocAddedItems}`,
        )
        continue
      }

      await client.patch(doc._id).set({body}).commit({autoGenerateArrayKeys: false})
      console.log(
        `[patched] id=${doc._id} type=${doc._type} created=${perDocCreated} updated=${perDocUpdated} addedItems=${perDocAddedItems}`,
      )
    }
  }

  console.log(
    `[summary] docType=${docType} dryRun=${dryRun} docsScanned=${docsScanned} docsChanged=${docsChanged} componentsCreated=${componentsCreated} componentsUpdated=${componentsUpdated} mediaItemsAdded=${mediaItemsAdded} docsWithoutSlug=${docsWithoutSlug} docsWithNoManagedMedia=${docsWithNoManagedMedia}`,
  )
}

main().catch((error) => {
  console.error('[fatal]', error)
  process.exitCode = 1
})
