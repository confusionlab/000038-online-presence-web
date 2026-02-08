import {useEffect, useRef} from 'react'
import {ObjectInputProps, PatchEvent, set, useClient} from 'sanity'

type AssetRef = {
  _ref?: string
  _type?: string
}

type MediaImageValue = {
  _key?: string
  _type: 'mediaImage'
  alt?: string
  caption?: string
  asset?: AssetRef
}

type MediaVideoValue = {
  _key?: string
  _type: 'mediaVideo'
  asset?: AssetRef
  poster?: {
    _type?: string
    asset?: AssetRef
  }
  needsAccessibilityReview?: boolean
}

type MediaItemValue = MediaImageValue | MediaVideoValue

type MultimediaValue = {
  items?: MediaItemValue[]
}

type AssetInfo = {
  _id: string
  originalFilename?: string
}

type VideoCandidate = {
  index: number
  expectedPosterName: string
}

const API_VERSION = '2025-02-19'

function asLower(value: string): string {
  return value.trim().toLowerCase()
}

function hasText(value: string | undefined): boolean {
  return typeof value === 'string' && value.trim().length > 0
}

function normalizePosterNameFromVideo(videoFilename?: string): string | null {
  if (!videoFilename) return null
  const lower = asLower(videoFilename)
  if (!lower.endsWith('.webm')) return null
  const stem = lower.slice(0, -'.webm'.length)
  if (!stem) return null
  return `${stem}_poster.webp`
}

export function MultimediaComponentInput(props: ObjectInputProps) {
  const {value, onChange, renderDefault} = props
  const client = useClient({apiVersion: API_VERSION})
  const lastAppliedItemsSignatureRef = useRef<string | null>(null)

  const getItemsSignature = (items: MediaItemValue[]) => {
    return JSON.stringify(
      items,
      (key, val) => {
        if (val === undefined) return null
        if (key === '_rev' || key === '_updatedAt' || key === '_createdAt') return undefined
        return val
      },
      0,
    )
  }

  useEffect(() => {
    const current = (value || {}) as MultimediaValue
    const items = Array.isArray(current.items) ? current.items : []
    if (items.length < 2) return

    const run = async () => {
      const assetRefs = new Set<string>()

      for (const item of items) {
        if (item._type === 'mediaImage' && item.asset?._ref) {
          assetRefs.add(item.asset._ref)
          continue
        }

        if (item._type === 'mediaVideo') {
          if (item.asset?._ref) assetRefs.add(item.asset._ref)
          if (item.poster?.asset?._ref) assetRefs.add(item.poster.asset._ref)
        }
      }

      if (assetRefs.size === 0) return

      const assets = await client.fetch<AssetInfo[]>(
        '*[_id in $ids && (_type == "sanity.fileAsset" || _type == "sanity.imageAsset")]{_id, originalFilename}',
        {ids: [...assetRefs]},
      )

      const filenameById = new Map<string, string>()
      for (const asset of assets) {
        if (!asset.originalFilename) continue
        filenameById.set(asset._id, asLower(asset.originalFilename))
      }

      const videos: VideoCandidate[] = []
      items.forEach((item, index) => {
        if (item._type !== 'mediaVideo' || !item.asset?._ref) return
        const videoFilename = filenameById.get(item.asset._ref)
        const expectedPosterName = normalizePosterNameFromVideo(videoFilename)
        if (!expectedPosterName) return
        videos.push({index, expectedPosterName})
      })

      if (videos.length === 0) return

      const videoIndexesByExpectedPoster = new Map<string, number[]>()
      for (const video of videos) {
        const entry = videoIndexesByExpectedPoster.get(video.expectedPosterName) || []
        entry.push(video.index)
        videoIndexesByExpectedPoster.set(video.expectedPosterName, entry)
      }

      const nextItems = [...items]
      const removeItemIndexes = new Set<number>()
      let changed = false

      items.forEach((item, index) => {
        if (item._type !== 'mediaImage' || !item.asset?._ref) return

        const imageFilename = filenameById.get(item.asset._ref)
        if (!imageFilename || !imageFilename.endsWith('_poster.webp')) return

        const candidateVideos = videoIndexesByExpectedPoster.get(imageFilename) || []
        if (candidateVideos.length !== 1) return

        const videoIndex = candidateVideos[0]
        const videoItem = nextItems[videoIndex]
        if (!videoItem || videoItem._type !== 'mediaVideo') return

        const existingPosterRef = videoItem.poster?.asset?._ref
        if (existingPosterRef && existingPosterRef !== item.asset._ref) return

        if (!existingPosterRef) {
          nextItems[videoIndex] = {
            ...videoItem,
            poster: {
              _type: 'image',
              asset: {
                _type: 'reference',
                _ref: item.asset._ref,
              },
            },
            needsAccessibilityReview: undefined,
          }
          changed = true
        }

        const disposablePosterItem = !hasText(item.alt) && !hasText(item.caption)
        if (disposablePosterItem) {
          removeItemIndexes.add(index)
        }
      })

      const currentSignature = getItemsSignature(items)

      if (removeItemIndexes.size > 0) {
        const filtered = nextItems.filter((_, index) => !removeItemIndexes.has(index))
        if (filtered.length !== nextItems.length) {
          const nextSignature = getItemsSignature(filtered)
          if (
            nextSignature !== currentSignature &&
            lastAppliedItemsSignatureRef.current !== nextSignature
          ) {
            lastAppliedItemsSignatureRef.current = nextSignature
            onChange(PatchEvent.from(set(filtered, ['items'])))
          }
          return
        }
      }

      if (changed) {
        const nextSignature = getItemsSignature(nextItems)
        if (
          nextSignature !== currentSignature &&
          lastAppliedItemsSignatureRef.current !== nextSignature
        ) {
          lastAppliedItemsSignatureRef.current = nextSignature
          onChange(PatchEvent.from(set(nextItems, ['items'])))
        }
        return
      }

      if (lastAppliedItemsSignatureRef.current === currentSignature) {
        lastAppliedItemsSignatureRef.current = null
      }
    }

    run().catch(() => {
      // No-op: uploader still works without auto-reconciliation.
    })
  }, [client, onChange, value])

  return renderDefault(props)
}
