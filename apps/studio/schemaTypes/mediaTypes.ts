import {defineField, defineType} from 'sanity'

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
      validation: (rule) => rule.max(140),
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
  validation: (rule) => rule.required(),
})

export const mediaVideoType = defineType({
  name: 'mediaVideo',
  title: 'Media Video',
  type: 'object',
  fields: [
    defineField({
      name: 'video',
      title: 'Video',
      type: 'mux.video',
      options: {
        acceptedMimeTypes: ['video/*'],
        maxAssetDuration: 120,
      },
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: 'poster',
      title: 'Poster Image (Optional Override)',
      type: 'image',
      options: {hotspot: true},
    }),
    defineField({
      name: 'posterTime',
      title: 'Poster Time (seconds)',
      type: 'number',
      initialValue: 1,
      description: 'Used for automatic Mux poster extraction when custom poster is not provided.',
      validation: (rule) => rule.min(0).max(20),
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
      playbackId: 'video.asset.playbackId',
      status: 'video.asset.status',
      media: 'poster',
    },
    prepare(selection) {
      const playbackId = typeof selection.playbackId === 'string' ? selection.playbackId : ''
      const status = typeof selection.status === 'string' ? selection.status : ''
      return {
        title: selection.title || 'Untitled video',
        subtitle: status || playbackId ? [status, playbackId].filter(Boolean).join(' • ') : 'Video item',
        media: selection.media,
      }
    },
  },
})
