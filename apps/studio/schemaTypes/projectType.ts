import {defineField, defineType} from 'sanity'
import {ProjectBodyInput} from '../components/ProjectBodyInput'

export const projectType = defineType({
  name: 'project',
  title: 'Project',
  type: 'document',
  fields: [
    defineField({
      name: 'title',
      type: 'string',
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: 'slug',
      type: 'slug',
      options: {source: 'title'},
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: 'publishedAt',
      type: 'date',
      initialValue: () => new Date().toISOString().slice(0, 10),
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: 'image',
      type: 'image',
    }),
    defineField({
      name: 'fusionA',
      title: 'Fusion A',
      type: 'string',
    }),
    defineField({
      name: 'fusionB',
      title: 'Fusion B',
      type: 'string',
    }),
    defineField({
      name: 'guidingQuestions',
      title: 'Guiding Questions',
      type: 'string',
    }),
    defineField({
      name: 'abstract',
      title: 'Abstract',
      type: 'text',
      rows: 4,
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
    defineField({
      name: 'relatedProjects',
      title: 'Related Projects',
      description: 'Shown on the project detail page after the body content.',
      type: 'array',
      of: [{type: 'reference', to: [{type: 'project'}]}],
      validation: (rule) =>
        rule.custom((value, context) => {
          if (!Array.isArray(value)) return true

          const currentDocumentId = context.document?._id
          const normalizedCurrentId =
            typeof currentDocumentId === 'string'
              ? currentDocumentId.replace(/^drafts\./, '')
              : null

          const seen = new Set<string>()
          for (const entry of value) {
            if (!entry || typeof entry !== 'object') continue
            const ref = '_ref' in entry ? (entry._ref as unknown) : null
            if (typeof ref !== 'string') continue

            const normalizedRef = ref.replace(/^drafts\./, '')
            if (seen.has(normalizedRef)) return 'Duplicate related projects are not allowed'
            if (normalizedCurrentId && normalizedRef === normalizedCurrentId) {
              return 'A project cannot be related to itself'
            }

            seen.add(normalizedRef)
          }

          return true
        }),
    }),
  ],
})
