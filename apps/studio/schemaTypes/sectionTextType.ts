import {defineField, defineType} from 'sanity'

const compactText = (value: unknown) =>
  typeof value === 'string' ? value.replace(/\s+/g, ' ').trim() : ''

const truncate = (value: string, max = 120) =>
  value.length > max ? `${value.slice(0, max - 1)}...` : value

export const sectionTextType = defineType({
  name: 'sectionText',
  title: 'Section Text',
  type: 'object',
  fields: [
    defineField({
      name: 'headingLines',
      title: 'Heading Lines',
      type: 'array',
      of: [{type: 'string'}],
      validation: (rule) =>
        rule.required().min(1).max(3).error('Add between 1 and 3 heading lines'),
    }),
    defineField({
      name: 'body',
      title: 'Body',
      type: 'text',
      rows: 5,
      validation: (rule) => rule.required(),
    }),
  ],
  preview: {
    select: {
      headingLines: 'headingLines',
      body: 'body',
    },
    prepare({headingLines, body}) {
      const lines = Array.isArray(headingLines)
        ? headingLines.filter((line): line is string => typeof line === 'string' && line.trim().length > 0)
        : []
      const bodyExcerpt = truncate(compactText(body), 140)
      return {
        title: lines.length ? `Section Text: ${lines[0]}` : 'Section Text',
        subtitle: bodyExcerpt || `${lines.length} heading line${lines.length === 1 ? '' : 's'}`,
      }
    },
  },
})
