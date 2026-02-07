import {defineField, defineType} from 'sanity'

const getExtensionFromAssetRef = (assetRef?: string) => {
  if (!assetRef) return null
  const parts = assetRef.split('-')
  return parts.length > 1 ? parts[parts.length - 1]?.toLowerCase() : null
}

export const mediaImageType = defineType({
  name: 'mediaImage',
  title: 'Media Image',
  type: 'object',
  fields: [
    defineField({
      name: 'image',
      title: 'Image (WebP)',
      type: 'image',
      options: {hotspot: true},
      validation: (rule) =>
        rule.required().custom((value) => {
          const extension = getExtensionFromAssetRef(value?.asset?._ref)
          return extension === 'webp' ? true : 'Upload a .webp image'
        }),
    }),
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
      media: 'image',
    },
    prepare(selection) {
      return {
        title: selection.title || 'Untitled image',
        subtitle: selection.subtitle || 'Image item',
        media: selection.media,
      }
    },
  },
})

export const mediaVideoType = defineType({
  name: 'mediaVideo',
  title: 'Media Video',
  type: 'object',
  fields: [
    defineField({
      name: 'video',
      title: 'Video (WebM)',
      type: 'file',
      options: {accept: 'video/webm'},
      validation: (rule) =>
        rule.required().custom((value) => {
          const extension = getExtensionFromAssetRef(value?.asset?._ref)
          return extension === 'webm' ? true : 'Upload a .webm video'
        }),
    }),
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
})
