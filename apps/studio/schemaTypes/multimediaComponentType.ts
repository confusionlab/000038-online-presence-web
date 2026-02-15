import {defineField, defineType} from 'sanity'
import {WrappingPreview} from '../components/WrappingPreview'
import {MultimediaComponentInput} from '../components/MultimediaComponentInput'

const isGridLayout = (value: {layout?: string} | undefined) => value?.layout === 'grid'
const isStickyScrollLayout = (value: {layout?: string} | undefined) => value?.layout === 'stickyScroll'
const isCarouselLayout = (value: {layout?: string} | undefined) => value?.layout === 'carousel'
const isGridFrameLayout = (value: {layout?: string} | undefined) => value?.layout === 'gridFrame'
const usesSectionInfo = (value: {layout?: string} | undefined) =>
  isGridLayout(value) || isCarouselLayout(value)
const normalizeText = (value: unknown) => (typeof value === 'string' ? value.trim() : '')

export const multimediaComponentType = defineType({
  name: 'multimediaComponent',
  title: 'Multimedia',
  type: 'object',
  components: {
    input: MultimediaComponentInput,
    preview: WrappingPreview,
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
          {title: 'Grid Frame', value: 'gridFrame'},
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
      name: 'gridSlots',
      title: 'Grid Corner Text',
      type: 'object',
      hidden: ({parent}) => !isGridFrameLayout(parent as {layout?: string} | undefined),
      fields: [
        defineField({
          name: 'heading',
          title: 'Heading',
          type: 'string',
          initialValue: 'Confusion Lab',
          validation: (rule) => rule.required(),
        }),
        defineField({
          name: 'topLeftText',
          title: 'Top Left Text',
          type: 'string',
          initialValue: 'Type',
          validation: (rule) => rule.required(),
        }),
        defineField({
          name: 'topRightText',
          title: 'Top Right Text',
          type: 'string',
          initialValue: 'Ver. 01',
          validation: (rule) => rule.required(),
        }),
        defineField({
          name: 'bottomText',
          title: 'Bottom Text',
          type: 'string',
          initialValue: 'Confusion Lab',
          validation: (rule) => rule.required(),
        }),
      ],
    }),
    defineField({
      name: 'backgroundStyle',
      title: 'Background Style',
      type: 'string',
      initialValue: 'grid',
      hidden: ({parent}) => !isGridFrameLayout(parent as {layout?: string} | undefined),
      options: {
        list: [
          {title: 'None / Fill', value: 'noneFill'},
          {title: 'Grid', value: 'grid'},
          {title: 'Dotted', value: 'dotted'},
        ],
      },
      validation: (rule) =>
        rule.custom((value, context) => {
          if (!isGridFrameLayout(context.parent as {layout?: string} | undefined)) return true
          return typeof value === 'string' && value.trim().length > 0
            ? true
            : 'Background style is required for Grid Frame'
        }),
    }),
    defineField({
      name: 'columns',
      type: 'number',
      initialValue: 3,
      options: {
        list: [
          {title: '1 column', value: 1},
          {title: '2 columns', value: 2},
          {title: '3 columns', value: 3},
          {title: '4 columns', value: 4},
        ],
      },
      hidden: ({parent}) => !isGridLayout(parent as {layout?: string} | undefined),
      validation: (rule) =>
        rule.custom((value, context) => {
          if (!isGridLayout(context.parent as {layout?: string} | undefined)) return true
          return typeof value === 'number' && value >= 1 && value <= 4
            ? true
            : 'Grid layout requires columns between 1 and 4'
        }),
    }),
    defineField({
      name: 'sectionInfo',
      title: 'Section Info (Optional)',
      type: 'object',
      hidden: ({parent}) => !usesSectionInfo(parent as {layout?: string} | undefined),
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
              {title: 'Left of media', value: 'left'},
              {title: 'Right of media', value: 'right'},
            ],
          },
        }),
      ],
      validation: (rule) =>
        rule.custom((value, context) => {
          if (!usesSectionInfo(context.parent as {layout?: string} | undefined)) return true
          if (!value) return true

          const hasHeading = typeof value.heading === 'string' && value.heading.trim().length > 0
          const hasBody = typeof value.body === 'string' && value.body.trim().length > 0

          if (!hasHeading && !hasBody) return true
          return hasHeading && hasBody
            ? true
            : 'Section info requires heading and body when used (tag is optional)'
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
          if (!value) return 'Sticky scroll requires title and body'

          const hasTitle = typeof value.title === 'string' && value.title.trim().length > 0
          const hasBody = typeof value.body === 'string' && value.body.trim().length > 0
          return hasTitle && hasBody
            ? true
            : 'Sticky scroll requires title and body (tag is optional)'
        }),
    }),
    defineField({
      name: 'items',
      type: 'array',
      of: [{type: 'mediaImage'}, {type: 'mediaVideo'}],
      validation: (rule) =>
        rule.custom((value, context) => {
          if (isGridFrameLayout(context.parent as {layout?: string} | undefined)) {
            if (!Array.isArray(value) || value.length !== 1) {
              return 'Grid Frame requires exactly 1 item'
            }
            const first = value[0] as {_type?: string} | undefined
            return first?._type === 'mediaImage'
              ? true
              : 'Grid Frame only supports 1 image item'
          }
          const count = Array.isArray(value) ? value.length : 0
          return count >= 1 ? true : 'Multimedia requires at least 1 item'
        }),
    }),
    defineField({
      name: 'sourceFolderKey',
      title: 'Source Folder Key (Sync)',
      type: 'string',
      description:
        'Internal sync key for folder-driven media updates. Used by sync buttons; safe to leave empty for manual components.',
    }),
  ],
  preview: {
    select: {
      layout: 'layout',
      title: 'title',
      stickyTitle: 'stickyInfo.title',
      stickyBody: 'stickyInfo.body',
      gridHeading: 'gridSlots.heading',
      gridTopLeft: 'gridSlots.topLeftText',
      gridTopRight: 'gridSlots.topRightText',
      gridBottom: 'gridSlots.bottomText',
      legacyGridBottomLeft: 'gridSlots.bottomLeftText',
      legacyGridBottomRight: 'gridSlots.bottomRightText',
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
          : selection.layout === 'gridFrame'
            ? 'Grid Frame'
          : selection.layout === 'stickyScroll'
            ? 'Sticky Scroll'
            : 'Carousel'
      const resolvedTitle =
        selection.layout === 'stickyScroll'
          ? selection.stickyTitle || selection.title
          : selection.layout === 'gridFrame'
            ? selection.gridHeading || selection.title
          : selection.layout === 'grid' || selection.layout === 'carousel'
            ? selection.sectionHeading || selection.title
            : selection.title
      const resolvedBody =
        selection.layout === 'stickyScroll'
          ? selection.stickyBody
          : selection.layout === 'gridFrame'
            ? [
                selection.gridTopLeft,
                selection.gridTopRight,
                selection.gridBottom ||
                  [selection.legacyGridBottomLeft, selection.legacyGridBottomRight]
                    .map((entry) => normalizeText(entry))
                    .filter(Boolean)
                    .join(' '),
              ]
                .map((entry) => normalizeText(entry))
                .filter(Boolean)
                .join(' | ')
          : selection.layout === 'grid' || selection.layout === 'carousel'
            ? selection.sectionBody
            : null
      const bodyText = normalizeText(resolvedBody)
      const countSubtitle =
        selection.layout === 'grid'
          ? `${selection.columns || 3} columns, ${count} item${count === 1 ? '' : 's'}`
          : `${count} item${count === 1 ? '' : 's'}`
      return {
        title: resolvedTitle ? `${label}: ${resolvedTitle}` : `Multimedia (${label})`,
        subtitle: bodyText || countSubtitle,
      }
    },
  },
})
