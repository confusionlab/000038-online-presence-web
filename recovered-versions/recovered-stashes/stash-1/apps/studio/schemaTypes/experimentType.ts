import {defineField, defineType} from 'sanity'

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
      type: 'string',
    }),
    defineField({
      name: 'attempt',
      type: 'text',
      rows: 4,
    }),
    defineField({
      name: 'failure',
      type: 'text',
      rows: 4,
    }),
    defineField({
      name: 'lesson',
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
      of: [{type: 'block'}],
    }),
  ],
  preview: {
    select: {
      title: 'name',
      date: 'date',
      tag: 'tag',
    },
    prepare(selection) {
      const subtitleParts = [selection.date, selection.tag].filter(Boolean)
      return {
        title: selection.title || 'Untitled experiment',
        subtitle: subtitleParts.join(' • '),
      }
    },
  },
})
