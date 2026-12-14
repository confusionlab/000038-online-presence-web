import {useEffect, useMemo, useState} from 'react'
import {
  Badge,
  Box,
  Button,
  Card,
  Checkbox,
  Dialog,
  Flex,
  Inline,
  Spinner,
  Stack,
  Text,
  TextInput,
} from '@sanity/ui'
import {ObjectInputProps, set, useClient, useFormValue} from 'sanity'

import {
  ensureTitleWithFolderKey,
  fetchManagedCandidatesForEntity,
  forceSyncItems,
  sanitizeFolderKey,
  sanitizeSlugToken,
} from './mediaSync'

type AssetRef = {
  _ref?: string
  _type?: string
}

type MediaImageValue = {
  _key?: string
  _type: 'mediaImage'
  asset?: AssetRef
}

type MediaVideoValue = {
  _key?: string
  _type: 'mediaVideo'
  video?: {
    _type?: 'mux.video'
    asset?: AssetRef
  }
}

type MediaItemValue = MediaImageValue | MediaVideoValue

type MultimediaValue = {
  layout?: string
  backgroundStyle?: string
  title?: string
  sourceFolderKey?: string
  items?: MediaItemValue[]
}

type ImageCandidateDoc = {
  _id: string
  originalFilename?: string
}

type VideoCandidateDoc = {
  _id: string
  filename?: string
  status?: string
}

type Candidate = {
  id: string
  kind: 'image' | 'video'
  filename: string
  status?: string
}

type KindFilter = 'all' | 'image' | 'video'

const API_VERSION = '2025-02-19'
const MAX_RESULTS_PER_KIND = 250
const QUERY_DEBOUNCE_MS = 220

function toLower(value: string): string {
  return value.trim().toLowerCase()
}

function toSearchPattern(value: string): string {
  const trimmed = value.trim().toLowerCase()
  if (!trimmed) return '*'
  return `*${trimmed.replace(/\s+/g, '*')}*`
}

function createKey(): string {
  return Math.random().toString(36).slice(2, 14)
}

function selectionKey(kind: 'image' | 'video', id: string): string {
  return `${kind}:${id}`
}

function toMediaItem(candidate: Candidate): MediaItemValue {
  if (candidate.kind === 'image') {
    return {
      _key: createKey(),
      _type: 'mediaImage',
      asset: {
        _type: 'reference',
        _ref: candidate.id,
      },
    }
  }

  return {
    _key: createKey(),
    _type: 'mediaVideo',
    video: {
      _type: 'mux.video',
      asset: {
        _type: 'reference',
        _ref: candidate.id,
      },
    },
  }
}

function getExistingRefs(items: MediaItemValue[]): {
  imageRefs: Set<string>
  videoRefs: Set<string>
} {
  const imageRefs = new Set<string>()
  const videoRefs = new Set<string>()

  for (const item of items) {
    if (item._type === 'mediaImage') {
      const ref = item.asset?._ref
      if (typeof ref === 'string' && ref.length > 0) imageRefs.add(ref)
      continue
    }

    if (item._type === 'mediaVideo') {
      const ref = item.video?.asset?._ref
      if (typeof ref === 'string' && ref.length > 0) videoRefs.add(ref)
    }
  }

  return {imageRefs, videoRefs}
}

