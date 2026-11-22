import {defineField, defineType} from 'sanity'

// Full-length, Mux-hosted video (short films, trailers). Unlike `mediaVideo`,
// which is capped for short looping clips, this has no duration limit and is
// rendered with player controls.
export const filmVideoType = defineType({
  name: 'filmVideo',
  title: 'Film',
  type: 'object',
  fields: [
    defineField({
      name: 'video',
      title: 'Video',
      type: 'mux.video',
      options: {
        acceptedMimeTypes: ['video/*'],
      },
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: 'poster',
      title: 'Poster Image (Optional Override)',
      type: 'image',
      options: {hotspot: true},
    }),
    defineField({
      name: 'posterTime',
      title: 'Poster Time (seconds)',
      type: 'number',
      initialValue: 0,
      description: 'Frame used for the automatic Mux poster when no custom poster is set.',
      validation: (rule) => rule.min(0),
    }),
    defineField({
      name: 'title',
      title: 'Title (Optional)',
      type: 'string',
      description: 'Used as the player label for screen readers.',
    }),
    defineField({
      name: 'caption',
      title: 'Caption (Optional)',
      type: 'string',
    }),
  ],
  preview: {
    select: {
      title: 'title',
      caption: 'caption',
      playbackId: 'video.asset.playbackId',
      status: 'video.asset.status',
      media: 'poster',
    },
    prepare(selection) {
      const status = typeof selection.status === 'string' ? selection.status : ''
      const playbackId = typeof selection.playbackId === 'string' ? selection.playbackId : ''
      return {
        title: selection.title || selection.caption || 'Film',
        subtitle: [status, playbackId].filter(Boolean).join(' • ') || 'Mux film',
        media: selection.media,
      }
    },
  },
})
