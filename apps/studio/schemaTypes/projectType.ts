import {defineField, defineType} from 'sanity'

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
      type: 'datetime',
      initialValue: () => new Date().toISOString(),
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
      name: 'tags',
      type: 'array',
      of: [{type: 'reference', to: [{type: 'tag'}]}],
      options: {
        layout: 'tags',
      },
      validation: (rule) =>
        rule.custom((value) => {
          if (!Array.isArray(value)) return true

          const seen = new Set<string>()
          for (const entry of value) {
            if (!entry || typeof entry !== 'object') continue
            const ref = '_ref' in entry ? (entry._ref as unknown) : null
            if (typeof ref !== 'string') continue
            if (seen.has(ref)) return 'Duplicate tags are not allowed'
            seen.add(ref)
          }

          return true
        }),
    }),
    defineField({
      name: 'body',
      type: 'array',
      of: [
        {type: 'block'},
        {type: 'sectionText', title: 'Section Text'},
        {type: 'videoEmbed', title: 'Video Embed'},
        {type: 'multimediaComponent', title: 'Multimedia'},
      ],
    }),
  ],
})
