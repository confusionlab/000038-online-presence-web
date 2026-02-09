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
      name: 'body',
      type: 'array',
      of: [
        {type: 'block'},
        {type: 'sectionText', title: 'Section Text'},
        {type: 'multimediaComponent', title: 'Multimedia'},
      ],
    }),
  ],
})
