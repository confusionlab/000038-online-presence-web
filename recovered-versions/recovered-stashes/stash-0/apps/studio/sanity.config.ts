import {defineConfig, useClient} from 'sanity'
import {structureTool} from 'sanity/structure'
import {presentationTool} from 'sanity/presentation'
import {visionTool} from '@sanity/vision'
import {assist, defineAssistFieldAction, type AssistFieldActionProps} from '@sanity/assist'
import {muxInput} from 'sanity-plugin-mux-input'
import {media} from 'sanity-plugin-media'
import {useCallback, useMemo} from 'react'
import {schemaTypes} from './schemaTypes'

const projectId = process.env.SANITY_STUDIO_PROJECT_ID ?? '16iviy0x'
const dataset = process.env.SANITY_STUDIO_DATASET ?? 'production'
const previewUrl = process.env.SANITY_STUDIO_PREVIEW_URL ?? 'http://localhost:3000'
const API_VERSION = '2025-02-19'
const BULK_INSTRUCTION =
  'Fill only missing accessibility fields. For images, write concise alt text. For videos, write concise accessibility text from poster image when available.'

type ActionPathSegment = string | {_key: string}
type RawPathSegment = string | number | {_key?: unknown}

const hasText = (value: unknown): boolean => typeof value === 'string' && value.trim().length > 0

const isKeySegment = (segment: unknown): segment is {_key: string} =>
  Boolean(
    segment &&
      typeof segment === 'object' &&
      '_key' in (segment as Record<string, unknown>) &&
      typeof (segment as {_key?: unknown})._key === 'string',
  )

const getValueAtPath = (value: unknown, path: readonly RawPathSegment[]): unknown => {
  let current: unknown = value
  for (const segment of path) {
    if (typeof segment === 'string') {
      if (!current || typeof current !== 'object') return undefined
      current = (current as Record<string, unknown>)[segment]
      continue
    }
    if (typeof segment === 'number') {
      if (!Array.isArray(current)) return undefined
      current = current[segment]
      continue
    }
    if (isKeySegment(segment)) {
      if (!Array.isArray(current)) return undefined
      current = current.find((entry) => {
        if (!entry || typeof entry !== 'object') return false
        return (entry as {_key?: unknown})._key === segment._key
      })
      continue
    }
    return undefined
  }
  return current
}

const normalizeActionPath = (
  value: unknown,
  path: readonly RawPathSegment[],
): ActionPathSegment[] | null => {
  const normalized: ActionPathSegment[] = []
  let current: unknown = value

  for (const segment of path) {
    if (typeof segment === 'string') {
      normalized.push(segment)
      if (!current || typeof current !== 'object') return null
      current = (current as Record<string, unknown>)[segment]
      continue
    }

    if (typeof segment === 'number') {
      if (!Array.isArray(current)) return null
      const indexed = current[segment]
      if (!indexed || typeof indexed !== 'object') return null
      const rawKey = (indexed as {_key?: unknown})._key
      if (typeof rawKey !== 'string') return null
      normalized.push({_key: rawKey})
      current = indexed
      continue
    }

    if (isKeySegment(segment)) {
      const keySegment = {_key: segment._key}
      normalized.push(keySegment)
      if (!Array.isArray(current)) return null
      current = current.find((entry) => {
        if (!entry || typeof entry !== 'object') return false
        return (entry as {_key?: unknown})._key === keySegment._key
      })
      continue
    }

    return null
  }

  return normalized
}