export function MultimediaComponentInput(props: ObjectInputProps) {
  const {value, onChange, renderDefault} = props
  const client = useClient({apiVersion: API_VERSION})
  const documentTypeValue = useFormValue(['_type'])
  const slugValue = useFormValue(['slug', 'current'])

  const documentType = typeof documentTypeValue === 'string' ? documentTypeValue : null
  const slug = typeof slugValue === 'string' ? slugValue.trim() : ''

  const [dialogOpen, setDialogOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const [queryError, setQueryError] = useState<string | null>(null)
  const [queryText, setQueryText] = useState('')
  const [kindFilter, setKindFilter] = useState<KindFilter>('all')
  const [candidates, setCandidates] = useState<Candidate[]>([])
  const [selectedKeys, setSelectedKeys] = useState<Set<string>>(new Set())
  const [resultTruncated, setResultTruncated] = useState(false)

  const [folderKeyInput, setFolderKeyInput] = useState('')
  const [syncMessage, setSyncMessage] = useState<string | null>(null)
  const [syncLoading, setSyncLoading] = useState(false)

  const current = (value || {}) as MultimediaValue
  const items = Array.isArray(current.items) ? current.items : []
  const {imageRefs, videoRefs} = useMemo(() => getExistingRefs(items), [items])

  useEffect(() => {
    if (current.layout !== 'gridFrame') return
    const backgroundStyle =
      typeof current.backgroundStyle === 'string' ? current.backgroundStyle.trim() : ''
    if (backgroundStyle.length > 0) return
    onChange([set('grid', ['backgroundStyle'])])
  }, [current.backgroundStyle, current.layout, onChange])

  useEffect(() => {
    if (!dialogOpen) return

    let cancelled = false
    const timer = setTimeout(() => {
      const load = async () => {
        setLoading(true)
        setQueryError(null)
        try {
          const pattern = toSearchPattern(queryText)
          const fetchImages = kindFilter !== 'video'
          const fetchVideos = kindFilter !== 'image'

          const [imageDocs, videoDocs] = await Promise.all([
            fetchImages
              ? client.fetch<ImageCandidateDoc[]>(
                  '*[_type == "sanity.imageAsset" && defined(originalFilename) && lower(originalFilename) match $pattern] | order(_updatedAt desc)[0...$limit]{_id, originalFilename}',
                  {pattern, limit: MAX_RESULTS_PER_KIND},
                )
              : Promise.resolve([]),
            fetchVideos
              ? client.fetch<VideoCandidateDoc[]>(
                  '*[_type == "mux.videoAsset" && defined(filename) && lower(filename) match $pattern] | order(_updatedAt desc)[0...$limit]{_id, filename, status}',
                  {pattern, limit: MAX_RESULTS_PER_KIND},
                )
              : Promise.resolve([]),
          ])

          if (cancelled) return

          const imageCandidates: Candidate[] = imageDocs
            .filter(
              (doc) =>
                typeof doc.originalFilename === 'string' && doc.originalFilename.trim().length > 0,
            )
            .map((doc) => ({
              id: doc._id,
              kind: 'image',
              filename: doc.originalFilename!.trim(),
            }))

          const videoCandidates: Candidate[] = videoDocs
            .filter((doc) => typeof doc.filename === 'string' && doc.filename.trim().length > 0)
            .map((doc) => ({
              id: doc._id,
              kind: 'video',
              filename: doc.filename!.trim(),
              status: doc.status,
            }))

          const merged = [...imageCandidates, ...videoCandidates].sort((a, b) =>
            a.filename.localeCompare(b.filename),
          )

          setCandidates(merged)
          setSelectedKeys(new Set())
          setResultTruncated(
            (fetchImages && imageDocs.length >= MAX_RESULTS_PER_KIND)
              || (fetchVideos && videoDocs.length >= MAX_RESULTS_PER_KIND),
          )
        } catch (error) {
          if (!cancelled) {
            setQueryError(error instanceof Error ? error.message : 'Failed to load media library')
          }
        } finally {
          if (!cancelled) setLoading(false)
        }
      }

      load().catch(() => {
        if (!cancelled) {
          setLoading(false)
          setQueryError('Failed to load media library')
        }
      })
    }, QUERY_DEBOUNCE_MS)

    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [client, dialogOpen, kindFilter, queryText])

  const filteredCandidates = useMemo(() => candidates, [candidates])

  const selectedCount = selectedKeys.size

  const toggleSelected = (candidate: Candidate) => {
    const key = selectionKey(candidate.kind, candidate.id)
    setSelectedKeys((prev) => {
      const next = new Set(prev)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })
  }

  const selectAllFiltered = () => {
    setSelectedKeys((prev) => {
      const next = new Set(prev)
      for (const candidate of filteredCandidates) {
        next.add(selectionKey(candidate.kind, candidate.id))
      }
      return next
    })
  }

  const clearSelection = () => {
    setSelectedKeys(new Set())
  }

  const importSelection = () => {
    if (selectedKeys.size === 0) return

    const selectedCandidates = candidates.filter((candidate) =>
      selectedKeys.has(selectionKey(candidate.kind, candidate.id)),
    )

    if (selectedCandidates.length === 0) return

    const toAdd = selectedCandidates.filter((candidate) => {
      if (candidate.kind === 'image') return !imageRefs.has(candidate.id)
      return !videoRefs.has(candidate.id)
    })

    if (toAdd.length === 0) {
      setDialogOpen(false)
      setSelectedKeys(new Set())
      return
    }

    const nextItems = [...items, ...toAdd.map((candidate) => toMediaItem(candidate))]
    onChange(set(nextItems, ['items']))

    setDialogOpen(false)
    setSelectedKeys(new Set())
  }

  const duplicateCount = useMemo(() => {
    let duplicates = 0
    for (const candidate of candidates) {
      const selected = selectedKeys.has(selectionKey(candidate.kind, candidate.id))
      if (!selected) continue
      if (candidate.kind === 'image' && imageRefs.has(candidate.id)) duplicates += 1
      if (candidate.kind === 'video' && videoRefs.has(candidate.id)) duplicates += 1
    }
    return duplicates
  }, [candidates, imageRefs, selectedKeys, videoRefs])

  const canComponentSync = Boolean(slug) && (documentType === 'project' || documentType === 'experiment')

  const runComponentSync = async () => {
    if (!canComponentSync) {
      setSyncMessage('Save document with a slug first before syncing')
      return
    }

    const folderKey = sanitizeFolderKey(folderKeyInput || current.sourceFolderKey || '')
    if (!folderKey) {
      setSyncMessage('Enter a folder key (lowercase letters/numbers/dashes)')
      return
    }

    const slugToken = sanitizeSlugToken(slug)
    if (!slugToken) {
      setSyncMessage('Invalid slug; cannot sync media')
      return
    }

    const code = documentType === 'project' ? 'pr' : 'ex'

    setSyncLoading(true)
    setSyncMessage(null)

    try {
      const allCandidates = await fetchManagedCandidatesForEntity(client, code, slugToken)
      const matching = allCandidates.filter((candidate) => candidate.folderKey === folderKey)

      if (matching.length === 0) {
        setSyncMessage(`No managed media found for folder key "${folderKey}"`)
        return
      }

      const {items: nextItems, added, removed} = forceSyncItems(items, matching)
      const nextTitle = ensureTitleWithFolderKey(current.title, folderKey)
      onChange([
        set(folderKey, ['sourceFolderKey']),
        set(nextTitle, ['title']),
        set(nextItems as MediaItemValue[], ['items']),
      ])

      setFolderKeyInput(folderKey)
      setSyncMessage(
        `Force synced ${matching.length} item(s): added ${added}, removed ${removed}, final ${nextItems.length}`,
      )
    } catch (error) {
      setSyncMessage(error instanceof Error ? error.message : 'Failed to sync folder key media')
    } finally {
      setSyncLoading(false)
    }
  }

  return (
    <Stack space={4}>
      <Card border padding={3} radius={2} tone="transparent">
        <Stack space={3}>
          <Text size={1}>Auto-populate this component by folder key</Text>
          <Flex align="center" gap={2}>
            <Box flex={1}>
              <TextInput
                value={folderKeyInput}
                onChange={(event) => setFolderKeyInput(event.currentTarget.value)}
                placeholder={current.sourceFolderKey || 'example: storyboard'}
              />
            </Box>
            <Button
              mode="ghost"
              text={syncLoading ? 'Syncing...' : 'Sync From Folder Key'}
              disabled={syncLoading}
              onClick={runComponentSync}
            />
          </Flex>
          <Text muted size={1}>
            Force syncs this component to managed assets for the folder key, sets `sourceFolderKey`,
            and prefixes title as `folderKey - title`.
          </Text>
          {syncMessage ? (
            <Text size={1} muted>
              {syncMessage}
            </Text>
          ) : null}
        </Stack>
      </Card>

      <Card border padding={3} radius={2} tone="transparent">
        <Stack space={3}>
          <Flex align="center" justify="space-between">
            <Text size={1}>Bulk import media into this component</Text>
            <Button mode="ghost" text="Import From Library" onClick={() => setDialogOpen(true)} />
          </Flex>
          <Text muted size={1}>
            Multi-select from Sanity image assets and Mux video assets, then append to this
            multimedia item list.
          </Text>
        </Stack>
      </Card>

      {renderDefault(props)}

      {dialogOpen ? (
        <Dialog id="bulk-media-import" header="Bulk Import Media" width={2} onClose={() => setDialogOpen(false)}>
          <Box padding={4}>
            <Stack space={4}>
              <TextInput
                placeholder="Search by filename"
                value={queryText}
                onChange={(event) => setQueryText(event.currentTarget.value)}
              />

              <Inline space={2}>
                <Button
                  text="All"
                  mode={kindFilter === 'all' ? 'default' : 'ghost'}
                  onClick={() => setKindFilter('all')}
                />
                <Button
                  text="Images"
                  mode={kindFilter === 'image' ? 'default' : 'ghost'}
                  onClick={() => setKindFilter('image')}
                />
                <Button
                  text="Videos"
                  mode={kindFilter === 'video' ? 'default' : 'ghost'}
                  onClick={() => setKindFilter('video')}
                />
              </Inline>

              <Flex align="center" justify="space-between">
                <Text size={1}>{loading ? 'Loading library...' : `${filteredCandidates.length} item(s)`}</Text>
                <Inline space={2}>
                  <Button text="Select Filtered" mode="bleed" onClick={selectAllFiltered} />
                  <Button text="Clear" mode="bleed" onClick={clearSelection} />
                </Inline>
              </Flex>

              {resultTruncated ? (
                <Card border padding={2} radius={2} tone="caution">
                  <Text size={1}>
                    Showing up to {MAX_RESULTS_PER_KIND} per media type. Narrow search to load more
                    specific results.
                  </Text>
                </Card>
              ) : null}

              {queryError ? (
                <Card border padding={3} radius={2} tone="critical">
                  <Text size={1}>{queryError}</Text>
                </Card>
              ) : null}

              <Card border radius={2} style={{maxHeight: 360, overflow: 'auto'}}>
                {loading ? (
                  <Box padding={4}>
                    <Flex align="center" gap={3}>
                      <Spinner muted />
                      <Text size={1}>Loading media from Sanity and Mux...</Text>
                    </Flex>
                  </Box>
                ) : (
                  <Stack space={1} padding={2}>
                    {filteredCandidates.map((candidate) => {
                      const key = selectionKey(candidate.kind, candidate.id)
                      const selected = selectedKeys.has(key)
                      const alreadyIncluded =
                        candidate.kind === 'image'
                          ? imageRefs.has(candidate.id)
                          : videoRefs.has(candidate.id)

                      return (
                        <Card key={key} border padding={2} radius={2} tone={selected ? 'primary' : 'default'}>
                          <Flex align="center" gap={3}>
                            <Checkbox checked={selected} onChange={() => toggleSelected(candidate)} id={key} />
                            <Box flex={1}>
                              <Text size={1}>{candidate.filename}</Text>
                              <Inline space={2}>
                                <Badge tone={candidate.kind === 'image' ? 'positive' : 'caution'}>
                                  {candidate.kind}
                                </Badge>
                                {candidate.kind === 'video' && candidate.status ? (
                                  <Badge tone="default">{candidate.status}</Badge>
                                ) : null}
                                {alreadyIncluded ? <Badge tone="default">already in items</Badge> : null}
                              </Inline>
                            </Box>
                          </Flex>
                        </Card>
                      )
                    })}
                    {!loading && filteredCandidates.length === 0 ? (
                      <Box padding={3}>
                        <Text muted size={1}>
                          No matching assets
                        </Text>
                      </Box>
                    ) : null}
                  </Stack>
                )}
              </Card>

              <Flex align="center" justify="space-between">
                <Text size={1} muted>
                  Selected: {selectedCount}
                  {duplicateCount > 0 ? ` (${duplicateCount} already included)` : ''}
                </Text>
                <Inline space={2}>
                  <Button text="Cancel" mode="ghost" onClick={() => setDialogOpen(false)} />
                  <Button
                    tone="primary"
                    text="Import Selected"
                    disabled={selectedCount === 0}
                    onClick={importSelection}
                  />
                </Inline>
              </Flex>
            </Stack>
          </Box>
        </Dialog>
      ) : null}
    </Stack>
  )
}
