import {defineField, defineType} from 'sanity'
import {MultimediaComponentInput} from '../components/MultimediaComponentInput'

const isGridLayout = (value: {layout?: string} | undefined) => value?.layout === 'grid'
const isStickyScrollLayout = (value: {layout?: string} | undefined) => value?.layout === 'stickyScroll'
const compactText = (value: unknown) =>
  typeof value === 'string' ? value.replace(/\s+/g, ' ').trim() : ''
const truncate = (value: string, max = 120) =>
  value.length > max ? `${value.slice(0, max - 1)}...` : value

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
          {title: 'Sticky Scroll', value: 'stickyScroll'},
        ],
      },
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: 'title',
      title: 'Title (Ref Only)',
      type: 'string',
      hidden: ({parent}) => isStickyScrollLayout(parent as {layout?: string} | undefined),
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
      name: 'stickyInfo',
      title: 'Sticky Scroll Info',
      type: 'object',
      hidden: ({parent}) => !isStickyScrollLayout(parent as {layout?: string} | undefined),
      fields: [
        defineField({
          name: 'title',
          title: 'Title',
          type: 'string',
        }),
        defineField({
          name: 'tocItems',
          title: 'Table Of Contents Items',
          type: 'array',
          of: [{type: 'string'}],
        }),
        defineField({
          name: 'tag',
          title: 'Tag',
          type: 'string',
        }),
        defineField({
          name: 'body',
          title: 'Body',
          type: 'text',
          rows: 4,
        }),
      ],
      validation: (rule) =>
        rule.custom((value, context) => {
          if (!isStickyScrollLayout(context.parent as {layout?: string} | undefined)) return true
          if (!value) return 'Sticky scroll requires title, tag, and body'

          const hasTitle = typeof value.title === 'string' && value.title.trim().length > 0
          const hasTag = typeof value.tag === 'string' && value.tag.trim().length > 0
          const hasBody = typeof value.body === 'string' && value.body.trim().length > 0
          return hasTitle && hasTag && hasBody
            ? true
            : 'Sticky scroll requires title, tag, and body'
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
          if (parent?.layout === 'carousel' || parent?.layout === 'stickyScroll') {
            return count >= 2
              ? true
              : `${parent.layout === 'carousel' ? 'Carousel' : 'Sticky scroll'} layout requires at least 2 items`
          }
          return count >= 1 ? true : 'Grid layout requires at least 1 item'
        }),
    }),
  ],
  preview: {
    select: {
      layout: 'layout',
      title: 'title',
      stickyTitle: 'stickyInfo.title',
      stickyBody: 'stickyInfo.body',
      sectionHeading: 'sectionInfo.heading',
      sectionBody: 'sectionInfo.body',
      columns: 'columns',
      items: 'items',
    },
    prepare(selection) {
      const count = Array.isArray(selection.items) ? selection.items.length : 0
      const label =
        selection.layout === 'grid'
          ? 'Grid'
          : selection.layout === 'stickyScroll'
            ? 'Sticky Scroll'
            : 'Carousel'
      const resolvedTitle =
        selection.layout === 'stickyScroll'
          ? selection.stickyTitle || selection.title
          : selection.layout === 'grid'
            ? selection.sectionHeading || selection.title
            : selection.title
      const resolvedBody =
        selection.layout === 'stickyScroll'
          ? selection.stickyBody
          : selection.layout === 'grid'
            ? selection.sectionBody
            : null
      const bodyExcerpt = truncate(compactText(resolvedBody), 140)
      const countSubtitle =
        selection.layout === 'grid'
          ? `${selection.columns || 3} columns, ${count} item${count === 1 ? '' : 's'}`
          : `${count} item${count === 1 ? '' : 's'}`
      return {
        title: resolvedTitle ? `${label}: ${resolvedTitle}` : `Multimedia (${label})`,
        subtitle: bodyExcerpt || countSubtitle,
      }
    },
  },
})