const toJsonMatchPath = (path: readonly ActionPathSegment[]): string =>
  path
    .map((segment) => {
      if (typeof segment === 'string') return segment
      const escapedKey = segment._key.replace(/\\/g, '\\\\').replace(/"/g, '\\"')
      return `[_key==\"${escapedKey}\"]`
    })
    .join('.')
    .replace(/\.\[/g, '[')

const useFieldActions = (props: AssistFieldActionProps) => {
  const client = useClient({apiVersion: API_VERSION})
  const documentValue = props.getDocumentValue()
  const normalizedFieldPath = normalizeActionPath(
    documentValue,
    props.path as readonly RawPathSegment[],
  )
  const lastSegment = normalizedFieldPath?.[normalizedFieldPath.length - 1]
  const isSupportedFieldAction =
    props.actionType === 'field' && normalizedFieldPath !== null && lastSegment === 'items'

  const onAction = useCallback(async () => {
    if (!isSupportedFieldAction) return

    const latestDocumentValue = props.getDocumentValue()
    const latestFieldPath = normalizeActionPath(
      latestDocumentValue,
      props.path as readonly RawPathSegment[],
    )
    if (!latestFieldPath) return

    const items = getValueAtPath(latestDocumentValue, latestFieldPath)
    if (!Array.isArray(items)) return

    const transformTargets: {
      targetPath: ActionPathSegment[]
      sourcePath?: ActionPathSegment[]
    }[] = []
    const setReviewPaths: ActionPathSegment[][] = []
    const unsetReviewPaths: ActionPathSegment[][] = []

    for (const item of items) {
      if (!item || typeof item !== 'object') continue
      const rawKey = (item as {_key?: unknown})._key
      const type = (item as {_type?: unknown})._type
      if (typeof rawKey !== 'string' || typeof type !== 'string') continue

      const itemPath: ActionPathSegment[] = [...latestFieldPath, {_key: rawKey}]

      if (type === 'mediaImage') {
        if (hasText((item as {alt?: unknown}).alt)) continue
        const imageRef = (item as {asset?: {_ref?: unknown}}).asset?._ref
        if (typeof imageRef !== 'string' || !imageRef.length) continue
        transformTargets.push({targetPath: [...itemPath, 'alt']})
        continue
      }

      if (type !== 'mediaVideo') continue
      if (hasText((item as {accessibilityText?: unknown}).accessibilityText)) continue

      const posterRef = (item as {poster?: {asset?: {_ref?: unknown}}}).poster?.asset?._ref
      if (typeof posterRef === 'string' && posterRef.length > 0) {
        transformTargets.push({
          targetPath: [...itemPath, 'accessibilityText'],
          sourcePath: [...itemPath, 'poster'],
        })
        unsetReviewPaths.push([...itemPath, 'needsAccessibilityReview'])
        continue
      }

      setReviewPaths.push([...itemPath, 'needsAccessibilityReview'])
    }

    for (const targetSpec of transformTargets) {
      try {
        await client.agent.action.transform({
          schemaId: props.schemaId,
          documentId: props.documentIdForAction,
          instruction: BULK_INSTRUCTION,
          conditionalPaths: {
            paths: props.getConditionalPaths(),
          },
          target: [
            {
              path: targetSpec.targetPath,
              operation: targetSpec.sourcePath
                ? {
                    type: 'image-description',
                    sourcePath: targetSpec.sourcePath,
                  }
                : {
                    type: 'image-description',
                  },
            },
          ],
        })
      } catch (error) {
        console.error('AI media backfill target failed', targetSpec, error)
      }
    }

    if (setReviewPaths.length > 0 || unsetReviewPaths.length > 0) {
      const patch = client.patch(props.documentIdForAction)

      if (setReviewPaths.length > 0) {
        const setOps: Record<string, boolean> = {}
        for (const path of setReviewPaths) {
          setOps[toJsonMatchPath(path)] = true
        }
        patch.set(setOps)
      }

      if (unsetReviewPaths.length > 0) {
        patch.unset(unsetReviewPaths.map((path) => toJsonMatchPath(path)))
      }

      await patch.commit({autoGenerateArrayKeys: false})
    }
  }, [
    client,
    props.documentIdForAction,
    props.getConditionalPaths,
    props.getDocumentValue,
    props.path,
    props.schemaId,
    isSupportedFieldAction,
  ])

  return useMemo(() => {
    if (!isSupportedFieldAction) return []
    return [
      defineAssistFieldAction({
        title: 'Backfill Missing Media Accessibility',
        onAction,
      }),
    ]
  }, [isSupportedFieldAction, onAction])
}

export default defineConfig({
  name: 'studio',
  title: 'ConFusion Lab',

  projectId,
  dataset,

  plugins: [
    muxInput({
      acceptedMimeTypes: ['video/*'],
      static_renditions: ['highest'],
      video_quality: 'plus',
      maxAssetDuration: 120,
    }),
    media(),
    presentationTool({
      previewUrl: {
        initial: previewUrl,
        previewMode: {
          enable: '/api/draft-mode/enable',
        },
      },
    }),
    structureTool(),
    visionTool(),
    assist({
      fieldActions: {
        title: 'ConFusion AI',
        useFieldActions,
      },
    }),
  ],

  schema: {
    types: schemaTypes,
  },
})
