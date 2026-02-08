import styles from './HorizontalLineSection.module.css';

type HorizontalLineSectionProps = {
  title: string;
  className?: string;
};

export function HorizontalLineSection({ title, className }: HorizontalLineSectionProps) {
  return (
    <div className={`${styles.root}${className ? ` ${className}` : ''}`} aria-label="Horizontal line section">
      <span className={`${styles.line} ${styles.top}`} aria-hidden="true" />
      <h2 className={styles.title}>{title}</h2>
      <span className={`${styles.line} ${styles.bottom}`} aria-hidden="true" />
    </div>
  );
}

export type { HorizontalLineSectionProps };
