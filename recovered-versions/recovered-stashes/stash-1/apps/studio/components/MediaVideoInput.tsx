import {useEffect, useRef} from 'react'
import {FileInputProps, PatchEvent, set, unset, useClient} from 'sanity'

type SanityRef = {
  _ref?: string
}

type VideoValue = {
  asset?: SanityRef
  poster?: {
    asset?: SanityRef
  }
}

type ImageAssetMatch = {
  _id: string
}

type VideoAssetInfo = {
  originalFilename?: string
}

const API_VERSION = '2025-02-19'
const MATCH_RETRY_ATTEMPTS = 10
const MATCH_RETRY_DELAY_MS = 1200

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

function normalizePosterNameFromVideo(videoFilename?: string): string | null {
  if (!videoFilename) return null
  const lower = videoFilename.trim().toLowerCase()
  if (!lower.endsWith('.webm')) return null
  const stem = lower.slice(0, -'.webm'.length)
  if (!stem) return null
  return `${stem}_poster.webp`
}

export function MediaVideoInput(props: FileInputProps) {
  const {value, onChange, renderDefault} = props
  const client = useClient({apiVersion: API_VERSION})
  const inflightRef = useRef<string | null>(null)

  useEffect(() => {
    const currentValue = (value || {}) as VideoValue
    const videoAssetRef = currentValue.asset?._ref
    const posterAssetRef = currentValue.poster?.asset?._ref

    if (!videoAssetRef || posterAssetRef) {
      inflightRef.current = null
      return
    }

    if (inflightRef.current === videoAssetRef) return

    let isCancelled = false
    inflightRef.current = videoAssetRef

    const run = async () => {
      for (let attempt = 0; attempt < MATCH_RETRY_ATTEMPTS; attempt += 1) {
        if (isCancelled) return

        const videoAsset = await client.fetch<VideoAssetInfo | null>(
          '*[_type == "sanity.fileAsset" && _id == $id][0]{originalFilename}',
          {id: videoAssetRef},
        )

        const expectedPoster = normalizePosterNameFromVideo(videoAsset?.originalFilename)
        if (!expectedPoster) {
          if (attempt < MATCH_RETRY_ATTEMPTS - 1) {
            await sleep(MATCH_RETRY_DELAY_MS)
            continue
          }
          return
        }

        const posterMatches = await client.fetch<ImageAssetMatch[]>(
          '*[_type == "sanity.imageAsset" && lower(originalFilename) == $filename]{_id}',
          {filename: expectedPoster},
        )

        if (isCancelled) return

        if (posterMatches.length > 1) return

        if (posterMatches.length === 1) {
          onChange(
            PatchEvent.from([
              set(
                {
                  _type: 'image',
                  asset: {
                    _type: 'reference',
                    _ref: posterMatches[0]._id,
                  },
                },
                ['poster'],
              ),
              unset(['needsAccessibilityReview']),
            ]),
          )
          return
        }

        if (attempt < MATCH_RETRY_ATTEMPTS - 1) {
          await sleep(MATCH_RETRY_DELAY_MS)
        }
      }

      inflightRef.current = null
    }

    run()
      .catch(() => {
        // No-op: bulk script still provides a deterministic fallback path.
      })
      .finally(() => {
        if (!isCancelled && inflightRef.current === videoAssetRef) {
          inflightRef.current = null
        }
      })

    return () => {
      isCancelled = true
      if (inflightRef.current === videoAssetRef) {
        inflightRef.current = null
      }
    }
  }, [client, onChange, value])

  return renderDefault(props)
}
