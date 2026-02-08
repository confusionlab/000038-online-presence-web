import {HorizontalLineSection} from './HorizontalLineSection'
import styles from './HorizontalLineSectionInfo.module.css'

type HorizontalLineSectionInfoProps = {
  headingLines: string[]
  body: string
  className?: string
}

export function HorizontalLineSectionInfo({
  headingLines,
  body,
  className,
}: HorizontalLineSectionInfoProps) {
  const lines = headingLines.filter((line) => line.trim().length > 0).slice(0, 3)

  return (
    <section className={`${styles.section}${className ? ` ${className}` : ''}`}>
      <span className={styles.verticalLine} aria-hidden="true" />

      <div className={styles.headerStack}>
        {(lines.length ? lines : ['']).map((line, index) => (
          <HorizontalLineSection key={`${line}-${index}`} title={line} />
        ))}
      </div>

      <p className={styles.body}>{body}</p>
    </section>
  )
}

export type {HorizontalLineSectionInfoProps}
