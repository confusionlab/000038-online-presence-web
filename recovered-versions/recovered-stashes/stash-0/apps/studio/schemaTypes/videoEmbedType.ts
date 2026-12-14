import {defineField, defineType} from 'sanity'
import {WrappingPreview} from '../components/WrappingPreview'

const isYouTubeOrVimeoUrl = (value: string) => {
  try {
    const url = new URL(value)
    const hostname = url.hostname.toLowerCase()
    return (
      hostname.includes('youtube.com')
      || hostname.includes('youtu.be')
      || hostname.includes('vimeo.com')
      || hostname.includes('player.vimeo.com')
    )
  } catch {
    return false
  }
}

export const videoEmbedType = defineType({
  name: 'videoEmbed',
  title: 'Video Embed',
  type: 'object',
  components: {
    preview: WrappingPreview,
  },
  fields: [
    defineField({
      name: 'url',
      title: 'YouTube or Vimeo URL',
      type: 'url',
      validation: (rule) =>
        rule
          .required()
          .uri({scheme: ['http', 'https']})
          .custom((value) => {
            if (typeof value !== 'string' || value.trim().length === 0) return 'URL is required'
            return isYouTubeOrVimeoUrl(value) ? true : 'Use a YouTube or Vimeo link'
          }),
    }),
    defineField({
      name: 'caption',
      title: 'Caption (Optional)',
      type: 'string',
    }),
  ],
  preview: {
    select: {
      url: 'url',
      caption: 'caption',
    },
    prepare(selection) {
      return {
        title: selection.caption || 'Video Embed',
        subtitle: selection.url || 'YouTube/Vimeo URL',
      }
    },
  },
})
