import {defineField, defineType} from 'sanity'
import {MultimediaComponentInput} from '../components/MultimediaComponentInput'

const isGridLayout = (value: {layout?: string} | undefined) => value?.layout === 'grid'

export const multimediaComponentType = defineType({
  name: 'multimediaComponent',
  title: 'Multimedia',
  type: 'object',
  components: {
    input: MultimediaComponentInput,
  },
  fields: [
    defineField({
      name: 'layout',
      title: 'Layout',
      type: 'string',
      initialValue: 'carousel',
      options: {
        layout: 'radio',
        list: [
          {title: 'Carousel', value: 'carousel'},
          {title: 'Grid', value: 'grid'},
        ],
      },
      validation: (rule) => rule.required(),
    }),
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
      hidden: ({parent}) => !isGridLayout(parent as {layout?: string} | undefined),
      validation: (rule) =>
        rule.custom((value, context) => {
          if (!isGridLayout(context.parent as {layout?: string} | undefined)) return true
          return typeof value === 'number' && value >= 2 && value <= 4
            ? true
            : 'Grid layout requires columns between 2 and 4'
        }),
    }),
    defineField({
      name: 'sectionInfo',
      title: 'Section Info (Optional)',
      type: 'object',
      hidden: ({parent}) => !isGridLayout(parent as {layout?: string} | undefined),
      fields: [
        defineField({
          name: 'heading',
          type: 'string',
        }),
        defineField({
          name: 'tag',
          type: 'string',
        }),
        defineField({
          name: 'body',
          type: 'text',
          rows: 4,
        }),
        defineField({
          name: 'position',
          type: 'string',
          initialValue: 'left',
          options: {
            layout: 'radio',
            list: [
              {title: 'Left of grid', value: 'left'},
              {title: 'Right of grid', value: 'right'},
            ],
          },
        }),
      ],
      validation: (rule) =>
        rule.custom((value, context) => {
          if (!isGridLayout(context.parent as {layout?: string} | undefined)) return true
          if (!value) return true

          const hasHeading = typeof value.heading === 'string' && value.heading.trim().length > 0
          const hasTag = typeof value.tag === 'string' && value.tag.trim().length > 0
          const hasBody = typeof value.body === 'string' && value.body.trim().length > 0

          if (!hasHeading && !hasTag && !hasBody) return true
          return hasHeading && hasTag && hasBody
            ? true
            : 'Section info requires heading, tag, and body when used'
        }),
    }),
    defineField({
      name: 'items',
      type: 'array',
      of: [{type: 'mediaImage'}, {type: 'mediaVideo'}],
      validation: (rule) =>
        rule.required().custom((value, context) => {
          const count = Array.isArray(value) ? value.length : 0
          const parent = context.parent as {layout?: string} | undefined
          if (parent?.layout === 'carousel') {
            return count >= 2 ? true : 'Carousel layout requires at least 2 items'
          }
          return count >= 1 ? true : 'Grid layout requires at least 1 item'
        }),
    }),
  ],
  preview: {
    select: {
      layout: 'layout',
      title: 'title',
      columns: 'columns',
      items: 'items',
    },
    prepare(selection) {
      const count = Array.isArray(selection.items) ? selection.items.length : 0
      const label = selection.layout === 'grid' ? 'Grid' : 'Carousel'
      return {
        title: selection.title ? `${label}: ${selection.title}` : `Multimedia (${label})`,
        subtitle:
          selection.layout === 'grid'
            ? `${selection.columns || 3} columns, ${count} item${count === 1 ? '' : 's'}`
            : `${count} item${count === 1 ? '' : 's'}`,
      }
    },
  },
})
