import {defineField, defineType} from 'sanity'
import {ProjectBodyInput} from '../components/ProjectBodyInput'

export const experimentType = defineType({
  name: 'experiment',
  title: 'Experiment',
  type: 'document',
  fields: [
    defineField({
      name: 'name',
      type: 'string',
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: 'slug',
      type: 'slug',
      options: {source: 'name'},
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: 'date',
      type: 'date',
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: 'tag',
      title: 'Legacy tag text',
      type: 'string',
      description: 'Deprecated. Use Tags below.',
      hidden: true,
      readOnly: true,
    }),
    defineField({
      name: 'tags',
      type: 'array',
      of: [{type: 'string'}],
      options: {
        layout: 'tags',
      },
      validation: (rule) =>
        rule.custom((value) => {
          if (!Array.isArray(value)) return true

          const seen = new Set<string>()
          for (const entry of value) {
            if (typeof entry !== 'string') continue
            const normalized = entry.trim().toLowerCase()
            if (!normalized) return 'Tags cannot be empty'
            if (seen.has(normalized)) return 'Duplicate tags are not allowed'
            seen.add(normalized)
          }

          return true
        }),
    }),
    defineField({
      name: 'attempt',
      type: 'text',
      rows: 4,
    }),
    defineField({
      name: 'challenges',
      title: 'Challenges',
      type: 'text',
      rows: 4,
    }),
    defineField({
      name: 'lessons',
      title: 'Lessons',
      type: 'text',
      rows: 4,
    }),
    defineField({
      name: 'image',
      title: 'Image / Video',
      type: 'file',
      options: {
        accept: 'image/*,video/webm',
      },
      description: 'Upload an image or a .webm video file.',
    }),
    defineField({
      name: 'body',
      type: 'array',
      components: {
        input: ProjectBodyInput,
      },
      of: [
        {type: 'block'},
        {type: 'sectionText', title: 'Section Text'},
        {type: 'filmVideo', title: 'Film'},
        {type: 'videoEmbed', title: 'Video Embed'},
        {type: 'multimediaComponent', title: 'Multimedia'},
      ],
    }),
  ],
  preview: {
    select: {
      title: 'name',
      date: 'date',
      tags: 'tags',
      legacyTag: 'tag',
    },
    prepare(selection: {title?: string; date?: string; tags?: string[]; legacyTag?: string}) {
      const hasTags = Array.isArray(selection.tags) && selection.tags.length > 0
      const tagSummary = hasTags
        ? `${selection.tags?.length ?? 0} tag${(selection.tags?.length ?? 0) === 1 ? '' : 's'}`
        : selection.legacyTag
      const subtitleParts = [selection.date, tagSummary].filter(Boolean)
      return {
        title: selection.title || 'Untitled experiment',
        subtitle: subtitleParts.join(' • '),
      }
    },
  },
})
