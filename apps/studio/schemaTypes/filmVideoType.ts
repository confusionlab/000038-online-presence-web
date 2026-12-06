import {createElement} from 'react'
import {defineField, defineType} from 'sanity'

const formatDuration = (seconds: unknown) => {
  if (typeof seconds !== 'number' || !Number.isFinite(seconds) || seconds <= 0) return ''
  const total = Math.round(seconds)
  const h = Math.floor(total / 3600)
  const m = Math.floor((total % 3600) / 60)
  const s = String(total % 60).padStart(2, '0')
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${s}` : `${m}:${s}`
}

const muxThumbnail = (playbackId: string, time: unknown) =>
  createElement('img', {
    src: `https://image.mux.com/${encodeURIComponent(playbackId)}/thumbnail.webp?width=240&fit_mode=smartcrop&time=${
      typeof time === 'number' && time >= 0 ? time : 0
    }`,
    alt: '',
    style: {width: '100%', height: '100%', objectFit: 'cover'},
  })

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
        // Field options are merged over the global muxInput() config, which caps
        // uploads at 120s for short clips. 0 disables the cap for films.
        maxAssetDuration: 0,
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
      duration: 'video.asset.data.duration',
      filename: 'video.asset.filename',
      posterTime: 'posterTime',
      poster: 'poster',
    },
    prepare(selection) {
      const status = typeof selection.status === 'string' ? selection.status : ''
      const playbackId = typeof selection.playbackId === 'string' ? selection.playbackId : ''
      const filename = typeof selection.filename === 'string' ? selection.filename : ''
      const duration = formatDuration(selection.duration)
      const subtitle = playbackId
        ? ['Film', duration, status && status !== 'ready' ? status : ''].filter(Boolean).join(' • ')
        : 'No video selected'
      return {
        title: selection.title || selection.caption || filename || 'Film',
        subtitle,
        media: selection.poster || (playbackId ? muxThumbnail(playbackId, selection.posterTime) : undefined),
      }
    },
  },
})
