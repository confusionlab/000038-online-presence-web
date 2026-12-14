import type {PreviewProps} from 'sanity'

export function WrappingPreview(props: PreviewProps) {
  if (typeof props.media === 'function') {
    return props.renderDefault(props)
  }

  const title = typeof props.title === 'function' ? null : props.title
  const subtitle = typeof props.subtitle === 'function' ? null : props.subtitle

  return (
    <div style={{display: 'grid', gap: '0.25rem'}}>
      {title ? (
        <div style={{fontSize: '0.8125rem', fontWeight: 600, lineHeight: 1.3}}>
          {title}
        </div>
      ) : null}
      {subtitle ? (
        <div
          style={{
            color: 'var(--card-muted-fg-color, #6b7280)',
            fontSize: '0.8125rem',
            lineBreak: 'anywhere',
            lineHeight: 1.35,
            overflow: 'visible',
            textOverflow: 'clip',
            whiteSpace: 'pre-wrap',
          }}
        >
          {subtitle}
        </div>
      ) : null}
    </div>
  )
}
