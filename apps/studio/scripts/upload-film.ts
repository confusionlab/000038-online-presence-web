/**
 * Upload a full-length film to Mux and place it in a project/experiment body
 * as a `filmVideo` block.
 *
 * If the body already contains a `videoEmbed` block (e.g. an old Vimeo link),
 * the first one is replaced in place (same position and _key). Otherwise the
 * film block is prepended to the body.
 *
 * Usage:
 *   pnpm upload:film -- --slug <slug> --file <path> [--doc-type project|experiment] [--dry-run]
 */
import path from 'node:path'
import {createReadStream, existsSync, readFileSync, statSync} from 'node:fs'
import {Readable} from 'node:stream'
import Mux from '@mux/mux-node'
import {getCliClient} from 'sanity/cli'

type Args = {
  slug: string
  file: string
  docType: 'project' | 'experiment'
  dryRun: boolean
}

type BodyBlock = {_key: string; _type: string; [key: string]: unknown}

type TargetDoc = {_id: string; _rev: string; body?: BodyBlock[]}

const VIDEO_MIME_BY_EXT: Record<string, string> = {
  '.mp4': 'video/mp4',
  '.mov': 'video/quicktime',
  '.m4v': 'video/mp4',
  '.webm': 'video/webm',
  '.mkv': 'video/x-matroska',
}

function loadEnvFile(filePath: string) {
  if (!existsSync(filePath)) return
  for (const rawLine of readFileSync(filePath, 'utf8').split(/\r?\n/)) {
    const line = rawLine.trim()
    if (!line || line.startsWith('#')) continue
    const eq = line.indexOf('=')
    if (eq <= 0) continue
    const key = line.slice(0, eq).trim()
    let value = line.slice(eq + 1).trim()
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1)
    }
    const current = process.env[key]
    if (current === undefined || current.trim().length === 0) process.env[key] = value
  }
}

for (const candidate of ['.env.local', '.env', '../../.env.local', '../../.env']) {
  loadEnvFile(path.resolve(process.cwd(), candidate))
}

