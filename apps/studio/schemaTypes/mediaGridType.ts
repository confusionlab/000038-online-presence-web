import {defineField, defineType} from 'sanity'

export const mediaGridType = defineType({
  name: 'mediaGrid',
  title: 'Media Grid',
  type: 'object',
  fields: [
    defineField({
      name: 'title',
      type: 'string',
    }),
    defineField({
      name: 'columns',
      type: 'number',
      initialValue: 3,
      options: {
        list: [
          {title: '2 columns', value: 2},
          {title: '3 columns', value: 3},
          {title: '4 columns', value: 4},
        ],
      },
      validation: (rule) => rule.required().min(2).max(4),
    }),
    defineField({
      name: 'items',
      type: 'array',
      of: [{type: 'mediaImage'}, {type: 'mediaVideo'}],
      validation: (rule) => rule.required().min(1),
    }),
  ],
  preview: {
    select: {
      title: 'title',
      columns: 'columns',
      itemsCount: 'items',
    },
    prepare(selection) {
      const count = Array.isArray(selection.itemsCount) ? selection.itemsCount.length : 0
      return {
        title: selection.title || 'Media Grid',
        subtitle: `${selection.columns || 3} columns, ${count} item${count === 1 ? '' : 's'}`,
      }
    },
  },
})
