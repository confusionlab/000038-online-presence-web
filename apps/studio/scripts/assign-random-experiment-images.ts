import {readdir, stat} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'
import path from 'node:path'

import {getCliClient} from 'sanity/cli'

type ExperimentDoc = {
  _id: string
  name?: string
}

type ImageAssetDoc = {
  _id: string
  originalFilename?: string
  mimeType?: string
}

const isWriteMode = process.argv.includes('--write')
const isDryRunFlag = process.argv.includes('--dry-run')
const dryRun = !isWriteMode || isDryRunFlag

const scriptDir = path.dirname(fileURLToPath(import.meta.url))
const workspaceRoot = path.resolve(scriptDir, '..', '..', '..')
const mockImagesDir = path.join(workspaceRoot, 'apps', 'web', 'public', 'images', 'mock')

const token = process.env.SANITY_API_TOKEN || undefined

const client = getCliClient({
  apiVersion: '2025-02-19',
  token,
  useCdn: false,
})

function isImageFilename(filename: string): boolean {
  return /\.(png|jpe?g|webp|gif|avif)$/i.test(filename)
}

async function listMockImagePaths(): Promise<string[]> {
  const entries = await readdir(mockImagesDir)
  const files = entries.filter((entry) => isImageFilename(entry))
  const paths = files.map((file) => path.join(mockImagesDir, file))

  const existingFiles: string[] = []
  for (const filePath of paths) {
    const fileStat = await stat(filePath)
    if (fileStat.isFile()) existingFiles.push(filePath)
  }

  return existingFiles
}

function pickRandom<T>(items: T[]): T {
  const index = Math.floor(Math.random() * items.length)
  return items[index] as T
}

async function resolveMockImageAssetIds(imagePaths: string[]): Promise<string[]> {
  const targetFilenames = new Set(imagePaths.map((filePath) => path.basename(filePath)))

  const existingAssets = await client.fetch<ImageAssetDoc[]>(
    `*[
      _type == "sanity.imageAsset"
      && defined(originalFilename)
      && originalFilename in $filenames
    ]{
      _id,
      originalFilename,
      mimeType
    }`,
    {filenames: Array.from(targetFilenames)},
  )

  const assetIdsByFilename = new Map<string, string[]>()
  for (const asset of existingAssets) {
    if (!asset.originalFilename || !asset._id) continue
    if (typeof asset.mimeType === 'string' && !asset.mimeType.startsWith('image/')) continue
    const key = asset.originalFilename
    const list = assetIdsByFilename.get(key) || []
    list.push(asset._id)
    assetIdsByFilename.set(key, list)
  }

  return imagePaths
    .map((imagePath) => {
      const filename = path.basename(imagePath)
      return assetIdsByFilename.get(filename)?.[0] || null
    })
    .filter((id): id is string => Boolean(id))
}

async function main() {
  const imagePaths = await listMockImagePaths()
  if (imagePaths.length === 0) {
    throw new Error(`No image files found in ${mockImagesDir}`)
  }

  const experiments = await client.fetch<ExperimentDoc[]>(
    `*[_type == "experiment" && defined(slug.current)]{_id, name}`,
  )
  if (experiments.length === 0) {
    throw new Error('No experiment documents found')
  }

  const assetIds = await resolveMockImageAssetIds(imagePaths)
  if (assetIds.length === 0) {
    throw new Error(
      'No matching Sanity image assets found for files in apps/web/public/images/mock',
    )
  }

  const missingCount = imagePaths.length - assetIds.length

  console.log(
    `[start] assign-random-experiment-images mode=${dryRun ? 'dry-run' : 'write'} experiments=${experiments.length} assets=${assetIds.length} missingLocalMatches=${missingCount}`,
  )

  let patched = 0
  for (const experiment of experiments) {
    const randomAssetId = pickRandom(assetIds)
    patched += 1

    if (dryRun) continue

    await client
      .patch(experiment._id)
      .set({
        image: {
          _type: 'file',
          asset: {
            _type: 'reference',
            _ref: randomAssetId,
          },
        },
      })
      .commit()
  }

  console.log(`[summary] patched=${patched} mockAssetsUsed=${assetIds.length}`)
}

main().catch((error) => {
  console.error('[fatal]', error)
  process.exitCode = 1
})