function parseArgs(argv: string[]): Args {
  const args: Partial<Args> = {docType: 'project', dryRun: false}
  for (let i = 0; i < argv.length; i += 1) {
    const flag = argv[i]
    if (flag === '--') continue
    if (flag === '--dry-run') args.dryRun = true
    else if (flag === '--slug') args.slug = argv[++i]
    else if (flag === '--file') args.file = argv[++i]
    else if (flag === '--doc-type') {
      const value = argv[++i]
      if (value !== 'project' && value !== 'experiment') throw new Error(`Invalid --doc-type: ${value}`)
      args.docType = value
    } else throw new Error(`Unknown argument: ${flag}`)
  }
  if (!args.slug || !args.file) {
    throw new Error('Usage: --slug <slug> --file <path> [--doc-type project|experiment] [--dry-run]')
  }
  return args as Args
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

function createKey(): string {
  return Math.random().toString(36).slice(2, 14)
}

const client = getCliClient({
  apiVersion: '2025-02-19',
  token: process.env.SANITY_API_TOKEN?.trim(),
  useCdn: false,
}).withConfig({perspective: 'raw'})

async function uploadToMux(mux: Mux, filePath: string) {
  const size = statSync(filePath).size
  const contentType = VIDEO_MIME_BY_EXT[path.extname(filePath).toLowerCase()] ?? 'application/octet-stream'

  const directUpload = await mux.video.uploads.create({
    cors_origin: '*',
    new_asset_settings: {
      playback_policies: ['public'],
      max_resolution_tier: '1080p',
      video_quality: 'plus',
      static_renditions: [{resolution: 'highest'}],
    },
  })

  console.log(`Uploading ${(size / 1e6).toFixed(1)}MB to Mux...`)
  const response = await fetch(directUpload.url, {
    method: 'PUT',
    headers: {'Content-Type': contentType, 'Content-Length': String(size)},
    body: Readable.toWeb(createReadStream(filePath)) as ReadableStream,
    duplex: 'half',
  } as RequestInit)
  if (!response.ok) throw new Error(`Mux direct upload failed (${response.status})`)

  let upload = await mux.video.uploads.retrieve(directUpload.id)
  for (let i = 0; i < 120 && !upload.asset_id; i += 1) {
    if (['errored', 'cancelled', 'timed_out'].includes(upload.status)) {
      throw new Error(`Mux upload failed with status ${upload.status}`)
    }
    await sleep(2500)
    upload = await mux.video.uploads.retrieve(directUpload.id)
  }
  if (!upload.asset_id) throw new Error('Timed out waiting for Mux asset creation')

  // Wait until the asset is ready so duration/aspect ratio are populated.
  let asset = await mux.video.assets.retrieve(upload.asset_id)
  for (let i = 0; i < 360 && asset.status === 'preparing'; i += 1) {
    await sleep(5000)
    asset = await mux.video.assets.retrieve(upload.asset_id)
  }
  if (asset.status !== 'ready') throw new Error(`Mux asset ${asset.id} ended with status ${asset.status}`)

  let playbackId = asset.playback_ids?.find((entry) => entry.policy === 'public')?.id
  if (!playbackId) {
    playbackId = (await mux.video.assets.createPlaybackId(asset.id, {policy: 'public'})).id
  }
  return {asset, playbackId}
}

async function main() {
  const args = parseArgs(process.argv.slice(2))
  const filePath = path.resolve(args.file)
  if (!existsSync(filePath)) throw new Error(`File not found: ${filePath}`)

  const docs = await client.fetch<TargetDoc[]>(
    '*[_type == $type && slug.current == $slug]{_id, _rev, body}',
    {type: args.docType, slug: args.slug},
  )
  if (docs.length === 0) throw new Error(`No ${args.docType} found with slug "${args.slug}"`)

  for (const doc of docs) {
    const embed = doc.body?.find((block) => block._type === 'videoEmbed')
    const action = embed ? `replace videoEmbed ${embed._key} (${String(embed.url ?? '')})` : 'prepend film block'
    console.log(`${doc._id}: ${action}`)
  }
  if (args.dryRun) {
    console.log(`[dry-run] Would upload ${filePath}`)
    return
  }

  const tokenId = process.env.MUX_TOKEN_ID?.trim()
  const tokenSecret = process.env.MUX_TOKEN_SECRET?.trim()
  if (!tokenId || !tokenSecret) throw new Error('MUX_TOKEN_ID and MUX_TOKEN_SECRET are required')
  const mux = new Mux({tokenId, tokenSecret})

  const {asset, playbackId} = await uploadToMux(mux, filePath)
  const muxDocId = `mux.videoAsset.film-${args.docType}-${args.slug}`

  await client.createOrReplace({
    _id: muxDocId,
    _type: 'mux.videoAsset',
    status: asset.status,
    assetId: asset.id,
    playbackId,
    filename: path.basename(filePath),
    thumbTime: 0,
    data: {
      id: asset.id,
      status: asset.status,
      created_at: asset.created_at,
      resolution_tier: asset.resolution_tier,
      max_resolution_tier: asset.max_resolution_tier,
      max_stored_frame_rate: asset.max_stored_frame_rate,
      aspect_ratio: asset.aspect_ratio,
      duration: asset.duration,
      playback_ids: asset.playback_ids,
      static_renditions: asset.static_renditions,
      tracks: asset.tracks,
      video_quality: asset.video_quality,
    },
  })
  console.log(`Mux asset ${asset.id} ready (playback ${playbackId}, ${asset.duration?.toFixed(1)}s, ${asset.aspect_ratio})`)

  for (const doc of docs) {
    const body = doc.body ?? []
    const embed = body.find((block) => block._type === 'videoEmbed')
    const filmBlock: BodyBlock = {
      _key: embed?._key ?? createKey(),
      _type: 'filmVideo',
      video: {_type: 'mux.video', asset: {_type: 'reference', _ref: muxDocId}},
      posterTime: 0,
      ...(typeof embed?.caption === 'string' && embed.caption.trim() ? {caption: embed.caption} : {}),
    }
    const nextBody = embed
      ? body.map((block) => (block._key === embed._key ? filmBlock : block))
      : [filmBlock, ...body]

    await client.patch(doc._id).ifRevisionId(doc._rev).set({body: nextBody}).commit()
    console.log(`Updated ${doc._id}`)
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error)
  process.exitCode = 1
})
