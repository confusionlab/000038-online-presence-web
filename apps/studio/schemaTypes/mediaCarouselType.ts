import {defineField, defineType} from 'sanity'

export const mediaCarouselType = defineType({
  name: 'mediaCarousel',
  title: 'Media Carousel',
  type: 'object',
  fields: [
    defineField({
      name: 'title',
      type: 'string',
    }),
    defineField({
      name: 'items',
      type: 'array',
      of: [{type: 'mediaImage'}, {type: 'mediaVideo'}],
      validation: (rule) => rule.required().min(2),
    }),
  ],
  preview: {
    select: {
      title: 'title',
      itemsCount: 'items',
    },
    prepare(selection) {
      const count = Array.isArray(selection.itemsCount) ? selection.itemsCount.length : 0
      return {
        title: selection.title || 'Media Carousel',
        subtitle: `${count} item${count === 1 ? '' : 's'}`,
      }
    },
  },
})
