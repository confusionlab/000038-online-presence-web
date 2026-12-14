import {useState} from 'react'
import {Box, Button, Card, Flex, Stack, Text} from '@sanity/ui'
import {ArrayOfObjectsInputProps, set, useClient, useFormValue} from 'sanity'

import {
  appendMissingItems,
  ensureTitleWithFolderKey,
  fetchManagedCandidatesForEntity,
  groupCandidatesByFolderKey,
  sanitizeSlugToken,
} from './mediaSync'

type PortableLike = Record<string, unknown>

const API_VERSION = '2025-02-19'

function createKey(): string {
  return Math.random().toString(36).slice(2, 14)
}

export function ProjectBodyInput(props: ArrayOfObjectsInputProps) {
  const {value, onChange, renderDefault} = props
  const client = useClient({apiVersion: API_VERSION})
  const documentTypeValue = useFormValue(['_type'])
  const slugValue = useFormValue(['slug', 'current'])

  const documentType = typeof documentTypeValue === 'string' ? documentTypeValue : null
  const slug = typeof slugValue === 'string' ? slugValue.trim() : ''
  const syncTarget: {code: 'pr' | 'ex'; label: string} | null =
    documentType === 'project'
      ? {code: 'pr', label: 'Project'}
      : documentType === 'experiment'
        ? {code: 'ex', label: 'Experiment'}
        : null
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState<string | null>(null)

  const runSyncAll = async () => {
    if (!syncTarget) {
      setMessage('Sync is only available for project and experiment documents')
      return
    }

    if (!slug) {
      setMessage('Save a slug first, then run sync')
      return
    }

    const slugToken = sanitizeSlugToken(slug)
    if (!slugToken) {
      setMessage('Invalid slug value for sync')
      return
    }

    const body = Array.isArray(value) ? ([...value] as PortableLike[]) : []

    setLoading(true)
    setMessage(null)

    try {
      const candidates = await fetchManagedCandidatesForEntity(client, syncTarget.code, slugToken)
      const byFolder = groupCandidatesByFolderKey(candidates)
      if (byFolder.size === 0) {
        setMessage('No managed media found for this slug')
        return
      }

      const indexByFolderKey = new Map<string, number>()
      body.forEach((entry, index) => {
        const key = typeof entry?.sourceFolderKey === 'string' ? entry.sourceFolderKey.trim() : ''
        if (!key) return
        if (entry._type !== 'multimediaComponent') return
        if (!indexByFolderKey.has(key)) indexByFolderKey.set(key, index)
      })

      let created = 0
      let updated = 0
      let totalAddedItems = 0
      let changed = false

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
          created += 1
          totalAddedItems += newItems.length
          changed = true
          continue
        }

        const current = body[existingIndex]
        if (!current || typeof current !== 'object') continue

        const existingItems = Array.isArray(current.items) ? current.items : []
        const nextItems = appendMissingItems(existingItems, folderCandidates)
        const added = nextItems.length - existingItems.length

        body[existingIndex] = {
          ...current,
          sourceFolderKey: folderKey,
          title: ensureTitleWithFolderKey(current.title, folderKey),
          items: nextItems,
        }

        updated += 1
        totalAddedItems += Math.max(added, 0)
        if (added > 0 || current.sourceFolderKey !== folderKey) {
          changed = true
        }
      }

      if (!changed) {
        setMessage(
          `Sync checked ${sortedFolderEntries.length} folder key(s). No new components or items were added.`,
        )
        return
      }

      onChange(set(body, []))
      setMessage(
        `Synced ${sortedFolderEntries.length} folder key(s): created ${created}, updated ${updated}, added ${totalAddedItems} item(s)`,
      )
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Failed to sync multimedia components')
    } finally {
      setLoading(false)
    }
  }

  return (
    <Stack space={4}>
      <Card border padding={3} radius={2} tone="transparent">
        <Flex align="center" justify="flex-end" gap={3}>
          <Button
            mode="ghost"
            text={loading ? 'Syncing...' : 'Generate/Resync All Components'}
            disabled={loading}
            onClick={runSyncAll}
          />
        </Flex>
        {message ? (
          <Box marginTop={3}>
            <Text muted size={1}>
              {message}
            </Text>
          </Box>
        ) : null}
      </Card>

      {renderDefault(props)}
    </Stack>
  )
}
