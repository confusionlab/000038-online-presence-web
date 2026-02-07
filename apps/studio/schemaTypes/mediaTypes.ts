import {defineField, defineType} from 'sanity'
import {MediaVideoInput} from '../components/MediaVideoInput'

const getExtensionFromAssetRef = (assetRef?: string) => {
  if (!assetRef) return null
  const parts = assetRef.split('-')
  return parts.length > 1 ? parts[parts.length - 1]?.toLowerCase() : null
}

export const mediaImageType = defineType({
  name: 'mediaImage',
  title: 'Media Image',
  type: 'image',
  options: {
    hotspot: true,
    aiAssist: {
      imageDescriptionField: 'alt',
    },
  },
  fields: [
    defineField({
      name: 'alt',
      type: 'string',
      validation: (rule) => rule.required().max(140),
    }),
    defineField({
      name: 'caption',
      type: 'string',
    }),
  ],
  preview: {
    select: {
      title: 'alt',
      subtitle: 'caption',
      media: 'asset',
    },
    prepare(selection) {
      return {
        title: selection.title || 'Untitled image',
        subtitle: selection.subtitle || 'Image item',
        media: selection.media,
      }
    },
  },
  validation: (rule) =>
    rule.required().custom((value) => {
      const extension = getExtensionFromAssetRef(value?.asset?._ref)
      return extension === 'webp' ? true : 'Upload a .webp image'
    }),
})

export const mediaVideoType = defineType({
  name: 'mediaVideo',
  title: 'Media Video',
  type: 'file',
  options: {accept: 'video/webm'},
  components: {
    input: MediaVideoInput,
  },
  fields: [
    defineField({
      name: 'poster',
      title: 'Poster Image (Optional, WebP)',
      type: 'image',
      options: {hotspot: true},
      validation: (rule) =>
        rule.custom((value) => {
          if (!value?.asset?._ref) return true
          const extension = getExtensionFromAssetRef(value.asset._ref)
          return extension === 'webp' ? true : 'Poster must be a .webp image'
        }),
    }),
    defineField({
      name: 'caption',
      type: 'string',
    }),
    defineField({
      name: 'accessibilityText',
      title: 'Accessibility Text',
      type: 'text',
      rows: 3,
      description: 'AI-generated from poster when available; used as video aria-label fallback.',
    }),
    defineField({
      name: 'needsAccessibilityReview',
      title: 'Needs Accessibility Review',
      type: 'boolean',
      initialValue: false,
      description: 'Set by backfill when no matching poster is available for AI description.',
    }),
  ],
  preview: {
    select: {
      title: 'caption',
      media: 'poster',
    },
    prepare(selection) {
      return {
        title: selection.title || 'Untitled video',
        subtitle: 'Video item',
        media: selection.media,
      }
    },
  },
  validation: (rule) =>
    rule.required().custom((value) => {
      const extension = getExtensionFromAssetRef(value?.asset?._ref)
      return extension === 'webm' ? true : 'Upload a .webm video'
    }),
})
